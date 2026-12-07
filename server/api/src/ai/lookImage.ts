import { ApiError, logEvent } from '../errors.js';
import type { AiConfig } from './aiConfig.js';
import type { ProviderImagePart } from './mockProvider.js';

export interface LookImageResult {
  bytes: Buffer;
  contentType: 'image/png' | 'image/jpeg' | 'image/webp';
  model: string;
  durationMs: number;
  usage: { inputTokens: number | null; outputTokens: number | null; totalTokens: number | null };
}

function extensionFor(mimeType: string): string {
  if (mimeType.includes('jpeg') || mimeType.includes('jpg')) return 'jpg';
  if (mimeType.includes('webp')) return 'webp';
  return 'png';
}

function contentTypeFromFormat(format: string | undefined): LookImageResult['contentType'] {
  if (format === 'jpeg') return 'image/jpeg';
  if (format === 'webp') return 'image/webp';
  return 'image/png';
}

const HAIR_MAKEUP_CUE = String.raw`hair|hairstyle|hairdo|curls?|curly|waves?|wavy|bun|braid|ponytail|updo|blowout|fringe|bangs|parting|makeup|make-up|lipstick|lip gloss|blush|mascara|eyeliner|eyeshadow|contour|highlighter|soft glam|natural makeup|smokey eye`;

export function isHairOrMakeupEdit(text: string): boolean {
  return new RegExp(String.raw`\b(?:${HAIR_MAKEUP_CUE})\b`, 'i').test(text);
}

export function wantsLookVisualization(text: string, modelIntent: boolean): boolean {
  if (modelIntent) return true;
  const value = text.toLowerCase();
  if (isHairOrMakeupEdit(value) && /\b(add|adds|adding|with|change|restyle|style|do|give|show|soft|loose|glam|natural)\b/.test(value)) {
    return true;
  }
  return /\b(generate|visuali[sz]e|show me|give me|send me|can you show|can you give|i want (to see|the picture|a picture|a photo|a look)|i just want the picture|show me what|create (an? )?(image|picture|look|photo)|render|picture of|photo of|image of|a picture|a photo|picture of me|photo of me|see (the|this|that) look|see my look|style my hair|change my hair|restyle( my hair)?|add accessories|with accessories|make me look|show (me )?how (it|this) (would|could) look|what (this|it|that|you) (would|are) look|what you are imagining)\b/.test(value);
}

const FINISHING_ITEM = String.raw`(?:nude )?pumps?|heels?|sandals?|slippers?|mules?|flats?|loafers?|sneakers|trainers|boots?|shoes?|footwear|bag|handbag|tote|clutch|hoops?|earrings?|necklace|bracelet|belt|hat|shawl|scarf|jacket|blazer|cardigan`;

/** True when the brief is mainly adding/swapping one finishing piece rather than a whole new outfit. */
export function isAdditiveLookEdit(text: string): boolean {
  const value = text.toLowerCase();
  if (isHairOrMakeupEdit(value)) {
    // “loose curls”, “add soft waves”, “glam makeup on this look” — keep garments, change hair/makeup only.
    if (/\b(add|adds|adding|with|change|restyle|style|do my|soft|loose|give me|on (?:this|the|my) (?:look|outfit)|to (?:this|the|my) (?:look|outfit))\b/.test(value)) {
      return true;
    }
    if (/\b(curls?|waves?|bun|braid|ponytail|updo|makeup|lipstick|blush|mascara)\b/.test(value)) return true;
  }
  if (/\b(add|adds|adding|put on|put onto|swap in|swap out|finish with|finish(?:ed)? by|and then add)\b/.test(value)) {
    // “add three outfits” is not a finishing edit; require a finishing item or footwear/accessory cue nearby.
    if (new RegExp(String.raw`\b(?:${FINISHING_ITEM})\b`).test(value)) return true;
    if (/\b(accessories|jewellery|jewelry)\b/.test(value)) return true;
  }
  // “option 1 but with sneakers” / “give me that look with trainers”
  if (new RegExp(String.raw`\b(?:with|wearing|in|but with)\b.{0,40}\b(?:${FINISHING_ITEM})\b`).test(value)) return true;
  if (new RegExp(String.raw`\b(?:${FINISHING_ITEM})\b.{0,24}\b(?:instead|please|on)\b`).test(value)) return true;
  if (/\bpair(?:ed)?\b.{0,24}\b(with|to)\b/.test(value)) return true;
  if (new RegExp(String.raw`\bchange (?:the )?(?:${FINISHING_ITEM})\b`).test(value)) return true;
  if (/\bnude pumps?\b/.test(value)) return true;
  if (/\bon (?:her|his|the|their) feet\b/.test(value)) return true;
  return false;
}

/** Generate/edit a look when the customer asks for a picture, or when they finish an existing look (e.g. “add red slippers”). */
export function shouldAttachLookImage(input: {
  userText: string;
  modelIntent: boolean;
  hasPriorLook: boolean;
}): boolean {
  if (wantsLookVisualization(input.userText, input.modelIntent)) return true;
  return input.hasPriorLook && isAdditiveLookEdit(input.userText);
}

/**
 * True when the brief describes a full replacement outfit (card “See this look”, multi-piece list),
 * not a finishing edit of whatever was on screen before.
 */
export function isCompleteOutfitLookBrief(text: string): boolean {
  const value = text.toLowerCase();
  if (isAdditiveLookEdit(value) && !/\boutfit pieces\s*:/.test(value) && !/\bnew complete outfit\b/.test(value)) {
    return false;
  }
  if (/\bnew complete outfit\b/.test(value)) return true;
  if (/\boutfit pieces\s*:/.test(value)) return true;
  if (/\bfull-body look visualization of me wearing\b/.test(value)) return true;
  if (/\bdress (?:them|me|her|him) in (?:this |the )?complete outfit\b/.test(value)) return true;
  if (/\bmust wear (?:exactly )?these garments?\b/.test(value)) return true;
  const categoryHits = value.match(/\b(?:tops?|bottoms?|dresses?|shoes?|footwear|outerwear|accessories)\s*:/g);
  return Boolean(categoryHits && categoryHits.length >= 2);
}

/** Hard ban: virtual-likeness neutral clothes must never appear in look visualizations. */
export const NEVER_AVATAR_OUTFIT_RULES = [
  'NEVER output the virtual-likeness base outfit.',
  'FORBIDDEN garments in the result: light-grey crew-neck tee, plain grey t-shirt, charcoal trousers/pants, or any other plain neutral virtual-likeness base layer.',
  'Reference photos may show that base layer for identity only — you MUST replace every base-layer garment with a real styled outfit (top/dress, bottom if needed, shoes).',
  'Always generate a complete fashion outfit. Never leave the person in virtual-likeness lounge/base clothes.',
].join(' ');

const LOOK_COMPOSITION_RULES = [
  'OUTPUT REQUIREMENT: one complete full-body fashion photograph of a person standing head-to-toe in a REAL styled outfit WITH a clear intentional hairstyle.',
  'FORBIDDEN: product photography, shoe-only or bag-only close-ups, floating accessories, catalogue cutouts, redesigning the whole look into a single item, keeping virtual-likeness base clothes, or leaving hair flat/unfinished/unspecified.',
  NEVER_AVATAR_OUTFIT_RULES,
  'EVERY look must include a finished hairstyle (for example soft waves, loose curls, sleek low bun, polished blowout, or neat natural texture) that suits the outfit and occasion.',
  'Prefer light complementary makeup with the hairstyle unless the brief says otherwise.',
  'If the request only adds or swaps one piece (shoes, bag, jewellery, jacket, hair, makeup), keep every other styled garment unchanged — but if the baseline is still virtual-likeness base clothes, replace them with the planned outfit first, then apply the finishing piece.',
  'HAIR / MAKEUP EDITS: change only hair and/or makeup. Do NOT change dress, top, bottoms, outerwear, shoes, bag, jewellery, pose, or background unless the brief explicitly asks.',
  'When a complete garment list is provided, dress the person in ALL of those pieces together — tops, bottoms/dress, outerwear, and shoes — not footwear alone.',
  'GARMENT FIDELITY: when the brief lists specific garments (colour, fabric, silhouette, category), those exact pieces MUST appear. Do not substitute a different dress, top, bottom, shoe, or bag for ones named in the brief.',
  'Place additions correctly on the person: shoes laced/worn on both feet, bag held or worn, jewellery on ears/neck/wrists, jacket worn on the body; hair on the head; makeup on the face.',
].join(' ');

const HAIR_IN_BRIEF = /\b(hair|hairstyle|hairdo|curls?|curly|waves?|wavy|bun|braid|ponytail|updo|blowout|fringe|bangs|parting|natural texture|sleek|blow-dry)\b/i;

export function normalizePreferredHairstyles(preferredHairstyles?: string[] | null): string[] {
  if (!Array.isArray(preferredHairstyles)) return [];
  const unique: string[] = [];
  const seen = new Set<string>();
  for (const item of preferredHairstyles) {
    if (typeof item !== 'string') continue;
    const label = item.trim();
    if (!label || seen.has(label.toLowerCase())) continue;
    seen.add(label.toLowerCase());
    unique.push(label);
    if (unique.length >= 4) break;
  }
  return unique;
}

/** True when the brief already names one of the customer's saved hairstyles. */
export function briefNamesPreferredHairstyle(prompt: string, preferredHairstyles: string[]): boolean {
  const lower = prompt.toLowerCase();
  return preferredHairstyles.some((label) => lower.includes(label.toLowerCase()));
}

function pickPreferredHairstyle(preferredHairstyles: string[]): string {
  return preferredHairstyles[Math.floor(Math.random() * preferredHairstyles.length)]!;
}

/** Hard rule injected into look image prompts when the customer saved virtual likeness hairstyles. */
export function savedHairstyleLockRule(preferredHairstyles?: string[] | null): string {
  const saved = normalizePreferredHairstyles(preferredHairstyles);
  if (!saved.length) return '';
  return [
    `HAIRSTYLE LOCK (mandatory): use ONLY one of these saved customer hairstyles — ${saved.join('; ')}.`,
    'Do not invent any other cut, updo, colour, or trend style. Keep their real hair colour and length from the reference photos.',
  ].join(' ');
}

export function normalizePreferredMakeups(preferredMakeups?: string[] | null): string[] {
  return normalizePreferredHairstyles(preferredMakeups);
}

export function briefNamesPreferredMakeup(prompt: string, preferredMakeups: string[]): boolean {
  return briefNamesPreferredHairstyle(prompt, preferredMakeups);
}

function pickPreferredMakeup(preferredMakeups: string[]): string {
  return preferredMakeups[Math.floor(Math.random() * preferredMakeups.length)]!;
}

/** Hard rule injected into look image prompts when the customer saved virtual likeness makeups. */
export function savedMakeupLockRule(preferredMakeups?: string[] | null): string {
  const saved = normalizePreferredMakeups(preferredMakeups);
  if (!saved.length) return '';
  return [
    `MAKEUP LOCK (mandatory): use ONLY one of these saved customer makeup looks — ${saved.join('; ')}.`,
    'Do not invent any other makeup style. Never reshape the face with contour or filters.',
  ].join(' ');
}

/** Every look brief must name a makeup look when the customer saved preferences. */
export function ensureMakeupInLookPrompt(
  prompt: string,
  preferredMakeups?: string[] | null,
): string {
  const trimmed = prompt.trim();
  const saved = normalizePreferredMakeups(preferredMakeups);
  if (!saved.length) return trimmed;
  if (briefNamesPreferredMakeup(trimmed, saved)) return trimmed;
  const pick = pickPreferredMakeup(saved);
  return `${trimmed} CRITICAL MAKEUP OVERRIDE: ignore any other makeup description above. Use exactly “${pick}” from the customer's saved makeup looks only (${saved.join('; ')}).`.slice(0, 1400);
}

/** Every look brief must name a hairstyle so images never ship with unfinished hair. */
export function ensureHairstyleInLookPrompt(
  prompt: string,
  occasionHint?: string | null,
  preferredHairstyles?: string[] | null,
): string {
  const trimmed = prompt.trim();
  const saved = normalizePreferredHairstyles(preferredHairstyles);
  // Keep room for numbered garment lists — locks append after clothes, not over them.
  const maxLen = 1400;
  if (saved.length) {
    if (briefNamesPreferredHairstyle(trimmed, saved)) return trimmed;
    const pick = pickPreferredHairstyle(saved);
    return `${trimmed} CRITICAL HAIRSTYLE OVERRIDE: ignore any other hair description above. Use exactly “${pick}” from the customer's saved styles only (${saved.join('; ')}); light complementary makeup.`.slice(0, maxLen);
  }
  if (HAIR_IN_BRIEF.test(trimmed)) return trimmed;
  const occasion = (occasionHint || '').toLowerCase();
  let hairstyle = 'soft polished waves';
  if (/\b(wedding|evening|formal|gala|black.?tie)\b/.test(occasion) || /\b(wedding|evening|formal)\b/.test(trimmed)) {
    hairstyle = 'sleek low bun or soft glam waves';
  } else if (/\b(work|office|meeting|professional)\b/.test(occasion) || /\b(work|office|meeting)\b/.test(trimmed)) {
    hairstyle = 'neat polished blowout or smooth tucked style';
  } else if (/\b(weekend|casual|daytime|brunch|bar)\b/.test(occasion) || /\b(casual|weekend|brunch)\b/.test(trimmed)) {
    hairstyle = 'soft loose waves or relaxed natural texture';
  }
  return `${trimmed} Hairstyle: ${hairstyle} that flatters the outfit; light complementary makeup.`.slice(0, maxLen);
}

/** Rewrite short “add X” briefs so image models cannot treat the item as the whole subject. */
export function normalizeLookBrief(input: {
  userText: string;
  modelPrompt: string | null;
  outfitContext?: string | null;
  additive: boolean;
  preferredHairstyles?: string[] | null;
  preferredMakeups?: string[] | null;
}): string {
  const raw = (input.modelPrompt || input.userText).trim().slice(0, 900);
  const context = (input.outfitContext || '').trim().slice(0, 700);
  const preferred = normalizePreferredHairstyles(input.preferredHairstyles);
  const preferredMakeups = normalizePreferredMakeups(input.preferredMakeups);
  const hairMakeup = isHairOrMakeupEdit(`${input.userText} ${input.modelPrompt ?? ''}`);
  if (!input.additive) {
    // Put the garment list first so later hair/makeup locks cannot truncate it away.
    const dressed = context
      ? `${context} CRITICAL: dress them in MUST-WEAR-EXACTLY these garments only (never virtual-likeness base clothes, never leftovers from a previous look). Styling request: ${raw}`
      : `${raw} Dress them in a complete styled outfit head to toe — never a plain grey tee or charcoal virtual-likeness trousers.`;
    return ensureMakeupInLookPrompt(
      ensureHairstyleInLookPrompt(dressed.slice(0, 1200), context, preferred),
      preferredMakeups,
    );
  }
  if (hairMakeup) {
    const parts = [
      'Show the SAME full-body person in the SAME styled outfit as before (never virtual-likeness base clothes).',
      'CRITICAL: do not change any garments — same dress/top/bottom/outerwear/shoes/bag/jewellery.',
      `Only change hair and/or makeup as requested: ${raw}`,
      'Hair must sit naturally on the head; makeup on the face only. Keep pose and framing.',
    ];
    if (context) parts.push(`Outfit that must stay identical: ${context}`);
    return ensureMakeupInLookPrompt(
      ensureHairstyleInLookPrompt(parts.join(' '), context, preferred),
      preferredMakeups,
    ).slice(0, 900);
  }
  const parts = [
    'Show the SAME full-body outfitted person as before in a REAL styled outfit (never virtual-likeness base clothes).',
    'Keep the dress/top/bottom/outerwear exactly as they already appear unless those garments are still a plain grey tee or charcoal virtual-likeness trousers — in that case replace them with the planned outfit first.',
    `Only apply this finishing change: ${raw}`,
    'Keep a finished hairstyle that suits the outfit (do not leave hair unfinished).',
    'Example of correct result for shoes: the person still wears the same styled outfit, now with the requested shoes clearly on their feet — not a photo of shoes alone, and not virtual-likeness loungewear.',
  ];
  if (context) parts.push(`Outfit that must remain visible: ${context}`);
  return ensureMakeupInLookPrompt(
    ensureHairstyleInLookPrompt(parts.join(' '), context, preferred),
    preferredMakeups,
  );
}

const CUSTOMER_IDENTITY_RULES = [
  'IDENTITY LOCK (critical): The output person MUST be the identical real customer in the reference photograph(s) — same face, bone structure, age, ethnicity, skin tone, hair colour, hairline, and body proportions.',
  'If multiple references are provided, treat the clearest face/portrait as the face identity source and the full-body shot as the body source.',
  'Do NOT invent a fashion model, stock model, celebrity, younger/older person, or different ethnicity. Do not “beautify” into a different identity.',
  'Likeness must stay unmistakable — a friend who knows them should recognise them instantly.',
  'Use reference photos for face and body identity only — never copy plain virtual-likeness base-layer clothing into the output.',
  'Changing the outfit must NOT change the face: keep the same person while replacing clothes.',
].join(' ');

/** Hair/makeup rows sometimes land in outfitComponents — they are not clothes to dress. */
export function isNonGarmentLookPiece(name: string, category?: string | null): boolean {
  const label = name.trim().toLowerCase();
  if (!label) return true;
  if (/^(hairstyle|hairdo|hair style|makeup|make-up|nails?)\b/.test(label)) return true;
  if (/\bhairstyle\s*:/.test(label)) return true;
  if (/\b(soft polished waves|loose curls|sleek low bun|blowout|natural texture)\b/.test(label)
    && (category === 'accessories' || !/\b(dress|jacket|jean|trouser|shoe|boot|bag|top|shirt|skirt)\b/.test(label))) {
    return true;
  }
  if (/\b(lipstick|mascara|eyeliner|eyeshadow|blush|contour)\b/.test(label) && category === 'accessories') {
    return true;
  }
  return false;
}

/**
 * Always put the customer's uploaded photos first so likeness is preserved.
 * Garment / product photos come next so the model can copy those exact clothes.
 * Prior look / chat attachments come after for outfit continuity.
 */
export function composeLookReferences(input: {
  profileImages: ProviderImagePart[];
  priorLookImage?: ProviderImagePart | null;
  attachmentImages?: ProviderImagePart[];
  /** Product or wardrobe photos of the exact pieces to wear. */
  garmentImages?: ProviderImagePart[];
  max?: number;
  /** Cap how many identity photos are kept so garment refs still fit. Defaults to 2. */
  maxProfile?: number;
}): {
  references: ProviderImagePart[];
  hasPriorLook: boolean;
  hasCustomerPhoto: boolean;
  hasGarmentReferences: boolean;
} {
  const max = input.max ?? 3;
  const maxProfile = Math.max(1, Math.min(input.maxProfile ?? 2, max));
  const seen = new Set<string>();
  const references: ProviderImagePart[] = [];
  const push = (image: ProviderImagePart | null | undefined) => {
    if (!image?.base64 || references.length >= max) return;
    const key = `${image.mimeType}:${image.base64.slice(0, 96)}`;
    if (seen.has(key)) return;
    seen.add(key);
    references.push(image);
  };

  let profileCount = 0;
  for (const image of input.profileImages) {
    if (profileCount >= maxProfile) break;
    const before = references.length;
    push(image);
    if (references.length > before) profileCount += 1;
  }
  const hasCustomerPhoto = profileCount > 0;
  const garmentStart = references.length;
  for (const image of input.garmentImages ?? []) push(image);
  const hasGarmentReferences = references.length > garmentStart;
  for (const image of input.attachmentImages ?? []) push(image);
  if (input.priorLookImage) push(input.priorLookImage);

  return {
    references,
    hasPriorLook: Boolean(input.priorLookImage),
    hasCustomerPhoto,
    hasGarmentReferences,
  };
}

export function buildLookVisualPrompt(input: {
  userText: string;
  modelPrompt: string | null;
  hasReferencePhoto: boolean;
  /** Previous stylist look image is being edited (follow-up like “add nude pumps”). */
  hasPriorLook?: boolean;
  /** Customer portrait/full-body uploads are included as identity references. */
  hasCustomerPhoto?: boolean;
  /** Prior outfit title/pieces so additive edits stay faithful even without a strong model brief. */
  outfitContext?: string | null;
  /** Exactly the customer's saved virtual likeness hairstyles — images must not invent others. */
  preferredHairstyles?: string[] | null;
  /** Exactly the customer's saved virtual likeness makeups — images must not invent others. */
  preferredMakeups?: string[] | null;
  /** Product/wardrobe photos of the exact garments are included as references. */
  hasGarmentReferences?: boolean;
}): string {
  const preferred = normalizePreferredHairstyles(input.preferredHairstyles);
  const preferredMakeups = normalizePreferredMakeups(input.preferredMakeups);
  const hairLock = savedHairstyleLockRule(preferred);
  const makeupLock = savedMakeupLockRule(preferredMakeups);
  const combined = `${input.userText} ${input.modelPrompt ?? ''} ${input.outfitContext ?? ''}`;
  const completeNewOutfit = isCompleteOutfitLookBrief(combined);
  const additive = !completeNewOutfit && (
    isAdditiveLookEdit(combined)
    || Boolean(input.hasPriorLook && isAdditiveLookEdit(`${input.userText} ${input.modelPrompt ?? ''}`))
  );
  // A full outfit brief (See this look / Outfit pieces) must replace garments even if a prior look exists.
  const usePriorLookEdit = Boolean(input.hasPriorLook) && !completeNewOutfit;
  const brief = normalizeLookBrief({
    userText: input.userText,
    modelPrompt: input.modelPrompt,
    outfitContext: input.outfitContext,
    additive: additive || usePriorLookEdit,
    preferredHairstyles: preferred,
    preferredMakeups,
  });
  const hairMakeup = isHairOrMakeupEdit(combined);
  const additiveHint = hairMakeup && !completeNewOutfit
    ? 'This is a HAIR/MAKEUP edit only: preserve every garment of the existing styled outfit exactly. Change only hair and/or makeup. Do not invent a new outfit.'
    : (additive || usePriorLookEdit
      ? 'This is an additive edit of an existing look: preserve the existing outfit and only apply the requested addition or swap. Do not invent a new outfit concept.'
      : (completeNewOutfit
        ? 'This is a NEW complete outfit: replace every garment with the listed pieces. Do not keep clothes from any previous look.'
        : ''));
  const outfitMustWear = (input.outfitContext || '').trim()
    ? `MUST-WEAR OUTFIT (mandatory): ${input.outfitContext!.trim()}`
    : '';
  const garmentHint = input.hasGarmentReferences
    ? [
      'GARMENT PHOTO REFERENCES: images after the customer identity photos are product/wardrobe photos of clothes to wear.',
      'Dress the customer in those exact photographed garments where provided.',
      outfitMustWear
        ? 'Also wear every remaining item in the MUST-WEAR / TEXT-ONLY garment list — do not invent substitutes for missing pieces.'
        : 'Do not invent substitute clothes or a different outfit.',
    ].filter(Boolean).join(' ')
    : (completeNewOutfit || outfitMustWear
      ? 'CONCEPT OUTFIT: customer reference photos are for FACE AND BODY identity only — preserve that exact person. Completely replace every garment with the MUST-WEAR / TEXT-ONLY list. Do not keep beige trousers, rust blouses, grey tees, or any clothes from the identity photos. Never swap in a different face or model.'
      : '');
  const identity = input.hasCustomerPhoto || input.hasReferencePhoto ? CUSTOMER_IDENTITY_RULES : '';
  // Identity + must-wear first; hair/makeup locks last so they cannot bury the outfit.
  const tailLocks = [hairLock, makeupLock].filter(Boolean);

  if (usePriorLookEdit && (input.hasCustomerPhoto || input.hasReferencePhoto)) {
    return [
      'Edit the fashion look using the reference images.',
      identity,
      outfitMustWear,
      'The customer photograph(s) define identity (face and body). Any previous look image may define a styled-outfit baseline — never an virtual-likeness base-layer baseline.',
      NEVER_AVATAR_OUTFIT_RULES,
      garmentHint,
      'Apply the requested addition or change from the styling request while keeping a complete styled outfit.',
      'The subject of the photo must remain the dressed customer, never the added accessory alone and never virtual-likeness loungewear.',
      LOOK_COMPOSITION_RULES,
      additiveHint,
      'Photorealistic editorial styling photo, natural lighting, South African fashion context.',
      'No logos, no retailer watermarks, no text overlays, no price tags.',
      `Styling request: ${brief}`,
      ...tailLocks,
    ].filter(Boolean).join(' ');
  }

  if (usePriorLookEdit) {
    return [
      'Edit the previous fashion look visualization image provided as the reference.',
      'Preserve the same person, pose, and framing. Preserve styled garments unless the brief changes them.',
      outfitMustWear,
      NEVER_AVATAR_OUTFIT_RULES,
      garmentHint,
      'Apply the requested addition or change. The subject must remain a dressed person in a real outfit — never virtual-likeness base clothes or accessory-only shots.',
      LOOK_COMPOSITION_RULES,
      additiveHint,
      'Photorealistic editorial styling photo, natural lighting, South African fashion context.',
      'No logos, no retailer watermarks, no text overlays, no price tags.',
      `Styling request: ${brief}`,
      ...tailLocks,
    ].filter(Boolean).join(' ');
  }

  if (input.hasReferencePhoto || input.hasCustomerPhoto) {
    return [
      "Create a polished fashion look visualization of this exact customer — not a model, not a lookalike.",
      identity,
      outfitMustWear,
      NEVER_AVATAR_OUTFIT_RULES,
      garmentHint,
      'Dress THIS customer in a complete styled outfit from the styling request (garments, intentional hairstyle, light makeup, accessories, shoes on the feet).',
      'Do not keep or reproduce plain grey tee / charcoal trousers from any virtual-likeness reference.',
      LOOK_COMPOSITION_RULES,
      additiveHint,
      'Photorealistic editorial styling photo, natural lighting, South African fashion context.',
      'No logos, no retailer watermarks, no text overlays, no price tags.',
      `Styling request: ${brief}`,
      ...tailLocks,
    ].filter(Boolean).join(' ');
  }

  return [
    'Create a photorealistic fashion look visualization for an adult customer in a complete styled outfit with a finished hairstyle.',
    outfitMustWear,
    NEVER_AVATAR_OUTFIT_RULES,
    garmentHint,
    LOOK_COMPOSITION_RULES,
    additiveHint,
    'South African fashion context, natural lighting, editorial quality.',
    'No logos, watermarks, or readable text.',
    `Styling request: ${brief}`,
    ...tailLocks,
  ].filter(Boolean).join(' ');
}

export async function generateLookImage(input: {
  config: AiConfig;
  prompt: string;
  referenceImages?: ProviderImagePart[];
  fetchImpl?: typeof fetch;
  /**
   * When true (default), failed image edits may fall back to text-only generation.
   * Set false for additive follow-ups so “add nude pumps” cannot become a shoe product shot.
   */
  allowTextFallback?: boolean;
  /** Override config lookImageQuality for high-likeness jobs (e.g. virtual likeness bake). */
  quality?: AiConfig['lookImageQuality'];
  /** Max reference photos to send (OpenAI GPT Image edits allow up to 16). Defaults to 3. */
  maxReferenceImages?: number;
  /** Override input_fidelity for face/identity-critical edits. Defaults to high when refs exist. */
  inputFidelity?: 'high' | 'low';
  /**
   * When true, refuse text-only generation entirely — customer looks must edit reference photos.
   * Prevents inventing a fashion model when refs are missing or edits fail.
   */
  requireIdentityRefs?: boolean;
}): Promise<LookImageResult> {
  const apiKey = input.config.apiKey;
  if (!input.config.lookImageAllowLive || input.config.provider !== 'openai' || !apiKey) {
    throw new ApiError('look_image_disabled', 'Look visualization is not enabled on this server.', 503);
  }
  if (spentWouldExceed(input.config)) {
    throw new ApiError('ai_budget_exhausted', 'The stylist image budget has been reached.', 429);
  }

  const fetchImpl = input.fetchImpl ?? fetch;
  const model = input.config.lookImageModel;
  // Customer looks always use high quality unless an explicit override asks for lower.
  const quality = input.quality
    ?? (input.requireIdentityRefs ? 'high' : input.config.lookImageQuality);
  const started = Date.now();
  const maxRefs = Math.max(1, Math.min(16, input.maxReferenceImages ?? 3));
  const refs = (input.referenceImages ?? []).slice(0, maxRefs);
  const inputFidelity = input.inputFidelity ?? 'high';
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), input.config.lookImageTimeoutMs);

  try {
    const parsePayload = async (response: Response): Promise<LookImageResult> => {
      if (response.status === 401 || response.status === 403) {
        throw Object.assign(new Error('provider_auth'), { code: 'provider_auth' });
      }
      if (response.status === 429) {
        throw Object.assign(new Error('provider_rate_limit'), { code: 'provider_rate_limit' });
      }
      if (!response.ok) {
        const detail = await response.text().catch(() => '');
        logEvent('look_image_provider_error', { status: response.status, detail: detail.slice(0, 240) }, 'warn');
        throw Object.assign(new Error('look_image_failed'), {
          code: 'look_image_failed',
          status: response.status,
          detail,
        });
      }
      const payload = await response.json() as {
        data?: { b64_json?: string }[];
        output_format?: string;
        usage?: { input_tokens?: number; output_tokens?: number; total_tokens?: number };
      };
      const b64 = payload.data?.[0]?.b64_json;
      if (!b64) throw new ApiError('look_image_failed', 'The stylist image response was empty.', 502);
      return {
        bytes: Buffer.from(b64, 'base64'),
        contentType: contentTypeFromFormat(payload.output_format),
        model,
        durationMs: Date.now() - started,
        usage: {
          inputTokens: payload.usage?.input_tokens ?? null,
          outputTokens: payload.usage?.output_tokens ?? null,
          totalTokens: payload.usage?.total_tokens ?? null,
        },
      };
    };

    const generateWithoutRefs = async (): Promise<LookImageResult> => {
      const response = await fetchImpl('https://api.openai.com/v1/images/generations', {
        method: 'POST',
        headers: {
          authorization: `Bearer ${apiKey}`,
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          model,
          prompt: input.prompt.slice(0, 3200),
          size: '1024x1536',
          quality,
          output_format: 'png',
        }),
        signal: controller.signal,
      });
      return parsePayload(response);
    };

    if (!refs.length) {
      if (input.requireIdentityRefs || input.allowTextFallback === false) {
        throw new ApiError(
          'look_identity_required',
          'A customer photograph is required to generate a look of you.',
          400,
        );
      }
      return await generateWithoutRefs();
    }

    // GPT Image edits require array syntax: image[]= for one or more references.
    const form = new FormData();
    form.set('model', model);
    form.set('prompt', input.prompt.slice(0, 3200));
    form.set('size', '1024x1536');
    form.set('quality', quality);
    form.set('output_format', 'png');
    form.set('input_fidelity', inputFidelity);
    for (const [index, image] of refs.entries()) {
      const bytes = Buffer.from(image.base64, 'base64');
      const blob = new Blob([Uint8Array.from(bytes)], { type: image.mimeType || 'image/png' });
      form.append('image[]', blob, `reference-${index}.${extensionFor(image.mimeType || 'image/png')}`);
    }
    try {
      const response = await fetchImpl('https://api.openai.com/v1/images/edits', {
        method: 'POST',
        headers: { authorization: `Bearer ${apiKey}` },
        body: form,
        signal: controller.signal,
      });
      return await parsePayload(response);
    } catch (error) {
      // If reference edits fail (bad form, retired model quirks), fall back to text-only generation
      // so first-look requests still return a picture. Skip that for additive edits of a prior look —
      // text-only often turns “add nude pumps” into a product shot of shoes.
      const detail = error instanceof Error && 'detail' in error
        ? String((error as { detail?: string }).detail ?? '')
        : '';
      const code = error instanceof Error && 'code' in error ? String((error as { code?: string }).code) : '';
      if (code === 'provider_auth' || code === 'provider_rate_limit') throw error;
      if (input.allowTextFallback === false) {
        logEvent('look_image_edit_no_fallback', { code, detail: detail.slice(0, 160) }, 'warn');
        throw error;
      }
      logEvent('look_image_edit_fallback', { code, detail: detail.slice(0, 160) }, 'warn');
      return await generateWithoutRefs();
    }
  } catch (error) {
    if (error instanceof ApiError) throw error;
    const code = error instanceof Error && 'code' in error ? String((error as { code?: string }).code) : 'look_image_failed';
    if (code === 'provider_auth') throw new ApiError('look_image_failed', 'Look visualization access was denied for this API key.', 503);
    if (code === 'provider_rate_limit') throw new ApiError('ai_provider_rate_limited', 'The stylist image service is busy. Try again shortly.', 429);
    throw new ApiError('look_image_failed', 'The stylist could not generate that look image.', 502);
  } finally {
    clearTimeout(timer);
  }
}

function spentWouldExceed(_config: AiConfig): boolean {
  // Budget checks are applied by the caller with DB spend; keep provider free of DB.
  return false;
}
