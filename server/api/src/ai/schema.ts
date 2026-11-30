export type RecommendationType = 'style_suggestion' | 'clarification' | 'shopping_unavailable' | 'try_on_unavailable';
export type SpecialistId = 'style' | 'shopping' | 'try_on' | 'beauty' | 'wardrobe';
export type GarmentCategory = 'tops' | 'bottoms' | 'dresses' | 'outerwear' | 'shoes' | 'bags' | 'accessories';

export interface OutfitComponent {
  name: string;
  category: GarmentCategory;
  colour: string | null;
  notes: string | null;
  /** True when this piece is already in the customer's wardrobe (not a shop suggestion). */
  owned: boolean;
}

export interface OutfitOption {
  title: string;
  components: OutfitComponent[];
  whyItWorks: string | null;
}

export interface StylistReply {
  responseText: string;
  recommendationType: RecommendationType;
  specialist: SpecialistId;
  availability: 'ready' | 'not_connected';
  source: 'mock' | 'live';
  outfitTitle: string | null;
  outfitComponents: OutfitComponent[];
  /** Exactly three complete outfit options when recommending clothes. */
  outfitOptions: OutfitOption[];
  suggestedColours: string[];
  accessories: string[];
  budgetGuidance: string | null;
  occasion: string | null;
  followUpQuestions: string[];
  shoppingSearchIntent: string | null;
  tryOnIntent: boolean;
  savedLookIntent: boolean;
  /** Model asks for a look visualization image. */
  lookVisualIntent: boolean;
  /** Short image brief from the model (optional). */
  lookVisualPrompt: string | null;
  /** Server-filled after OpenAI Images succeeds. */
  generatedMediaId: string | null;
}

const TYPES = new Set<RecommendationType>(['style_suggestion', 'clarification', 'shopping_unavailable', 'try_on_unavailable']);
const SPECIALISTS = new Set<SpecialistId>(['style', 'shopping', 'try_on', 'beauty', 'wardrobe']);
const CATEGORIES = new Set<GarmentCategory>(['tops', 'bottoms', 'dresses', 'outerwear', 'shoes', 'bags', 'accessories']);

function text(value: unknown, max: number): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  return trimmed.slice(0, max);
}

function textList(value: unknown, maxItems: number, maxLen: number): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === 'string').map((item) => item.trim()).filter(Boolean).slice(0, maxItems).map((item) => item.slice(0, maxLen));
}

function parseComponents(value: unknown, maxItems = 6): OutfitComponent[] {
  if (!Array.isArray(value)) return [];
  const outfitComponents: OutfitComponent[] = [];
  for (const item of value.slice(0, maxItems)) {
    if (!item || typeof item !== 'object') continue;
    const piece = item as Record<string, unknown>;
    const name = text(piece.name, 80);
    const category = piece.category;
    if (!name || typeof category !== 'string' || !CATEGORIES.has(category as GarmentCategory)) continue;
    const notes = text(piece.notes, 160);
    const owned = piece.owned === true
      || /\bfrom (your )?wardrobe\b|\balready own(?:ed)?\b|\bin (?:your )?wardrobe\b/i.test(`${name} ${notes ?? ''}`);
    outfitComponents.push({
      name,
      category: category as GarmentCategory,
      colour: text(piece.colour, 40),
      notes,
      owned,
    });
  }
  return outfitComponents;
}

function parseOutfitOptions(value: unknown): OutfitOption[] {
  if (!Array.isArray(value)) return [];
  const options: OutfitOption[] = [];
  for (const item of value.slice(0, 3)) {
    if (!item || typeof item !== 'object') continue;
    const option = item as Record<string, unknown>;
    const title = text(option.title, 80);
    const components = parseComponents(option.components, 6);
    if (!title || !components.length) continue;
    options.push({
      title,
      components,
      whyItWorks: text(option.whyItWorks, 220),
    });
  }
  return options;
}

/**
 * Hard reject invented product listings: price* fields or raw product URLs.
 * Do NOT match prose like "no price", "Priceless", "retailer", "shop", or "curly".
 */
export function outfitFieldsLookLikeShopListing(componentsBlob: string): boolean {
  return /"price[a-z_]*"\s*:|https?:\/\/|\bwww\./i.test(componentsBlob);
}

/** Strip currency/stock chatter from notes so soft mentions do not kill a valid outfit. */
function scrubListingLanguage<T>(value: T): T {
  if (Array.isArray(value)) return value.map((item) => scrubListingLanguage(item)) as T;
  if (!value || typeof value !== 'object') return value;
  const out: Record<string, unknown> = {};
  for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
    if (/^price/i.test(key)) continue;
    if (typeof entry === 'string') {
      const next = entry
        .replace(/\b(?:in|out of) stock\b/gi, '')
        .replace(/\bsku\b[:\s#-]*[a-z0-9-]+/gi, '')
        .replace(/\bR\s?\d{2,}\b/gi, '')
        .replace(/\£\s?\d+(?:[.,]\d+)?/gi, '')
        .replace(/\$\s?\d+(?:[.,]\d+)?/gi, '')
        .replace(/\s{2,}/g, ' ')
        .trim();
      out[key] = next || null;
      continue;
    }
    out[key] = scrubListingLanguage(entry);
  }
  return out as T;
}

export function validateStylistReplyReason(value: unknown): string | null {
  if (!value || typeof value !== 'object') return 'not_object';
  const raw = value as Record<string, unknown>;
  const responseText = text(raw.responseText, 5000);
  if (!responseText) return 'missing_response_text';
  if (typeof raw.recommendationType !== 'string' || !TYPES.has(raw.recommendationType as RecommendationType)) {
    return 'bad_recommendation_type';
  }
  if (typeof raw.specialist !== 'string' || !SPECIALISTS.has(raw.specialist as SpecialistId)) {
    return 'bad_specialist';
  }
  const componentsBlob = JSON.stringify({
    outfitComponents: raw.outfitComponents ?? '',
    outfitOptions: raw.outfitOptions ?? '',
  });
  if (outfitFieldsLookLikeShopListing(componentsBlob)) return 'shop_listing_fields';
  return null;
}

export function validateStylistReply(value: unknown, source: 'mock' | 'live'): StylistReply | null {
  if (validateStylistReplyReason(value)) return null;
  const raw = value as Record<string, unknown>;
  const scrubbed = scrubListingLanguage({
    outfitComponents: raw.outfitComponents ?? [],
    outfitOptions: raw.outfitOptions ?? [],
  }) as { outfitComponents: unknown; outfitOptions: unknown };

  const responseText = text(raw.responseText, 5000)!;
  const outfitOptions = parseOutfitOptions(scrubbed.outfitOptions);
  let outfitComponents = parseComponents(scrubbed.outfitComponents);
  let outfitTitle = text(raw.outfitTitle, 80);
  // Prefer structured options; keep primary fields aligned with option 1 for older clients.
  if (outfitOptions.length) {
    if (!outfitTitle) outfitTitle = outfitOptions[0].title;
    if (!outfitComponents.length) outfitComponents = outfitOptions[0].components;
  }
  return {
    responseText,
    recommendationType: raw.recommendationType as RecommendationType,
    specialist: raw.specialist as SpecialistId,
    availability: raw.availability === 'not_connected' ? 'not_connected' : 'ready',
    source,
    outfitTitle,
    outfitComponents,
    outfitOptions,
    suggestedColours: textList(raw.suggestedColours, 6, 40),
    accessories: textList(raw.accessories, 4, 60),
    budgetGuidance: text(raw.budgetGuidance, 200),
    occasion: text(raw.occasion, 60),
    followUpQuestions: textList(raw.followUpQuestions, 2, 160),
    shoppingSearchIntent: text(raw.shoppingSearchIntent, 160),
    tryOnIntent: raw.tryOnIntent === true,
    savedLookIntent: raw.savedLookIntent === true,
    lookVisualIntent: raw.lookVisualIntent === true,
    lookVisualPrompt: text(raw.lookVisualPrompt, 700),
    generatedMediaId: null,
  };
}
