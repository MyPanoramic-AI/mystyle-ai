import type { Sql } from '../db.js';
import { SA_RETAILER_REGISTRY } from '../shop/retailers.js';

/** Catalogue image hosts used for Fitting Room garment URLs. */
const DEMO_HOSTS = new Set(['images.unsplash.com', 'plus.unsplash.com']);

/**
 * Image CDNs commonly used by SA fashion storefronts / Shopify-backed independents.
 * Keep this tight — try-on fetches these server-side.
 */
const RETAILER_CDN_HOSTS = new Set([
  'cdn.shopify.com',
  'cdn.shopifycdn.net',
  'cdn.takealot.com',
  'media.takealot.com',
  'img.takealot.com',
  'static.zara.net',
  'lp.hm.com',
  'image.hm.com',
  'www2.hm.com',
  'lp2.hm.com',
  'media.woolworths.co.za',
  'images.woolworths.co.za',
  'assets.woolworths.co.za',
  'superbalist-cms.imgix.net',
  'img.superbalist.com',
  'img.ltwebstatic.com', // SHEIN
  'imgheagordc.ltwebstatic.com',
]);

function retailerStorefrontHosts(): Set<string> {
  const hosts = new Set<string>();
  for (const retailer of SA_RETAILER_REGISTRY) {
    try {
      const host = new URL(retailer.storefrontUrl).hostname.toLowerCase();
      hosts.add(host);
      hosts.add(host.replace(/^www\./, ''));
      hosts.add(host.replace(/^www2\./, ''));
    } catch {
      // ignore bad registry rows
    }
  }
  return hosts;
}

const STOREFRONT_HOSTS = retailerStorefrontHosts();

function hostMatchesStorefront(hostname: string): boolean {
  const host = hostname.toLowerCase();
  for (const store of STOREFRONT_HOSTS) {
    if (host === store) return true;
    if (host.endsWith(`.${store}`)) return true;
  }
  return false;
}

export function isAllowedRemoteGarmentHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  if (DEMO_HOSTS.has(host)) return true;
  if (RETAILER_CDN_HOSTS.has(host)) return true;
  if (host.endsWith('.myshopify.com')) return true;
  if (host.endsWith('.shopify.com') || host.endsWith('.shopifycdn.com') || host.endsWith('.shopifycdn.net')) {
    return true;
  }
  if (hostMatchesStorefront(host)) return true;
  return false;
}

/** True when this exact image URL was previously ingested by live shop search. */
export function isCachedShopOfferImage(db: Sql | null | undefined, imageUrl: string): boolean {
  if (!db || !imageUrl.trim()) return false;
  try {
    const row = db
      .prepare(`SELECT 1 AS ok FROM shop_offers WHERE image_url = ? LIMIT 1`)
      .get(imageUrl.trim()) as { ok: number } | undefined;
    return Boolean(row);
  } catch {
    return false;
  }
}

export function remoteGarmentUrlAllowed(
  url: URL,
  db?: Sql | null,
): boolean {
  if (url.protocol !== 'https:') return false;
  if (isAllowedRemoteGarmentHost(url.hostname)) return true;
  return isCachedShopOfferImage(db, url.toString());
}
