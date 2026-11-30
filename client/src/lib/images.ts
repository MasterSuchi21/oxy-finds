/**
 * Card thumbnails. Marketplace originals are often 1000px+ and slow to
 * arrive on a first visit, so geilicdn URLs get a smaller rendition.
 * If that rendition 404s, the card falls back to the original.
 */
export function cardImageSrc(src: string | null | undefined): string | null {
  if (!src) return null;
  try {
    const url = new URL(src);
    if (!url.hostname.endsWith('geilicdn.com')) return src;
    if (!url.searchParams.has('w')) {
      url.searchParams.set('w', '480');
      url.searchParams.set('h', '640');
    }
    return url.toString();
  } catch {
    return src;
  }
}
