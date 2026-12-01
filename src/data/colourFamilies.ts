/**
 * Favourite / avoid colours as families. Selecting a family means any shade is fair game.
 * Keep shade/alias maps in sync with server/api/src/domain/colourFamilies.ts
 */

export type ColourSwatch = { name: string; hex: string; border?: boolean };

/** Clear colour-family swatches for onboarding and profile. */
export const SWATCH_COLORS: ColourSwatch[] = [
  { name: 'Black', hex: '#111111' },
  { name: 'White', hex: '#FFFFFF', border: true },
  { name: 'Cream / Ivory', hex: '#F6F2EC', border: true },
  { name: 'Grey', hex: '#6B6B6F' },
  { name: 'Brown', hex: '#5C4033' },
  { name: 'Camel / Tan', hex: '#C49A6C' },
  { name: 'Blue', hex: '#2F5D9F' },
  { name: 'Green', hex: '#2F6B4F' },
  { name: 'Yellow', hex: '#E2B84B' },
  { name: 'Pink', hex: '#E5A4B5' },
  { name: 'Red', hex: '#C23B3B' },
  { name: 'Orange', hex: '#D4783A' },
  { name: 'Purple', hex: '#6B4C9A' },
  { name: 'Burgundy', hex: '#5E1914' },
  { name: 'Gold', hex: '#B49361' },
];

/** Same families for avoid (plus None). Avoid means all shades of that family. */
export const AVOID_COLORS_LIST: string[] = [
  ...SWATCH_COLORS.map((swatch) => swatch.name),
  'None',
];

/** Canonical family → shade tokens used for matching product / garment colour strings. */
export const COLOUR_FAMILY_SHADES: Record<string, string[]> = {
  Black: ['black', 'jet', 'onyx', 'ebony', 'ink', 'noir', 'midnight black'],
  White: ['white', 'optic white', 'bright white', 'crisp white', 'pure white', 'off-white', 'off white'],
  'Cream / Ivory': ['cream', 'ivory', 'warm ivory', 'ecru', 'champagne', 'vanilla', 'bone', 'alabaster', 'cream/ivory'],
  Grey: ['grey', 'gray', 'charcoal', 'charcoal grey', 'slate', 'silver', 'graphite', 'ash', 'heather', 'stone grey'],
  Brown: ['brown', 'chocolate', 'rich chocolate', 'espresso', 'mocha', 'walnut', 'coffee', 'cocoa', 'taupe'],
  'Camel / Tan': ['camel', 'tan', 'beige', 'sand', 'khaki', 'nude', 'biscuit', 'toffee', 'soft camel', 'camel / tan'],
  Blue: [
    'blue', 'navy', 'navy blue', 'sky', 'sky blue', 'cobalt', 'denim', 'azure', 'teal', 'turquoise',
    'electric blue', 'royal blue', 'powder blue', 'indigo', 'periwinkle', 'cerulean', 'aqua',
  ],
  Green: [
    'green', 'olive', 'deep olive', 'emerald', 'forest', 'forest green', 'forest emerald', 'sage',
    'mint', 'lime', 'lime green', 'khaki green', 'bottle green', 'jade', 'moss',
  ],
  Yellow: ['yellow', 'mustard', 'mustard yellow', 'buttercup', 'lemon', 'gold yellow', 'canary', 'neon yellow', 'chartreuse'],
  Pink: ['pink', 'blush', 'soft blush', 'rose', 'muted rose', 'hot pink', 'fuchsia', 'magenta', 'coral pink', 'ballet pink'],
  Red: ['red', 'scarlet', 'crimson', 'cherry', 'tomato', 'brick red', 'ruby', 'vermillion'],
  Orange: ['orange', 'bright orange', 'terracotta', 'rust', 'coral', 'peach', 'apricot', 'copper', 'burnt orange'],
  Purple: ['purple', 'violet', 'lilac', 'lavender', 'plum', 'mauve', 'orchid', 'amethyst'],
  Burgundy: ['burgundy', 'burgundy wine', 'wine', 'maroon', 'oxblood', 'merlot', 'bordeaux'],
  Gold: ['gold', 'soft gold', 'metallic gold', 'brass', 'bronze', 'champagne gold', 'gilt'],
};

/** Legacy / alternate labels → canonical family name. */
export const COLOUR_LABEL_ALIASES: Record<string, string> = {
  'pure white': 'White',
  'warm ivory': 'Cream / Ivory',
  'soft blush': 'Pink',
  'muted rose': 'Pink',
  'deep olive': 'Green',
  'navy blue': 'Blue',
  'forest emerald': 'Green',
  'forest green': 'Green',
  'burgundy wine': 'Burgundy',
  'rich chocolate': 'Brown',
  'charcoal grey': 'Grey',
  'charcoal gray': 'Grey',
  'soft gold': 'Gold',
  'soft camel': 'Camel / Tan',
  'midnight black': 'Black',
  'neon yellow': 'Yellow',
  'bright orange': 'Orange',
  'hot pink': 'Pink',
  'lime green': 'Green',
  'electric blue': 'Blue',
  'mustard yellow': 'Yellow',
  cream: 'Cream / Ivory',
  ivory: 'Cream / Ivory',
  'cream/ivory': 'Cream / Ivory',
  navy: 'Blue',
  camel: 'Camel / Tan',
  tan: 'Camel / Tan',
  blush: 'Pink',
  terracotta: 'Orange',
};

function normalizeLabel(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, ' ');
}

/** Resolve a stored preference label to a canonical family, if known. */
export function resolveColourFamily(label: string): string | null {
  const trimmed = label.trim();
  if (!trimmed || normalizeLabel(trimmed) === 'none') return null;
  const exact = SWATCH_COLORS.find((swatch) => normalizeLabel(swatch.name) === normalizeLabel(trimmed));
  if (exact) return exact.name;
  const alias = COLOUR_LABEL_ALIASES[normalizeLabel(trimmed)];
  if (alias) return alias;
  // Soft match: label contains a family name or a known shade token.
  for (const [family, shades] of Object.entries(COLOUR_FAMILY_SHADES)) {
    if (normalizeLabel(family) === normalizeLabel(trimmed)) return family;
    if (shades.some((shade) => normalizeLabel(trimmed) === shade || normalizeLabel(trimmed).includes(shade))) {
      return family;
    }
  }
  return null;
}

/** Expand preference labels into unique shade tokens (includes the family name itself). */
export function expandColourLabels(labels: string[]): string[] {
  const shades = new Set<string>();
  for (const label of labels) {
    const family = resolveColourFamily(label);
    if (!family) {
      const fallback = normalizeLabel(label);
      if (fallback && fallback !== 'none') shades.add(fallback);
      continue;
    }
    shades.add(normalizeLabel(family));
    for (const shade of COLOUR_FAMILY_SHADES[family] ?? []) shades.add(shade);
  }
  return [...shades];
}

/** True when a product/garment colour string belongs to any of the selected families. */
export function colourMatchesFamily(productColour: string, selectedFamilies: string[]): boolean {
  const haystack = normalizeLabel(productColour || '');
  if (!haystack || !selectedFamilies.length) return false;
  const shades = expandColourLabels(selectedFamilies);
  return shades.some((shade) => haystack === shade || haystack.includes(shade) || shade.includes(haystack));
}
