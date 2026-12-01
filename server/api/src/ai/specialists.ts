import type { StylistReply } from './schema.js';

function unavailable(specialist: StylistReply['specialist'], recommendationType: StylistReply['recommendationType'], responseText: string, extra: Partial<StylistReply> = {}): StylistReply {
  return {
    responseText,
    recommendationType,
    specialist,
    availability: 'not_connected',
    source: 'mock',
    outfitTitle: null,
    outfitComponents: [],
    outfitOptions: [],
    suggestedColours: [],
    accessories: [],
    budgetGuidance: null,
    occasion: null,
    followUpQuestions: [],
    shoppingSearchIntent: null,
    tryOnIntent: false,
    savedLookIntent: false,
    lookVisualIntent: false,
    lookVisualPrompt: null,
    generatedMediaId: null,
    ...extra,
  };
}

export function shoppingUnavailable(request: string): StylistReply {
  return unavailable(
    'shopping',
    'shopping_unavailable',
    'I can search connected South African storefronts for verified listings. I will not invent a price, promotion, or product link — open Shop now once matches are attached, or browse when a retailer responds.',
    {
      shoppingSearchIntent: request.slice(0, 160),
      availability: 'ready',
    },
  );
}

export function tryOnUnavailable(): StylistReply {
  return unavailable('try_on', 'try_on_unavailable', 'Virtual try-on (FASHN) is not connected, so I cannot generate a try-on photograph. Upload a photo in this chat and I can still describe how the look reads and how to style it.', {
    tryOnIntent: true,
  });
}

export function beautyUnavailable(): StylistReply {
  return unavailable('beauty', 'clarification', 'Beauty guidance for hair, makeup, and nails is not connected yet. I can still help with clothing colours and outfit concepts.');
}

export function routeSpecialist(text: string): 'style' | 'shopping' | 'try_on' | 'beauty' | 'wardrobe' {
  const value = text.toLowerCase();
  if (/\b(try-on|try on|virtual try)\b/.test(value)) return 'try_on';
  // Hair/makeup applied to an existing outfit/look stays on the style path (look image edit).
  const hairMakeupOnLook = /\b(curls?|waves?|bun|braid|ponytail|updo|hairstyle|makeup|lipstick|blush|mascara)\b/.test(value)
    && /\b(add|with|to (?:the|this|my)|on (?:the|this|my)|look|outfit|option)\b/.test(value);
  if (hairMakeupOnLook) return 'style';
  // Look visualizations (hair/accessories on a photo) stay on the style path — but do not
  // short-circuit shopping intents that also say “show me”.
  const lookVisual = /\b(generate|visuali[sz]e|create an? image|style my hair|change my hair|restyle|add accessories|with accessories|make me look|show (me )?how (it|this) (would|could) look)\b/.test(value)
    || (/\bshow me\b/.test(value) && !/\b(in stock|product link|buy|purchase|add to cart)\b/.test(value));
  if (!lookVisual && /\b(makeup|hairstyle|nail polish|nails|beauty studio)\b/.test(value)) return 'beauty';
  // Transactional shopping only. Mentions like "SA retailers" on an outfit/budget ask
  // stay on the style path so the stylist can curate looks (and attach shop matches later).
  if (/\b(buy|purchase|in stock|product link|add to cart|shop this|checkout)\b/.test(value)) return 'shopping';
  const outfitAsk = /\b(outfit|outfits|wear|look|looks|curate|style me|what should i wear|dress me|ensemble|workwear|capsule)\b/.test(value);
  if (!outfitAsk && /\bretailers?\b/.test(value) && /\b(find|search|show|browse|link|price|stock|where (?:can|to) buy)\b/.test(value)) {
    return 'shopping';
  }
  if (/\b(my wardrobe|saved wardrobe|clothes i (own|have)|already own|from my (wardrobe|capsule)|my capsule|what i own)\b/.test(value)) return 'wardrobe';
  return 'style';
}
