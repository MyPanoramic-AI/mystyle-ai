/**
 * Product rule: the app only shows (1) the user's own photos / their AI results and
 * (2) live retailer listing photos. Anything else is stock imagery and must never render.
 *
 * Important: many retailer CDNs use paths like `/images/...`. Only treat `/images/` and
 * `/capsule/` as stock when they are served from our own app origin — never block
 * absolute https listing URLs just because the path starts with `/images/`.
 */

const STOCK_HOST_RE = /(?:^|\.)unsplash\.com$/i;
const APP_STOCK_PATH_RE = /^\/(?:capsule|images)\//i;
const BUNDLED_FASHION_RE = /\/assets\/(?:fashion|hero|occasion|style|beauty)_[^/]*\.(?:jpe?g|png|webp)$/i;
const APP_HOST_RE =
  /^(?:local\.invalid|localhost|127\.0\.0\.1|mystyle-ai\.onrender\.com|(?:.+\.)?onrender\.com)$/i;

function isAppHosted(hostname: string): boolean {
  if (typeof window !== 'undefined' && window.location?.hostname) {
    if (hostname === window.location.hostname) return true;
  }
  return APP_HOST_RE.test(hostname);
}

export function isStockPhotoUrl(url?: string | null): boolean {
  const value = (url ?? '').trim();
  if (!value || value.startsWith('data:') || value.startsWith('blob:')) return false;
  try {
    const parsed = new URL(value, 'https://local.invalid');
    if (STOCK_HOST_RE.test(parsed.hostname)) return true;
    if (BUNDLED_FASHION_RE.test(parsed.pathname)) return true;
    if (APP_STOCK_PATH_RE.test(parsed.pathname) && isAppHosted(parsed.hostname)) return true;
    return false;
  } catch {
    return false;
  }
}

/** Returns the URL when it is allowed to display, otherwise an empty string (render a non-photo placeholder). */
export function displayableImageUrl(url?: string | null): string {
  const value = (url ?? '').trim();
  return isStockPhotoUrl(value) ? '' : value;
}
