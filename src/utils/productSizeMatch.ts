import type { UserProfile } from '../types';
import type { Product, ProductCategory } from '../types/shop';

/** SA dress/top numeric codes → letter size used on many demo listings. */
const SA_TO_ALPHA: Record<string, string> = {
  '30': 'XS',
  '32': 'S',
  '34': 'M',
  '36': 'L',
  '38': 'XL',
  '40': 'XXL',
  '42': 'XXL',
};

/** SA/UK women's shoe → common EU listing size. */
const SA_UK_SHOE_TO_EU: Record<string, string> = {
  '3': '36',
  '4': '37',
  '5': '38',
  '6': '39',
  '7': '40',
  '8': '41',
  '9': '42',
};

function extractAlphaToken(value: string): string | null {
  const match = value.trim().toUpperCase().match(/\b(XXXL|XXL|XL|XXS|XS|S|M|L)\b/);
  return match?.[1] ?? null;
}

function extractNumbers(value: string): string[] {
  return value.match(/\d{1,3}/g) ?? [];
}

function preferredSizeLabelForCategory(product: Product, profile: UserProfile): string | null {
  const sizes = profile.sizes;
  if (!sizes) return null;
  if (product.category === 'Shoes') {
    return sizes.shoeSize && sizes.shoeSize !== 'Not sure' ? sizes.shoeSize : null;
  }
  if (product.category === 'Tops & Blouses' || product.category === 'Jackets & Blazers' || product.category === 'Activewear') {
    return sizes.topsSize && sizes.topsSize !== 'Not sure' ? sizes.topsSize : null;
  }
  if (product.category === 'Jeans & Trousers') {
    return sizes.bottomsSize && sizes.bottomsSize !== 'Not sure' ? sizes.bottomsSize : null;
  }
  if (product.category === 'Dresses') {
    return sizes.dressSize && sizes.dressSize !== 'Not sure' ? sizes.dressSize : null;
  }
  return null;
}

function candidateTokensFromProfileSize(label: string, category: ProductCategory): string[] {
  const tokens = new Set<string>();
  const alpha = extractAlphaToken(label);
  if (alpha) tokens.add(alpha);

  for (const num of extractNumbers(label)) {
    tokens.add(num);
    if (SA_TO_ALPHA[num]) tokens.add(SA_TO_ALPHA[num]!);
  }

  if (category === 'Shoes') {
    for (const num of extractNumbers(label)) {
      if (SA_UK_SHOE_TO_EU[num]) tokens.add(SA_UK_SHOE_TO_EU[num]!);
    }
  }

  return [...tokens];
}

function scoreSizeAgainstCandidates(size: string, candidates: string[]): number {
  const normalized = size.trim().toUpperCase();
  let best = -1;
  for (const candidate of candidates) {
    const c = candidate.trim().toUpperCase();
    if (!c) continue;
    if (normalized === c) return 100;
    if (normalized.includes(c) || c.includes(normalized)) best = Math.max(best, 80);
    const sizeAlpha = extractAlphaToken(normalized);
    if (sizeAlpha && sizeAlpha === c) best = Math.max(best, 95);
    const sizeNums = extractNumbers(normalized);
    if (sizeNums.includes(c)) best = Math.max(best, 90);
  }
  return best;
}

/**
 * Pick the product size that best matches the customer's saved clothing size for this category.
 * Returns null when the profile has no usable size or nothing in the listing matches.
 */
export function pickPreferredProductSize(product: Product, profile?: UserProfile | null): string | null {
  if (!profile || !product.sizes.length) return null;
  const label = preferredSizeLabelForCategory(product, profile);
  if (!label) return null;
  const candidates = candidateTokensFromProfileSize(label, product.category);
  if (!candidates.length) return null;

  let bestSize: string | null = null;
  let bestScore = -1;
  for (const size of product.sizes) {
    const score = scoreSizeAgainstCandidates(size, candidates);
    if (score > bestScore) {
      bestScore = score;
      bestSize = size;
    }
  }
  return bestScore >= 80 ? bestSize : null;
}

export function profileSizeMatchesProduct(product: Product, profile?: UserProfile | null): boolean | null {
  if (!profile?.sizes) return null;
  const label = preferredSizeLabelForCategory(product, profile);
  if (!label) return null;
  return pickPreferredProductSize(product, profile) != null;
}
