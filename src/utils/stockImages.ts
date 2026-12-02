/**
 * Product rule: the app only shows (1) the user's own photos / their AI results and
 * (2) live retailer listing photos. Anything else is stock imagery and must never render.
 */

const STOCK_HOST_RE = /(?:^|\.)unsplash\.com$/i;
const STOCK_PATH_RE = /^\/(?:capsule|images)\//i;
const BUNDLED_FASHION_RE = /\/assets\/(?:fashion|hero|occasion|style|beauty)_[^/]*\.(?:jpe?g|png|webp)$/i;

export function isStockPhotoUrl(url?: string | null): boolean {
  const value = (url ?? '').trim();
  if (!value || value.startsWith('data:') || value.startsWith('blob:')) return false;
  try {
    const parsed = new URL(value, 'https://local.invalid');
    if (STOCK_HOST_RE.test(parsed.hostname)) return true;
    if (STOCK_PATH_RE.test(parsed.pathname)) return true;
    return BUNDLED_FASHION_RE.test(parsed.pathname);
  } catch {
    return false;
  }
}

/** Returns the URL when it is allowed to display, otherwise an empty string (render a non-photo placeholder). */
export function displayableImageUrl(url?: string | null): string {
  const value = (url ?? '').trim();
  return isStockPhotoUrl(value) ? '' : value;
}
