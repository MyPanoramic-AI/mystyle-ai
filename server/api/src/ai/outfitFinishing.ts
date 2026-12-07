/**
 * When a customer asks to add/swap shoes or accessories on a chosen look,
 * the model sometimes returns finishing-only pieces. Merge those onto the
 * prior full outfit so the chat never resets to sneakers alone.
 */

import type { Sql } from '../db.js';
import type { GarmentCategory, OutfitComponent, OutfitOption, StylistReply } from './schema.js';

const CORE_CATEGORIES = new Set<GarmentCategory>(['tops', 'bottoms', 'dresses', 'outerwear']);
const FINISHING_CATEGORIES = new Set<GarmentCategory>(['shoes', 'bags', 'accessories']);

const FINISHING_ASK = /\b(sneakers?|trainers?|shoes?|loafers?|heels?|pumps?|sandals?|boots?|footwear|bags?|handbags?|totes?|clutches?|jewell?ery|earrings?|necklaces?|bracelets?|belts?|accessories|finishing|finish the look|swap (?:the )?(?:shoes?|sneakers?|trainers?)|with sneakers?|add (?:a |the |some )?(?:shoes?|sneakers?|trainers?|bags?|accessories)|curls?|curly|waves?|wavy|bun|braid|ponytail|updo|hairstyle|hairdo|makeup|make-up|lipstick|blush|mascara|eyeliner)\b/i;

export function isFinishingFollowUp(text: string): boolean {
  return FINISHING_ASK.test(text);
}

export function isHairMakeupFollowUp(text: string): boolean {
  return /\b(curls?|curly|waves?|wavy|bun|braid|ponytail|updo|hairstyle|hairdo|\bhair\b|makeup|make-up|lipstick|blush|mascara|eyeliner|eyeshadow|soft glam|natural makeup)\b/i.test(text);
}

function sneakerVariants(): OutfitComponent[] {
  return [
    { name: 'Clean white sneaker', category: 'shoes', colour: 'white', notes: 'Relaxed finish for the same outfit.', owned: false },
    { name: 'Gum-sole trainer', category: 'shoes', colour: 'cream', notes: 'Softer casual take on the same look.', owned: false },
    { name: 'Retro court sneaker', category: 'shoes', colour: 'navy', notes: 'Sporty colour link for the same outfit.', owned: false },
  ];
}

function finishingVariantsFor(userText: string): OutfitComponent[] {
  if (/\b(sneakers?|trainers?)\b/i.test(userText)) return sneakerVariants();
  if (/\b(bag|tote|clutch|handbag)\b/i.test(userText)) {
    return [
      { name: 'Slim crossbody bag', category: 'bags', colour: 'ivory', notes: 'Hands-free finish.', owned: false },
      { name: 'Mini structured tote', category: 'bags', colour: 'stone', notes: 'Neat daytime finish.', owned: false },
      { name: 'Soft clutch', category: 'bags', colour: 'black', notes: 'Evening-ready finish.', owned: false },
    ];
  }
  return [
    { name: 'Clean white sneaker', category: 'shoes', colour: 'white', notes: 'Casual finish for the same outfit.', owned: false },
    { name: 'Leather loafer', category: 'shoes', colour: 'navy', notes: 'Polished flat finish.', owned: false },
    { name: 'Low block heel', category: 'shoes', colour: 'neutral', notes: 'Light lift without a stiletto.', owned: false },
  ];
}

/**
 * When the model reply is unusable but the customer clearly asked to finish a
 * prior look, rebuild three full options from that look + finishing variants.
 */
export function synthesizeFinishingReply(
  prior: Pick<StylistReply, 'outfitTitle' | 'outfitComponents' | 'outfitOptions' | 'occasion'>,
  userText: string,
  recentUserTexts: string[] = [],
  source: 'mock' | 'live' = 'live',
): StylistReply | null {
  if (!isFinishingFollowUp(userText)) return null;
  const base = resolvePriorComponents(prior, [userText, ...recentUserTexts]);
  if (coreGarmentCount(base) === 0) return null;

  // Hair/makeup: keep the exact prior outfit and only change the look brief.
  if (isHairMakeupFollowUp(userText)) {
    const outfitList = base
      .map((piece) => [piece.colour, piece.name].filter(Boolean).join(' ').trim())
      .filter(Boolean)
      .join('; ');
    const title = prior.outfitTitle ?? 'Your look';
    const lookVisualPrompt = [
      `Same complete outfit as before: ${outfitList}.`,
      `Hair/makeup only: ${userText.trim()}.`,
      'Do not change any garments, shoes, bag, or jewellery.',
      'Keep face and body identity from profile photos; never virtual-likeness base clothes.',
    ].join(' ').slice(0, 700);
    const option: OutfitOption = {
      title: `${title} + hair/makeup`.slice(0, 80),
      whyItWorks: 'Same outfit with the hair or makeup finish you asked for.',
      components: base,
    };
    return {
      responseText: `Keeping your outfit exactly as planned and updating hair/makeup only: ${userText.trim()}.`,
      recommendationType: 'style_suggestion',
      specialist: 'style',
      availability: 'ready',
      source,
      outfitTitle: option.title,
      outfitComponents: base,
      outfitOptions: [option, { ...option, title: `${title} (same clothes)`.slice(0, 80) }, { ...option, title: `${title} (unchanged garments)`.slice(0, 80) }],
      suggestedColours: [],
      accessories: [],
      budgetGuidance: null,
      occasion: prior.occasion ?? 'Hair & makeup finish',
      followUpQuestions: ['Try a softer makeup finish.', 'Show me this with a sleek bun instead.'],
      shoppingSearchIntent: null,
      tryOnIntent: false,
      savedLookIntent: false,
      lookVisualIntent: true,
      lookVisualPrompt,
      generatedMediaId: null,
    };
  }

  const variants = finishingVariantsFor(userText);
  const withoutShoesOrTouched = withoutCategories(
    base,
    new Set(variants.map((piece) => piece.category)),
  );
  const outfitOptions: OutfitOption[] = variants.map((finish, index) => ({
    title: `${prior.outfitTitle ?? 'Your look'} + ${finish.name}`.slice(0, 80),
    whyItWorks: 'Keeps your chosen outfit and updates the finishing pieces you asked for.',
    components: [...withoutShoesOrTouched, finish].slice(0, 8),
  }));
  const primary = outfitOptions[0]!;
  const label = /\b(sneakers?|trainers?)\b/i.test(userText) ? 'sneakers' : 'finishing pieces';
  const outfitList = primary.components
    .map((piece) => [piece.colour, piece.name].filter(Boolean).join(' ').trim())
    .filter(Boolean)
    .join('; ');
  const lookVisualPrompt = [
    'Full-body look of the customer wearing this complete styled outfit:',
    outfitList,
    'Hairstyle: soft polished waves that suit the look, with light complementary makeup.',
    'Keep their face and body from profile photos for identity only.',
    'NEVER keep virtual-likeness base clothes (light-grey tee, charcoal trousers).',
    'Replace any virtual-likeness base-layer garments with these pieces.',
    'Shoes must be on both feet — never a shoe-only product shot.',
  ].join(' ').slice(0, 700);
  return {
    responseText: `Keeping your chosen look and adding ${label}. Option 1, 2, and 3 keep the same garments — only the finish changes.`,
    recommendationType: 'style_suggestion',
    specialist: 'style',
    availability: 'ready',
    source,
    outfitTitle: primary.title,
    outfitComponents: primary.components,
    outfitOptions,
    suggestedColours: [],
    accessories: [],
    budgetGuidance: null,
    occasion: prior.occasion ?? 'Finishing your look',
    followUpQuestions: ['Show me jewellery ideas too.', 'Show me a different sneaker colour.'],
    shoppingSearchIntent: `${label} ${variants.map((piece) => piece.name).join(' ')}`.slice(0, 160),
    tryOnIntent: false,
    savedLookIntent: false,
    lookVisualIntent: true,
    lookVisualPrompt,
    generatedMediaId: null,
  };
}

export function coreGarmentCount(components: OutfitComponent[]): number {
  return components.filter((piece) => CORE_CATEGORIES.has(piece.category)).length;
}

/** True when the reply only has shoes/bags/accessories (or empty core slots). */
export function isFinishingOnlyOutfit(components: OutfitComponent[]): boolean {
  if (!components.length) return false;
  return coreGarmentCount(components) === 0
    && components.every((piece) => FINISHING_CATEGORIES.has(piece.category));
}

function optionIndexFromText(text: string): number | null {
  const match = text.match(/\b(?:option|opt\.?)\s*(?:#\s*)?([123]|one|two|three)\b/i);
  if (!match?.[1]) return null;
  const raw = match[1].toLowerCase();
  if (raw === '1' || raw === 'one') return 0;
  if (raw === '2' || raw === 'two') return 1;
  if (raw === '3' || raw === 'three') return 2;
  return null;
}

export function resolvePriorComponents(
  prior: Pick<StylistReply, 'outfitComponents' | 'outfitOptions'>,
  recentUserTexts: string[],
): OutfitComponent[] {
  const combined = recentUserTexts.join(' \n ');
  const index = optionIndexFromText(combined);
  if (index != null && prior.outfitOptions[index]?.components?.length) {
    return prior.outfitOptions[index]!.components;
  }
  if (prior.outfitComponents.length) return prior.outfitComponents;
  return prior.outfitOptions[0]?.components ?? [];
}

function withoutCategories(components: OutfitComponent[], categories: Set<GarmentCategory>): OutfitComponent[] {
  return components.filter((piece) => !categories.has(piece.category));
}

function finishingPiecesFrom(components: OutfitComponent[]): OutfitComponent[] {
  return components.filter((piece) => FINISHING_CATEGORIES.has(piece.category));
}

function mergeBaseWithFinishing(base: OutfitComponent[], finishing: OutfitComponent[]): OutfitComponent[] {
  const categoriesTouched = new Set(finishing.map((piece) => piece.category));
  const kept = withoutCategories(base, categoriesTouched);
  return [...kept, ...finishing].slice(0, 8);
}

/**
 * If the latest reply dropped the chosen outfit and only returned finishing
 * pieces, rebuild full looks from the prior outfit + those finishing pieces.
 */
export function mergeFinishingIntoPriorOutfit(
  reply: StylistReply,
  prior: Pick<StylistReply, 'outfitTitle' | 'outfitComponents' | 'outfitOptions' | 'occasion'> | null,
  userText: string,
  recentUserTexts: string[] = [],
): StylistReply {
  if (!prior || reply.recommendationType !== 'style_suggestion') return reply;
  if (!isFinishingFollowUp(userText)) return reply;

  const priorBase = resolvePriorComponents(prior, [userText, ...recentUserTexts]);
  if (coreGarmentCount(priorBase) === 0) return reply;

  // Hair/makeup must never replace the chosen clothes — lock garments from prior look.
  if (isHairMakeupFollowUp(userText)) {
    const outfitList = priorBase
      .map((piece) => [piece.colour, piece.name].filter(Boolean).join(' ').trim())
      .filter(Boolean)
      .join('; ');
    const lookVisualPrompt = [
      `Same complete outfit: ${outfitList}.`,
      `Hair/makeup only: ${userText.trim()}.`,
      'Do not change any garments.',
      'Keep face and body from profile photos; never virtual-likeness base clothes.',
    ].join(' ').slice(0, 700);
    const option: OutfitOption = {
      title: (prior.outfitTitle ?? reply.outfitTitle ?? 'Your look').slice(0, 80),
      whyItWorks: 'Same outfit with the hair or makeup finish you asked for.',
      components: priorBase,
    };
    return {
      ...reply,
      occasion: reply.occasion ?? prior.occasion ?? 'Hair & makeup finish',
      outfitTitle: option.title,
      outfitComponents: priorBase,
      outfitOptions: reply.outfitOptions.length
        ? reply.outfitOptions.map((entry) => ({ ...entry, components: priorBase }))
        : [option, option, option],
      lookVisualIntent: true,
      lookVisualPrompt: reply.lookVisualPrompt && /same|keep|outfit/i.test(reply.lookVisualPrompt)
        ? reply.lookVisualPrompt
        : lookVisualPrompt,
    };
  }

  const replyComponents = reply.outfitComponents.length
    ? reply.outfitComponents
    : (reply.outfitOptions[0]?.components ?? []);
  const optionsAreFinishingOnly = reply.outfitOptions.length > 0
    && reply.outfitOptions.every((option) => isFinishingOnlyOutfit(option.components));
  const topIsFinishingOnly = isFinishingOnlyOutfit(replyComponents);

  if (!topIsFinishingOnly && !optionsAreFinishingOnly) return reply;

  const finishingPool = optionsAreFinishingOnly
    ? reply.outfitOptions.map((option) => finishingPiecesFrom(option.components))
    : [finishingPiecesFrom(replyComponents)];

  const mergedOptions: OutfitOption[] = finishingPool.slice(0, 3).map((finishing, index) => {
    const pieces = finishing.length
      ? finishing
      : finishingPiecesFrom(reply.outfitOptions[index]?.components ?? replyComponents);
    const components = mergeBaseWithFinishing(priorBase, pieces.length ? pieces : finishingPiecesFrom(replyComponents));
    const priorTitle = prior.outfitOptions[
      optionIndexFromText([userText, ...recentUserTexts].join(' ')) ?? 0
    ]?.title ?? prior.outfitTitle ?? 'Your look';
    return {
      title: reply.outfitOptions[index]?.title?.trim()
        || `${priorTitle} + ${pieces[0]?.name ?? 'finish'}`.slice(0, 80),
      whyItWorks: reply.outfitOptions[index]?.whyItWorks
        || 'Keeps your chosen outfit and updates the finishing pieces you asked for.',
      components,
    };
  });

  // Always expose three full looks when we had a prior outfit to build on.
  while (mergedOptions.length < 3 && finishingPool[0]?.length) {
    const fallback = mergeBaseWithFinishing(priorBase, finishingPool[0]!);
    mergedOptions.push({
      title: `${prior.outfitTitle ?? 'Your look'} finish ${mergedOptions.length + 1}`,
      whyItWorks: 'Same outfit with an alternate finishing choice.',
      components: fallback,
    });
  }

  if (!mergedOptions.length) {
    const fallbackFinishing = finishingPiecesFrom(replyComponents);
    if (!fallbackFinishing.length) return reply;
    mergedOptions.push({
      title: prior.outfitTitle ?? 'Completed look',
      whyItWorks: 'Your chosen outfit with the finishing pieces you asked for.',
      components: mergeBaseWithFinishing(priorBase, fallbackFinishing),
    });
  }

  const primary = mergedOptions[0]!;
  return {
    ...reply,
    occasion: reply.occasion ?? prior.occasion ?? 'Finishing your look',
    outfitTitle: primary.title,
    outfitComponents: primary.components,
    outfitOptions: mergedOptions.slice(0, 3),
  };
}

export function loadLatestOutfitRecommendation(
  db: Sql,
  conversationId: string,
): Pick<StylistReply, 'outfitTitle' | 'outfitComponents' | 'outfitOptions' | 'occasion'> | null {
  try {
    const rows = db.prepare(
      `SELECT recommendation_json AS recommendationJson FROM ai_messages
       WHERE conversation_id = ? AND role = 'assistant' AND recommendation_json IS NOT NULL
       ORDER BY created_at DESC LIMIT 12`,
    ).all(conversationId) as { recommendationJson: string }[];

    for (const row of rows) {
      let parsed: Record<string, unknown>;
      try {
        parsed = JSON.parse(row.recommendationJson) as Record<string, unknown>;
      } catch {
        continue;
      }
      const optionsRaw = Array.isArray(parsed.outfitOptions) ? parsed.outfitOptions : [];
      const outfitOptions: OutfitOption[] = [];
      for (const option of optionsRaw.slice(0, 3)) {
        if (!option || typeof option !== 'object') continue;
        const record = option as Record<string, unknown>;
        const title = typeof record.title === 'string' ? record.title.trim() : '';
        const components = parseLooseComponents(record.components);
        if (!title && !components.length) continue;
        outfitOptions.push({
          title: title || 'Look',
          whyItWorks: typeof record.whyItWorks === 'string' ? record.whyItWorks : null,
          components,
        });
      }
      const outfitComponents = parseLooseComponents(parsed.outfitComponents);
      if (!outfitComponents.length && !outfitOptions.some((option) => option.components.length)) continue;
      return {
        outfitTitle: typeof parsed.outfitTitle === 'string' ? parsed.outfitTitle : null,
        outfitComponents,
        outfitOptions,
        occasion: typeof parsed.occasion === 'string' ? parsed.occasion : null,
      };
    }
    return null;
  } catch {
    return null;
  }
}

function parseLooseComponents(value: unknown): OutfitComponent[] {
  if (!Array.isArray(value)) return [];
  const components: OutfitComponent[] = [];
  for (const item of value.slice(0, 8)) {
    if (!item || typeof item !== 'object') continue;
    const piece = item as Record<string, unknown>;
    const name = typeof piece.name === 'string' ? piece.name.trim() : '';
    const category = piece.category;
    if (!name || typeof category !== 'string') continue;
    if (![...CORE_CATEGORIES, ...FINISHING_CATEGORIES].includes(category as GarmentCategory)) continue;
    components.push({
      name: name.slice(0, 80),
      category: category as GarmentCategory,
      colour: typeof piece.colour === 'string' ? piece.colour.slice(0, 40) : null,
      notes: typeof piece.notes === 'string' ? piece.notes.slice(0, 160) : null,
      owned: piece.owned === true,
    });
  }
  return components;
}
