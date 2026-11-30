import { Product } from '../models/Product.js';

/**
 * Four suggestions above the hero.
 *
 * Sorting by newest surfaced whatever the import wrote last: scarves, fragrance,
 * and one-off photos. A useful row is one recognisable piece from each core
 * category, biased toward listings that actually show a line of colorways.
 */
const SLOTS = ['Shoes', 'Hoodies & Sweatshirts', 'Jackets & Coats', 'T-Shirts'] as const;

const FALLBACK_SLOTS = ['Bags', 'Bottoms', 'Knitwear'] as const;

const COLORWAY = /(\d+)\s*\+?\s*(colorways?|styles?|colors?|colours?)/i;

/** Not a piece of clothing, or a listing whose photo is usually a mess. */
const SKIP_TITLE =
  /\b(scarf|scarves|perfume|cologne|fragrance|parfum|towel|glove|balaclava|socks?|underwear|boxers?|briefs?|wallets?|belts?|watches?|bracelets?|necklaces?|earrings?|keychains?|stickers?|posters?|decals?|phone cases?)\b/i;

const UNAVAILABLE_IMAGE = /repgalaxy\.com/i;

export interface ShelfProduct {
  _id: unknown;
  slug: string;
  title: string;
  price: number;
  brand: string | null;
  category: string | null;
  source: string | null;
  image: string | null;
  images?: string[];
  featured?: boolean;
  itemUrl?: string;
  itemId?: string | null;
  clicks?: number;
  createdAt?: Date;
  updatedAt?: Date;
}

function colorwayCount(title: string): number {
  const match = COLORWAY.exec(title);
  return match ? Number(match[1]) : 0;
}

function score(product: ShelfProduct): number {
  const count = colorwayCount(product.title);
  let value = Math.min(count, 40);
  if (product.price >= 28 && product.price <= 90) value += 6;
  if (/\b(slides?|sandals?)\b/i.test(product.title)) value -= 12;
  value += Math.min(product.clicks ?? 0, 8);
  if ((product.images?.length ?? 0) >= 3) value += 4;
  if (product.title.length > 72) value -= 3;
  return value;
}

function usable(product: ShelfProduct, usedBrands: Set<string>): boolean {
  if (!product.image || UNAVAILABLE_IMAGE.test(product.image)) return false;
  if (!product.brand || usedBrands.has(product.brand)) return false;
  if (SKIP_TITLE.test(product.title)) return false;
  return true;
}

async function candidates(category: string, colorwaysOnly: boolean): Promise<ShelfProduct[]> {
  const title: Record<string, unknown> = {};
  if (colorwaysOnly) {
    title.$regex = '\\d+\\s*\\+?\\s*(colorways?|styles?|colors?|colours?)';
    title.$options = 'i';
  }

  return Product.aggregate<ShelfProduct>([
    {
      $match: {
        category,
        brand: { $nin: [null, ''] },
        image: { $type: 'string', $nin: [null, ''] },
        price: { $gte: 18, $lte: 140 },
        ...(colorwaysOnly ? { title } : {}),
      },
    },
    // Colorway listings are the short list. The fallback is the whole category,
    // so that one stays capped.
    ...(colorwaysOnly ? [] : [{ $sort: { clicks: -1 as const } }, { $limit: 40 }]),
  ]);
}

async function bestInCategory(category: string, usedBrands: Set<string>): Promise<ShelfProduct | null> {
  const preferred = (await candidates(category, true)).filter((row) => usable(row, usedBrands));
  const pool = preferred.length > 0 ? preferred : (await candidates(category, false)).filter((row) => usable(row, usedBrands));
  pool.sort((a, b) => score(b) - score(a) || colorwayCount(b.title) - colorwayCount(a.title));
  return pool[0] ?? null;
}

export async function pickHomeShelf(): Promise<ShelfProduct[]> {
  const usedBrands = new Set<string>();
  const picks: ShelfProduct[] = [];

  for (const category of [...SLOTS, ...FALLBACK_SLOTS]) {
    if (picks.length >= SLOTS.length) break;
    const pick = await bestInCategory(category, usedBrands);
    if (!pick) continue;
    picks.push(pick);
    if (pick.brand) usedBrands.add(pick.brand);
  }

  return picks;
}
