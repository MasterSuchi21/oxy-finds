/**
 * Replace broken RepGalaxy (or other) image URLs in data/products.jsonl with
 * live URLs from the same Panda API used in the Google Sheets tooling.
 *
 * Requires each row to have a valid itemUrl (Weidian / 1688 / Taobao listing).
 *
 * Usage:
 *   node scripts/refresh-jsonl-images-from-panda.mjs
 *   node scripts/refresh-jsonl-images-from-panda.mjs --limit 50
 *   node scripts/refresh-jsonl-images-from-panda.mjs --concurrency 8
 *   node scripts/refresh-jsonl-images-from-panda.mjs --repgalaxy-only
 *   node scripts/refresh-jsonl-images-from-panda.mjs --gallery   # up to 12 images per row (slower)
 *   node scripts/refresh-jsonl-images-from-panda.mjs --concurrency 3 --retries 5   # if you see fetch failed
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const jsonlPath = path.join(root, 'data', 'products.jsonl');

const PANDA_IMAGE_API = 'https://panda.welcometopanda.com/store.o/getProductImageLink';
/** type=1 product images, type=2 SKU (Sheets script) */
const IMAGE_TYPE_MAIN = '1';
const MAX_IMAGES = 12;
const MAX_POSITION_SCAN = 30;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function parseArgs() {
  const argv = process.argv.slice(2);
  let limit = null;
  let concurrency = 4;
  let gallery = false;
  let repgalaxyOnly = false;
  let retries = 4;
  let timeoutMs = 90_000;
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--limit' && argv[i + 1]) {
      limit = Number(argv[++i]);
    } else if (argv[i] === '--concurrency' && argv[i + 1]) {
      concurrency = Math.max(1, Number(argv[++i]) || 4);
    } else if (argv[i] === '--retries' && argv[i + 1]) {
      retries = Math.max(1, Number(argv[++i]) || 4);
    } else if (argv[i] === '--timeout-ms' && argv[i + 1]) {
      timeoutMs = Math.max(5_000, Number(argv[++i]) || 90_000);
    } else if (argv[i] === '--gallery') {
      gallery = true;
    } else if (argv[i] === '--repgalaxy-only') {
      repgalaxyOnly = true;
    }
  }
  return { limit, concurrency, gallery, repgalaxyOnly, retries, timeoutMs };
}

function errDetail(e) {
  const c = e && e.cause;
  if (c && c.message) return `${e.message} (${c.message})`;
  return e && e.message ? e.message : String(e);
}

/**
 * Single attempt; throws on network failure (caller retries).
 */
async function fetchPandaImageOnce(itemUrl, type, position, timeoutMs) {
  const u = new URL(PANDA_IMAGE_API);
  u.searchParams.set('url', itemUrl);
  u.searchParams.set('type', type);
  u.searchParams.set('position', String(position));
  const res = await fetch(u, {
    headers: { 'User-Agent': 'kakubuy-catalog/1.0' },
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (res.status === 429 || res.status >= 500) {
    throw new Error(`HTTP ${res.status}`);
  }
  if (!res.ok) return null;
  let data;
  try {
    data = await res.json();
  } catch {
    return null;
  }
  if (data.code !== 200 || !data.msg || typeof data.msg !== 'string') return null;
  const s = data.msg.trim();
  return s.startsWith('http') ? s : null;
}

async function fetchPandaImage(itemUrl, type, position, retries, timeoutMs) {
  let lastErr = null;
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const img = await fetchPandaImageOnce(itemUrl, type, position, timeoutMs);
      return img;
    } catch (e) {
      lastErr = e;
      if (attempt < retries) {
        const wait = Math.min(8000, 400 * 2 ** (attempt - 1)) + Math.floor(Math.random() * 200);
        await sleep(wait);
      }
    }
  }
  if (lastErr) throw lastErr;
  return null;
}

/**
 * Fast path: first main image only. Full gallery: scan type=1 positions, then SKU fallback.
 */
async function collectImagesForListing(itemUrl, gallery, retries, timeoutMs) {
  const first = await fetchPandaImage(itemUrl, IMAGE_TYPE_MAIN, 0, retries, timeoutMs);
  if (!gallery) {
    if (first) return [first];
    const fb = await fetchPandaImage(itemUrl, '2', 0, retries, timeoutMs);
    return fb ? [fb] : [];
  }

  const images = [];
  const seen = new Set();
  let stalled = 0;
  for (let pos = 0; pos < MAX_POSITION_SCAN && images.length < MAX_IMAGES; pos++) {
    const img = await fetchPandaImage(itemUrl, IMAGE_TYPE_MAIN, pos, retries, timeoutMs);
    if (!img) {
      stalled++;
      if (stalled >= 3) break;
      continue;
    }
    stalled = 0;
    if (seen.has(img)) break;
    seen.add(img);
    images.push(img);
  }
  if (images.length === 0) {
    const fallback = await fetchPandaImage(itemUrl, '2', 0, retries, timeoutMs);
    if (fallback) images.push(fallback);
  }
  return images;
}

async function mapLimit(items, concurrency, fn) {
  const results = new Array(items.length);
  let idx = 0;
  async function worker() {
    while (true) {
      const i = idx++;
      if (i >= items.length) return;
      results[i] = await fn(items[i], i);
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, () => worker()));
  return results;
}

async function main() {
  const { limit, concurrency, gallery, repgalaxyOnly, retries, timeoutMs } = parseArgs();
  const raw = fs.readFileSync(jsonlPath, 'utf8');
  const lines = raw.split('\n').filter((l) => l.length > 0);
  const records = lines.map((line, i) => {
    try {
      return { lineNo: i + 1, rec: JSON.parse(line) };
    } catch (e) {
      console.error(`[images] bad JSON at line ${i + 1}`);
      throw e;
    }
  });
  const limitedRecords = limit != null && !Number.isNaN(limit) ? records.slice(0, limit) : records;
  const targets = repgalaxyOnly
    ? limitedRecords.filter(({ rec }) =>
        [rec.image, ...(Array.isArray(rec.images) ? rec.images : [])].some(
          (url) => typeof url === 'string' && /(^|\.)repgalaxy\.com\//i.test(url.replace(/^https?:\/\//i, '')),
        ),
      )
    : limitedRecords;

  console.error(
    `[images] ${targets.length} rows (concurrency=${concurrency}, gallery=${gallery}, repgalaxyOnly=${repgalaxyOnly}, retries=${retries}, timeoutMs=${timeoutMs})`,
  );

  let ok = 0;
  let fail = 0;
  let netFail = 0;

  await mapLimit(targets, concurrency, async ({ lineNo, rec }) => {
    const itemUrl = rec.itemUrl;
    if (!itemUrl || typeof itemUrl !== 'string') {
      fail++;
      return;
    }
    try {
      const images = await collectImagesForListing(itemUrl.trim(), gallery, retries, timeoutMs);
      if (images.length === 0) {
        fail++;
        if (lineNo <= 5) console.error(`[images] line ${lineNo}: no images for ${itemUrl.slice(0, 80)}…`);
        return;
      }
      rec.images = images;
      rec.image = images[0];
      ok++;
      if (lineNo % 200 === 0) {
        console.error(`[images] … ${lineNo}/${records.length} (${ok} ok, ${fail} skipped, ${netFail} network)`);
      }
    } catch (e) {
      fail++;
      netFail++;
      console.error(`[images] line ${lineNo}: ${errDetail(e)}`);
    }
  });

  fs.writeFileSync(jsonlPath, records.map(({ rec }) => JSON.stringify(rec)).join('\n') + '\n', 'utf8');

  console.error(
    `[images] done: ${ok} rows updated, ${fail} skipped (${netFail} network after retries) → ${path.relative(root, jsonlPath)}`,
  );
  console.error('[images] re-seed MongoDB: cd server && npm run seed');
}

main().catch((e) => {
  console.error('[images] fatal:', e);
  process.exit(1);
});
