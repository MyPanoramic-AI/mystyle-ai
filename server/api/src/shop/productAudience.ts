import type { CapsuleDepartment } from '../domain/capsulePersonalise.js';
import type { SourceProduct } from './types.js';

const MEN_SIGNAL =
  /\b(men'?s|menswear|\bmen\b|male|guys?|for\s+him|gentleman|boy'?s|\/men(?:\/|$|-)|[?&](?:gender|department)=men)\b/i;
const WOMEN_SIGNAL =
  /\b(women'?s|womenswear|woman|ladies|female|for\s+her|girl'?s|\/women(?:\/|$|-)|[?&](?:gender|department)=women)\b/i;
/** Soft menswear cues used for ranking only — not hard rejects. */
const MEN_STYLE_CUE =
  /\b(men'?s|menswear|oxford\s+shirt|polo\s+shirt|chino|chelsea\s+boot|derby|desert\s+boot|messenger\s+bag|overshirt|field\s+jacket|ringspun\s+slub)\b/i;
/** Soft womenswear cues used for ranking only. */
const WOMEN_STYLE_CUE =
  /\b(women'?s|womenswear|blouse|camisole|midi\s+dress|sweater\s+dress|ballet\s+flat|pump|stiletto|a-?line\s+skirt|wrap\s+dress)\b/i;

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
