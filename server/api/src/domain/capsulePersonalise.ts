import type { SilhouetteId } from './silhouette.js';
import type { StarterBasicTemplate } from './wardrobeBasics.js';

const ALL = ['all-season'] as const;
const WARM = ['summer', 'spring', 'all-season'] as const;
const COOL = ['autumn', 'winter', 'all-season'] as const;

export const CLOTHING_GENDERS = ['women', 'men', 'non-binary', 'prefer-not-to-say'] as const;
export type ClothingGenderId = (typeof CLOTHING_GENDERS)[number];

export type CapsuleDepartment = 'women' | 'men' | 'unisex';

export function resolveCapsuleDepartment(gender: ClothingGenderId | null | undefined): CapsuleDepartment {
  if (gender === 'men') return 'men';
  if (gender === 'women') return 'women';
  return 'unisex';
}

/**
 * Prefer an explicit clothing gender. For legacy accounts still on prefer-not-to-say,
 * infer women from dress/skirt openness or feminine shoe styles so womenswear users
 * are not shown menswear by default.
 */
export function resolveEffectiveClothingGender(input: {
  clothingGender?: ClothingGenderId | null;
  dressPreference?: string | null;
  preferredShoeStyles?: string[] | null;
}): ClothingGenderId {
  const explicit = input.clothingGender ?? null;
  if (explicit === 'women' || explicit === 'men' || explicit === 'non-binary') return explicit;

  const dress = input.dressPreference || 'no-preference';
  if (
    dress === 'happy-with-dresses'
    || dress === 'skirts-ok-no-dresses'
    || dress === 'sometimes'
  ) {
    return 'women';
  }

  const shoes = Array.isArray(input.preferredShoeStyles) ? input.preferredShoeStyles : [];
  if (shoes.some((style) => ['flats', 'pumps', 'stilettos', 'block-heels'].includes(style))) {
    return 'women';
  }

  return explicit === 'prefer-not-to-say' ? 'prefer-not-to-say' : 'prefer-not-to-say';
}

export function shopAudienceQueryToken(gender: ClothingGenderId | null | undefined): string | null {
  const department = resolveCapsuleDepartment(gender);
  if (department === 'men') return "men's";
  if (department === 'women') return "women's";
  return null;
}

export function capsuleTitleFor(department: CapsuleDepartment, bodyShapeLabel: string | null): string {
  const base =
    department === 'men'
      ? 'Menswear Capsule Wardrobe'
      : department === 'women'
        ? 'Womenswear Capsule Wardrobe'
        : 'Neutral Capsule Wardrobe';
  return bodyShapeLabel ? `${base} · ${bodyShapeLabel}` : base;
}

/** Menswear mix-and-match foundations — parallel to the women's everyday staples. */
export const MEN_EVERYDAY_STAPLES: StarterBasicTemplate[] = [
  {
    name: 'White Oxford Shirt',
    category: 'tops',
    subcategory: 'Shirt',
    brand: 'Capsule Staple',
    colour: 'White',
    colourHex: '#FFFFFF',
    seasons: [...ALL],
    occasions: ['work', 'casual', 'evening'],
    fabric: 'Cotton oxford',
    careNote: 'Warm iron, hang dry',
    pairingNotes: 'Tuck into chinos for work or leave untucked over jeans.',
    imageUrl: '/capsule/white-button-down.jpg',
    sizeFrom: 'tops',
  },
  {
    name: 'Light Blue Oxford Shirt',
    category: 'tops',
    subcategory: 'Shirt',
    brand: 'Capsule Staple',
    colour: 'Light Blue',
    colourHex: '#A8C4D8',
    seasons: [...ALL],
    occasions: ['work', 'casual', 'weekend'],
    fabric: 'Cotton oxford',
    careNote: 'Warm iron, hang dry',
    pairingNotes: 'Pairs with navy, charcoal, olive, and denim.',
    imageUrl: '/capsule/striped-long-sleeve.jpg',
    sizeFrom: 'tops',
  },
  {
    name: 'White Crew Tee',
    category: 'tops',
    subcategory: 'T-Shirt',
    brand: 'Capsule Staple',
    colour: 'White',
    colourHex: '#F5F5F5',
    seasons: [...ALL],
    occasions: ['casual', 'weekend', 'travel'],
    fabric: 'Cotton jersey',
    careNote: 'Machine wash cold',
    pairingNotes: 'Layer under oxfords, knitwear, or jackets.',
    imageUrl: '/capsule/white-tshirt.jpg',
    sizeFrom: 'tops',
  },
  {
    name: 'Black Crew Tee',
    category: 'tops',
    subcategory: 'T-Shirt',
    brand: 'Capsule Staple',
    colour: 'Black',
    colourHex: '#1E1D20',
    seasons: [...ALL],
    occasions: ['casual', 'weekend', 'evening'],
    fabric: 'Cotton jersey',
    careNote: 'Machine wash cold',
    pairingNotes: 'Balances chinos, denim, and overshirts.',
    imageUrl: '/capsule/black-tshirt.jpg',
    sizeFrom: 'tops',
  },
  {
    name: 'Navy Polo Shirt',
    category: 'tops',
    subcategory: 'Polo',
    brand: 'Capsule Staple',
    colour: 'Navy',
    colourHex: '#1F2A44',
    seasons: [...WARM],
    occasions: ['casual', 'weekend', 'work'],
    fabric: 'Piqué cotton',
    careNote: 'Machine wash cold',
    pairingNotes: 'Smart-casual with chinos or dark jeans.',
    imageUrl: '/capsule/black-ribbed-tank.jpg',
    sizeFrom: 'tops',
  },
  {
    name: 'Grey Crewneck Sweater',
    category: 'tops',
    subcategory: 'Sweater',
    brand: 'Capsule Staple',
    colour: 'Grey',
    colourHex: '#8A8680',
    seasons: [...COOL],
    occasions: ['casual', 'work', 'weekend'],
    fabric: 'Merino blend',
    careNote: 'Hand wash or gentle cycle',
    pairingNotes: 'Layer over tees or under a blazer and trench.',
    imageUrl: '/capsule/cream-crewneck-sweater.jpg',
    sizeFrom: 'tops',
  },
  {
    name: 'Navy Merino Sweater',
    category: 'tops',
    subcategory: 'Sweater',
    brand: 'Capsule Staple',
    colour: 'Navy',
    colourHex: '#1F2A44',
    seasons: [...COOL],
    occasions: ['work', 'evening', 'casual'],
    fabric: 'Merino wool',
    careNote: 'Hand wash or dry clean',
    pairingNotes: 'Sharp with charcoal trousers or dark denim.',
    imageUrl: '/capsule/black-turtleneck.jpg',
    sizeFrom: 'tops',
  },
  {
    name: 'Medium Blue Jeans',
    category: 'bottoms',
    subcategory: 'Jeans',
    brand: 'Capsule Staple',
    colour: 'Medium Blue',
    colourHex: '#4A6FA5',
    seasons: [...ALL],
    occasions: ['casual', 'weekend', 'work'],
    fabric: 'Stretch denim',
    careNote: 'Wash inside out, hang dry',
    pairingNotes: 'Dress up with a blazer or down with sneakers.',
    imageUrl: '/capsule/medium-blue-jeans.jpg',
    sizeFrom: 'bottoms',
  },
  {
    name: 'Dark Wash Jeans',
    category: 'bottoms',
    subcategory: 'Jeans',
    brand: 'Capsule Staple',
    colour: 'Dark Indigo',
    colourHex: '#2C3E5A',
    seasons: [...ALL],
    occasions: ['casual', 'evening', 'work'],
    fabric: 'Stretch denim',
    careNote: 'Wash inside out, hang dry',
    pairingNotes: 'Evening-ready with oxfords, loafers, or boots.',
    imageUrl: '/capsule/medium-blue-jeans.jpg',
    sizeFrom: 'bottoms',
  },
  {
    name: 'Charcoal Chinos',
    category: 'bottoms',
    subcategory: 'Chinos',
    brand: 'Capsule Staple',
    colour: 'Charcoal',
    colourHex: '#4A4A4A',
    seasons: [...ALL],
    occasions: ['work', 'casual', 'weekend'],
    fabric: 'Cotton twill',
    careNote: 'Machine wash cold, hang dry',
    pairingNotes: 'Workhorse with oxfords, polos, and knitwear.',
    imageUrl: '/capsule/black-trousers.jpg',
    sizeFrom: 'bottoms',
  },
  {
    name: 'Beige Chinos',
    category: 'bottoms',
    subcategory: 'Chinos',
    brand: 'Capsule Staple',
    colour: 'Beige',
    colourHex: '#C4A574',
    seasons: [...ALL],
    occasions: ['work', 'casual', 'weekend'],
    fabric: 'Cotton twill',
    careNote: 'Machine wash cold, hang dry',
    pairingNotes: 'Lighten navy knitwear and white shirts.',
    imageUrl: '/capsule/beige-trousers.jpg',
    sizeFrom: 'bottoms',
  },
  {
    name: 'Olive Chinos',
    category: 'bottoms',
    subcategory: 'Chinos',
    brand: 'Capsule Staple',
    colour: 'Olive',
    colourHex: '#6B7355',
    seasons: [...ALL],
    occasions: ['casual', 'weekend', 'travel'],
    fabric: 'Cotton twill',
    careNote: 'Machine wash cold, hang dry',
    pairingNotes: 'Works with white tees, navy sweaters, and field jackets.',
    imageUrl: '/capsule/beige-trousers.jpg',
    sizeFrom: 'bottoms',
  },
  {
    name: 'Navy Blazer',
    category: 'outerwear',
    subcategory: 'Blazer',
    brand: 'Capsule Staple',
    colour: 'Navy',
    colourHex: '#1F2A44',
    seasons: [...ALL],
    occasions: ['work', 'evening', 'casual'],
    fabric: 'Wool blend',
    careNote: 'Dry clean or steam',
    pairingNotes: 'Instant polish over tees, oxfords, and knitwear.',
    imageUrl: '/capsule/beige-blazer.jpg',
    sizeFrom: 'tops',
  },
  {
    name: 'Beige Trench Coat',
    category: 'outerwear',
    subcategory: 'Coat',
    brand: 'Capsule Staple',
    colour: 'Beige',
    colourHex: '#C4A574',
    seasons: [...ALL],
    occasions: ['work', 'casual', 'travel'],
    fabric: 'Cotton gabardine',
    careNote: 'Spot clean or dry clean',
    pairingNotes: 'All-weather layer over any capsule outfit.',
    imageUrl: '/capsule/beige-trench-coat.jpg',
    sizeFrom: 'tops',
  },
  {
    name: 'Olive Field Jacket',
    category: 'outerwear',
    subcategory: 'Jacket',
    brand: 'Capsule Staple',
    colour: 'Olive',
    colourHex: '#6B7355',
    seasons: [...COOL],
    occasions: ['casual', 'weekend', 'travel'],
    fabric: 'Cotton canvas',
    careNote: 'Machine wash cold',
    pairingNotes: 'Utility polish with denim, chinos, and sneakers.',
    imageUrl: '/capsule/olive-chore-jacket.jpg',
    sizeFrom: 'tops',
  },
  {
    name: 'Grey Overshirt',
    category: 'outerwear',
    subcategory: 'Overshirt',
    brand: 'Capsule Staple',
    colour: 'Grey',
    colourHex: '#8A8680',
    seasons: [...COOL],
    occasions: ['casual', 'weekend', 'travel'],
    fabric: 'Brushed cotton',
    careNote: 'Machine wash cold',
    pairingNotes: 'Soft layer over tees when a blazer is too formal.',
    imageUrl: '/capsule/cream-long-cardigan.jpg',
    sizeFrom: 'tops',
  },
  {
    name: 'White Sneakers',
    category: 'shoes',
    subcategory: 'Sneakers',
    brand: 'Capsule Staple',
    colour: 'White',
    colourHex: '#F7F7F7',
    seasons: [...ALL],
    occasions: ['casual', 'weekend', 'travel'],
    fabric: 'Leather',
    careNote: 'Wipe clean',
    pairingNotes: 'Grounds jeans, chinos, and weekend layers.',
    imageUrl: '/capsule/white-sneakers.jpg',
    sizeFrom: 'shoe',
  },
  {
    name: 'Brown Leather Loafers',
    category: 'shoes',
    subcategory: 'Loafers',
    brand: 'Capsule Staple',
    colour: 'Cognac',
    colourHex: '#8B5E3C',
    seasons: [...ALL],
    occasions: ['work', 'casual', 'weekend'],
    fabric: 'Leather',
    careNote: 'Condition leather, store with trees',
    pairingNotes: 'Smart finish for chinos, dark jeans, and trousers.',
    imageUrl: '/capsule/nude-ballet-flats.jpg',
    sizeFrom: 'shoe',
  },
  {
    name: 'Black Chelsea Boots',
    category: 'shoes',
    subcategory: 'Boots',
    brand: 'Capsule Staple',
    colour: 'Black',
    colourHex: '#1A1A1A',
    seasons: [...COOL],
    occasions: ['casual', 'work', 'evening'],
    fabric: 'Leather',
    careNote: 'Condition leather, keep shoe trees in',
    pairingNotes: 'Everyday shoe for jeans, chinos, and knitwear.',
    imageUrl: '/capsule/black-ankle-boots.jpg',
    sizeFrom: 'shoe',
  },
  {
    name: 'Tan Desert Boots',
    category: 'shoes',
    subcategory: 'Boots',
    brand: 'Capsule Staple',
    colour: 'Tan',
    colourHex: '#C8A882',
    seasons: [...ALL],
    occasions: ['casual', 'weekend', 'travel'],
    fabric: 'Suede',
    careNote: 'Protect from rain, brush suede',
    pairingNotes: 'Finish olive and beige chinos cleanly.',
    imageUrl: '/capsule/beige-knee-high-boots.jpg',
    sizeFrom: 'shoe',
  },
  {
    name: 'Brown Leather Belt',
    category: 'accessories',
    subcategory: 'Belt',
    brand: 'Capsule Staple',
    colour: 'Cognac',
    colourHex: '#8B5E3C',
    seasons: [...ALL],
    occasions: ['work', 'casual', 'weekend'],
    fabric: 'Leather',
    careNote: 'Wipe clean',
    pairingNotes: 'Defines chinos, jeans, and tailored trousers.',
    imageUrl: '/capsule/brown-leather-belt.jpg',
  },
  {
    name: 'Black Leather Belt',
    category: 'accessories',
    subcategory: 'Belt',
    brand: 'Capsule Staple',
    colour: 'Black',
    colourHex: '#1E1D20',
    seasons: [...ALL],
    occasions: ['work', 'evening', 'casual'],
    fabric: 'Leather',
    careNote: 'Wipe clean',
    pairingNotes: 'Matches black boots and evening trousers.',
    imageUrl: '/capsule/brown-leather-belt.jpg',
  },
  {
    name: 'Leather Messenger Bag',
    category: 'bags',
    subcategory: 'Messenger',
    brand: 'Capsule Staple',
    colour: 'Tan',
    colourHex: '#A67C52',
    seasons: [...ALL],
    occasions: ['work', 'casual', 'travel'],
    fabric: 'Leather',
    careNote: 'Wipe clean',
    pairingNotes: 'Carries work days with blazer, chinos, and boots.',
    imageUrl: '/capsule/tan-crossbody-bag.jpg',
  },
  {
    name: 'Neutral Sunglasses',
    category: 'accessories',
    subcategory: 'Sunglasses',
    brand: 'Capsule Staple',
    colour: 'Tortoise',
    colourHex: '#6B4F3A',
    seasons: [...ALL],
    occasions: ['casual', 'weekend', 'travel'],
    fabric: 'Acetate',
    careNote: 'Store in a hard case',
    pairingNotes: 'Completes day looks with denim, trench, and sneakers.',
    imageUrl: '/capsule/neutral-sunglasses.jpg',
  },
];

const SILHOUETTE_NOTES: Record<SilhouetteId, { women: string; men: string; unisex: string }> = {
  hourglass: {
    women: 'Defined waist — favour belted jackets, wrap or fit-and-flare dresses, and tucked tops.',
    men: 'Balanced frame — keep shirts lightly shaped and use a belt to mark the waist.',
    unisex: 'Use belts and half-tucks to show waist definition without clinging.',
  },
  pear: {
    women: 'Balance fuller hips with structured shoulders, A-line skirts, and darker or straighter bottoms.',
    men: 'Straight or tapered trousers with structured jackets keep proportions calm through the hip.',
    unisex: 'Add structure on top and keep lower pieces clean and elongated.',
  },
  'inverted-triangle': {
    women: 'Soften broad shoulders with open necklines and add gentle volume through wide-leg or A-line bottoms.',
    men: 'Avoid heavy shoulder pads; add easy volume below with relaxed chinos or straight jeans.',
    unisex: 'Keep shoulders soft and give the lower half a little more shape or volume.',
  },
  apple: {
    women: 'Elongate with open necklines, soft long cardigans, and column or empire silhouettes — skip tight waist belts.',
    men: 'Unstructured jackets, straight trousers, and V or open necklines keep the midsection easy.',
    unisex: 'Favour vertical lines, soft layers, and trousers with a clean straight fall.',
  },
  rectangle: {
    women: 'Create shape with belts, wrap details, and layered textures.',
    men: 'Layer textures — knit over shirt, overshirt over tee — and use a belt to break the vertical line.',
    unisex: 'Belts, layers, and mixed textures add shape where the frame is even.',
  },
};

function clonePiece(piece: StarterBasicTemplate): StarterBasicTemplate {
  return {
    ...piece,
    seasons: [...piece.seasons],
    occasions: [...piece.occasions],
  };
}

function appendNote(piece: StarterBasicTemplate, note: string): StarterBasicTemplate {
  const next = clonePiece(piece);
  next.pairingNotes = `${next.pairingNotes} ${note}`.trim();
  return next;
}

function renameSubcategory(piece: StarterBasicTemplate, subcategory: string, pairingExtra: string): StarterBasicTemplate {
  return appendNote({ ...clonePiece(piece), subcategory }, pairingExtra);
}

function applyDressPreference(
  pieces: StarterBasicTemplate[],
  dressPreference: string | null | undefined,
): StarterBasicTemplate[] {
  const pref = dressPreference || 'no-preference';
  if (pref === 'avoid-dresses-skirts') {
    return pieces.filter((piece) => piece.category !== 'dresses' && piece.subcategory.toLowerCase() !== 'skirt');
  }
  if (pref === 'skirts-ok-no-dresses') {
    return pieces.filter((piece) => piece.category !== 'dresses');
  }
  if (pref === 'sometimes') {
    // Keep at most one dress for occasion dressing.
    let keptDress = false;
    return pieces.filter((piece) => {
      if (piece.category !== 'dresses') return true;
      if (keptDress) return false;
      keptDress = true;
      return true;
    });
  }
  return pieces;
}

function applyWomenSilhouette(pieces: StarterBasicTemplate[], shape: SilhouetteId): StarterBasicTemplate[] {
  return pieces.map((piece) => {
    let next = clonePiece(piece);
    if (shape === 'pear') {
      if (piece.name === 'Black Midi Skirt') {
        next = renameSubcategory(next, 'A-line Skirt', 'A-line cut balances the hip.');
      }
      if (piece.name === 'Beige Blazer') {
        next = appendNote(next, 'Structured shoulders balance proportion.');
      }
      if (piece.name === 'Ecru Wide-Leg Jeans') {
        next = appendNote(next, 'Wide leg elongates and balances the lower half.');
      }
    }
    if (shape === 'inverted-triangle') {
      if (piece.name === 'White Ribbed Tank' || piece.name === 'Black Ribbed Tank') {
        next = appendNote(next, 'Soft open neckline keeps shoulders light.');
      }
      if (piece.name === 'Ecru Wide-Leg Jeans' || piece.name === 'Black Midi Skirt') {
        next = appendNote(next, 'Adds gentle volume below the waist.');
      }
      if (piece.name === 'Beige Blazer') {
        next = appendNote(next, 'Keep the shoulder soft — skip heavy padding.');
      }
    }
    if (shape === 'apple') {
      if (piece.name === 'Taupe Sweater Dress') {
        next = appendNote(next, 'Wear unbelted in a soft column; open neckline elongates.');
      }
      if (piece.name === 'Black Midi Dress') {
        next = renameSubcategory(next, 'Column Dress', 'Empire or column cut skims the midsection.');
      }
      if (piece.name === 'Cream Long Cardigan') {
        next = appendNote(next, 'Long open layer creates a vertical line.');
      }
      if (piece.name === 'Brown Leather Belt') {
        next = appendNote(next, 'Use lightly — avoid cinching tightly at the midsection.');
      }
    }
    if (shape === 'hourglass') {
      if (piece.name === 'Black Midi Dress' || piece.name === 'Taupe Sweater Dress') {
        next = appendNote(next, 'Wrap or belted versions show the waist.');
      }
      if (piece.name === 'Brown Leather Belt') {
        next = appendNote(next, 'Mark the waist over dresses, trousers, and coats.');
      }
    }
    if (shape === 'rectangle') {
      if (piece.name === 'Brown Leather Belt' || piece.name === 'Beige Trench Coat') {
        next = appendNote(next, 'Belt to create waist definition.');
      }
      if (piece.name === 'Cream Long Cardigan') {
        next = appendNote(next, 'Texture and layering add shape.');
      }
    }
    return next;
  });
}

function applyMenSilhouette(pieces: StarterBasicTemplate[], shape: SilhouetteId): StarterBasicTemplate[] {
  return pieces.map((piece) => {
    let next = clonePiece(piece);
    if (shape === 'inverted-triangle' && piece.name === 'Navy Blazer') {
      next = appendNote(next, 'Choose a soft natural shoulder.');
    }
    if (shape === 'apple' && (piece.name === 'Charcoal Chinos' || piece.name === 'Beige Chinos')) {
      next = appendNote(next, 'Straight leg with a clean fall through the midsection.');
    }
    if (shape === 'pear' && piece.name === 'Navy Blazer') {
      next = appendNote(next, 'Structure on top balances the lower half.');
    }
    if (shape === 'rectangle' && piece.name === 'Brown Leather Belt') {
      next = appendNote(next, 'Break the vertical line at the waist.');
    }
    return next;
  });
}

function applyUnisexSilhouette(pieces: StarterBasicTemplate[], shape: SilhouetteId): StarterBasicTemplate[] {
  return pieces.map((piece) => {
    let next = clonePiece(piece);
    if (shape === 'rectangle' && piece.name === 'Brown Leather Belt') {
      next = appendNote(next, 'Belt to create waist definition.');
    }
    if (shape === 'apple' && piece.name === 'Cream Long Cardigan') {
      next = appendNote(next, 'Long open layer creates a vertical line.');
    }
    if (shape === 'pear' && piece.name === 'Ecru Wide-Leg Jeans') {
      next = appendNote(next, 'Wide leg elongates and balances the lower half.');
    }
    return next;
  });
}

export function silhouetteCapsuleGuidance(
  shape: SilhouetteId | null | undefined,
  department: CapsuleDepartment,
): string | null {
  if (!shape) return null;
  return SILHOUETTE_NOTES[shape][department];
}

/**
 * Build a gender-aware staple list, then tune cuts/notes for styling silhouette
 * and dress/skirt preference. Does not invent medical claims — fashion cut guidance only.
 */
export function personaliseCapsuleTemplates(
  womenStaples: StarterBasicTemplate[],
  options: {
    clothingGender?: ClothingGenderId | null;
    bodyShape?: SilhouetteId | null;
    dressPreference?: string | null;
  } = {},
): { templates: StarterBasicTemplate[]; department: CapsuleDepartment } {
  const department = resolveCapsuleDepartment(options.clothingGender);
  let templates =
    department === 'men'
      ? MEN_EVERYDAY_STAPLES.map(clonePiece)
      : womenStaples.map(clonePiece);

  if (department === 'unisex') {
    // Separates-first unisex base: women's staples without assuming dresses, plus a few menswear anchors.
    const womenSeparates = womenStaples.filter(
      (piece) => piece.category !== 'dresses' && piece.subcategory.toLowerCase() !== 'skirt',
    );
    const menswearAnchors = MEN_EVERYDAY_STAPLES.filter((piece) =>
      ['White Oxford Shirt', 'Charcoal Chinos', 'Brown Leather Loafers', 'Navy Blazer', 'Olive Field Jacket'].includes(piece.name),
    );
    const byName = new Map<string, StarterBasicTemplate>();
    for (const piece of [...womenSeparates, ...menswearAnchors]) {
      if (!byName.has(piece.name)) byName.set(piece.name, clonePiece(piece));
    }
    templates = [...byName.values()];
  }

  templates = applyDressPreference(templates, options.dressPreference);

  const shape = options.bodyShape ?? null;
  if (shape) {
    if (department === 'men') templates = applyMenSilhouette(templates, shape);
    else if (department === 'women') templates = applyWomenSilhouette(templates, shape);
    else templates = applyUnisexSilhouette(templates, shape);
  }

  return { templates, department };
}
