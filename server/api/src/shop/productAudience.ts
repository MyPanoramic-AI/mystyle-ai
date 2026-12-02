import type { CapsuleDepartment } from '../domain/capsulePersonalise.js';
import type { SourceProduct } from './types.js';

const MEN_SIGNAL =
  /\b(men'?s|menswear|\bmen\b|mens?\s+core|male|guys?|for\s+him|gentleman|boy'?s|\/men(?:\/|$|-)|[?&](?:gender|department)=men)\b/i;
const WOMEN_SIGNAL =
  /\b(women'?s|womenswear|woman|ladies|female|for\s+her|girl'?s|\/women(?:\/|$|-)|[?&](?:gender|department)=women)\b/i;
/** Soft menswear cues used for ranking only — not hard rejects. */
const MEN_STYLE_CUE =
  /\b(men'?s|menswear|oxford\s+shirt|polo\s+shirt|chino|chelsea\s+boot|derby|desert\s+boot|messenger\s+bag|overshirt|field\s+jacket|ringspun\s+slub|regular\s+fit\s+(?:shirt|golfer)|formal\s+shirts?|\bgolfer\b)\b/i;
/** Soft womenswear cues used for ranking only. */
const WOMEN_STYLE_CUE =
  /\b(women'?s|womenswear|blouse|camisole|midi\s+dress|sweater\s+dress|ballet\s+flat|pump|stiletto|a-?line\s+skirt|wrap\s+dress|baby\s+tee|flutter\s+sleeve|shirred)\b/i;

export type ProductAudience = 'men' | 'women' | 'unisex' | 'unknown';

function productBlob(product: SourceProduct): string {
  return [
    product.audience,
    product.title,
    product.category,
    product.subcategory,
    product.brand,
    product.description,
    product.purchaseUrl,
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
}

function normalizeTagList(tags: string | string[] | null | undefined): string[] {
  if (!tags) return [];
  if (Array.isArray(tags)) return tags.map((tag) => String(tag).trim()).filter(Boolean);
  return String(tags)
    .split(',')
    .map((tag) => tag.trim())
    .filter(Boolean);
}

function tagAudience(tag: string): 'men' | 'women' | null {
  const t = tag.toLowerCase().trim();
  if (
    t === 'men'
    || t === 'mens'
    || t === "men's"
    || t === 'menswear'
    || t === 'male'
    || t.startsWith('mens ')
    || t.startsWith("men's ")
  ) {
    return 'men';
  }
  if (
    t === 'women'
    || t === 'womens'
    || t === "women's"
    || t === 'womenswear'
    || t === 'ladies'
    || t === 'female'
    || t.startsWith('womens ')
    || t.startsWith("women's ")
  ) {
    return 'women';
  }
  return null;
}

/**
 * Read explicit Men/Women merchandising tags from Shopify-style payloads
 * (Edgars tags include "Men", "Women", "Mens Core").
 */
export function inferAudienceFromMerchandising(input: {
  tags?: string | string[] | null;
  productType?: string | null;
  title?: string | null;
  url?: string | null;
}): 'men' | 'women' | null {
  const tags = normalizeTagList(input.tags);
  let menTag = false;
  let womenTag = false;
  for (const tag of tags) {
    const hit = tagAudience(tag);
    if (hit === 'men') menTag = true;
    if (hit === 'women') womenTag = true;
  }
  if (menTag && !womenTag) return 'men';
  if (womenTag && !menTag) return 'women';

  const blob = [input.productType, input.title, input.url].filter(Boolean).join(' ').toLowerCase();
  if (!blob) return null;
  const menHit = MEN_SIGNAL.test(blob);
  const womenHit = WOMEN_SIGNAL.test(blob);
  if (menHit && !womenHit) return 'men';
  if (womenHit && !menHit) return 'women';
  return null;
}

/** Detect clothing department implied by the shop search query itself. */
export function departmentFromSearchQuery(query: string | null | undefined): CapsuleDepartment | null {
  const q = (query || '').toLowerCase();
  if (!q.trim()) return null;
  const womenHit = /\bwomen'?s?\b|\bladies\b|\bwomenswear\b|\bfor\s+her\b/.test(q);
  const menHit = /\bmen'?s?\b|\bmenswear\b|\bfor\s+him\b/.test(q);
  if (womenHit && !menHit) return 'women';
  if (menHit && !womenHit) return 'men';
  return null;
}

export function detectProductAudience(product: SourceProduct): ProductAudience {
  const audience = (product.audience || '').toLowerCase();
  if (audience === 'men' || audience === 'male' || audience === 'mens') return 'men';
  if (audience === 'women' || audience === 'female' || audience === 'womens' || audience === 'ladies') {
    return 'women';
  }

  const blob = productBlob(product);
  const menHit = MEN_SIGNAL.test(blob);
  const womenHit = WOMEN_SIGNAL.test(blob);
  if (menHit && !womenHit) return 'men';
  if (womenHit && !menHit) return 'women';
  if (menHit && womenHit) return 'unisex';
  return 'unknown';
}

/** Drop clear opposite-department listings from gendered capsules. */
export function productAllowedForDepartment(
  product: SourceProduct,
  department: CapsuleDepartment | null | undefined,
): boolean {
  if (!department || department === 'unisex') return true;
  const detected = detectProductAudience(product);
  if (detected !== 'unknown' && detected !== 'unisex') {
    return detected === department;
  }

  // Untagged listings: still refuse strong opposite-department style cues
  // (e.g. "Ringspun Slub Button Down" menswear without an audience field).
  const blob = productBlob(product);
  if (department === 'women' && MEN_STYLE_CUE.test(blob) && !WOMEN_STYLE_CUE.test(blob)) {
    return false;
  }
  if (department === 'men' && WOMEN_STYLE_CUE.test(blob) && !MEN_STYLE_CUE.test(blob)) {
    return false;
  }
  return true;
}

export function audienceMatchScore(
  product: SourceProduct,
  department: CapsuleDepartment | null | undefined,
): number {
  if (!department || department === 'unisex') return 0;
  const detected = detectProductAudience(product);
  if (detected === department) return 5;
  if (detected !== 'unknown' && detected !== 'unisex' && detected !== department) return -25;

  const blob = productBlob(product);
  if (department === 'women') {
    if (WOMEN_STYLE_CUE.test(blob)) return 3;
    if (MEN_STYLE_CUE.test(blob)) return -8;
  }
  if (department === 'men') {
    if (MEN_STYLE_CUE.test(blob)) return 3;
    if (WOMEN_STYLE_CUE.test(blob)) return -8;
  }
  return 0;
}
