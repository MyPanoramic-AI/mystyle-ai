import type { ClothingSizes, UserProfile } from '../types';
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

/** Bust cm midpoint → SA dress/top numeric code (approx women's RTW). */
const BUST_CM_TO_SA: Array<[number, string]> = [
  [80, '30'],
  [84, '32'],
  [88, '34'],
  [92, '36'],
  [96, '38'],
  [100, '40'],
  [104, '42'],
];

function extractAlphaToken(value: string): string | null {
  const match = value.trim().toUpperCase().match(/\b(XXXL|XXL|XL|XXS|XS|S|M|L)\b/);
  return match?.[1] ?? null;
}

function extractNumbers(value: string): string[] {
  return value.match(/\d{1,3}/g) ?? [];
}

function usableSizeLabel(value?: string | null): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed || /^not sure$/i.test(trimmed)) return null;
  return trimmed;
}

function preferredSizeLabelForCategory(product: Product, profile: UserProfile): string | null {
  const sizes = profile.sizes;
  if (!sizes) return null;
  if (product.category === 'Shoes') {
    return usableSizeLabel(sizes.shoeSize);
  }
  if (product.category === 'Tops & Blouses' || product.category === 'Jackets & Blazers' || product.category === 'Activewear') {
    return usableSizeLabel(sizes.topsSize);
  }
  if (product.category === 'Jeans & Trousers') {
    return usableSizeLabel(sizes.bottomsSize);
  }
  if (product.category === 'Dresses') {
    return usableSizeLabel(sizes.dressSize);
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

function saCodeFromBustCm(bustCm: number): string | null {
  if (!Number.isFinite(bustCm) || bustCm <= 0) return null;
  let best: string | null = null;
  let bestDelta = Number.POSITIVE_INFINITY;
  for (const [midpoint, code] of BUST_CM_TO_SA) {
    const delta = Math.abs(bustCm - midpoint);
    if (delta < bestDelta) {
      bestDelta = delta;
      best = code;
    }
  }
  return best;
}

function waistInchFromCm(waistCm: number): string | null {
  if (!Number.isFinite(waistCm) || waistCm <= 0) return null;
  const inches = Math.round(waistCm / 2.54);
  const even = inches % 2 === 0 ? inches : inches + 1;
  if (even < 24 || even > 46) return null;
  return String(even);
}

function addMeasurementTokens(tokens: Set<string>, sizes: ClothingSizes): void {
  const bust = Number(sizes.bustCm);
  const saFromBust = saCodeFromBustCm(bust);
  if (saFromBust) {
    tokens.add(saFromBust);
    if (SA_TO_ALPHA[saFromBust]) tokens.add(SA_TO_ALPHA[saFromBust]!);
  }

  const waistInch = waistInchFromCm(Number(sizes.waistCm));
  if (waistInch) tokens.add(waistInch);
}

/**
 * Catalogue filter chips that should be pre-selected from the customer's
 * clothing sizes and body measurements. Intersects with the available chip list.
 * Includes One Size when any personal size is known so accessories stay visible.
 */
export function catalogueFilterSizesFromProfile(
  profile?: UserProfile | null,
  availableSizes: readonly string[] = [],
): string[] {
  if (!profile?.sizes) return [];
  const sizes = profile.sizes;
  const tokens = new Set<string>();

  const clothingEntries: Array<{ label: string | null; category: ProductCategory }> = [
    { label: usableSizeLabel(sizes.topsSize), category: 'Tops & Blouses' },
    { label: usableSizeLabel(sizes.bottomsSize), category: 'Jeans & Trousers' },
    { label: usableSizeLabel(sizes.dressSize), category: 'Dresses' },
    { label: usableSizeLabel(sizes.shoeSize), category: 'Shoes' },
  ];

  for (const entry of clothingEntries) {
    if (!entry.label) continue;
    for (const token of candidateTokensFromProfileSize(entry.label, entry.category)) {
      tokens.add(token);
    }
  }

  addMeasurementTokens(tokens, sizes);

  if (tokens.size === 0) return [];

  // Accessories / one-size listings should remain browsable alongside fitted sizes.
  tokens.add('One Size');

  if (!availableSizes.length) {
    return [...tokens];
  }

  const available = new Set(availableSizes.map((s) => s.trim()));
  const ordered = availableSizes.filter((chip) => {
    const normalized = chip.trim();
    if (available.has(normalized) && tokens.has(normalized)) return true;
    // Match case-insensitively for letter sizes.
    const upper = normalized.toUpperCase();
    return [...tokens].some((t) => t.toUpperCase() === upper);
  });

  return ordered;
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
