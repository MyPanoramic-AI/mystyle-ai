import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildLookVisualPrompt,
  composeLookReferences,
  ensureHairstyleInLookPrompt,
  isAdditiveLookEdit,
  isCompleteOutfitLookBrief,
  isHairOrMakeupEdit,
  isNonGarmentLookPiece,
  normalizeLookBrief,
  shouldAttachLookImage,
  wantsLookVisualization,
} from '../src/ai/lookImage.js';
import {
  assembleLookProviderPrompt,
  numberedGarmentBlock,
} from '../src/ai/voiceVisual.js';

test('wantsLookVisualization detects hair and accessory requests', () => {
  assert.equal(wantsLookVisualization('Can you style my hair and add accessories?', false), true);
  assert.equal(wantsLookVisualization('Show me how this would look', false), true);
  assert.equal(wantsLookVisualization('See this look', false), true);
  assert.equal(wantsLookVisualization('see my look please', false), true);
  assert.equal(wantsLookVisualization('What colours suit me?', false), false);
  assert.equal(wantsLookVisualization('Just advice please', true), true);
  assert.equal(wantsLookVisualization('add red slippers please', false), false);
});

test('isAdditiveLookEdit detects shoe and accessory additions', () => {
  assert.equal(isAdditiveLookEdit('Add a nude pump shoe to the outfit'), true);
  assert.equal(isAdditiveLookEdit('add red slippers please'), true);
  assert.equal(isAdditiveLookEdit('Can you pair it with gold hoops?'), true);
  assert.equal(isAdditiveLookEdit('Finish with nude pumps'), true);
  assert.equal(isAdditiveLookEdit('Give me option 1 but with sneakers'), true);
  assert.equal(isAdditiveLookEdit('option 3 with white trainers'), true);
  assert.equal(isAdditiveLookEdit('add loose curls to the outfit'), true);
  assert.equal(isAdditiveLookEdit('soft glam makeup on this look'), true);
  assert.equal(isAdditiveLookEdit('Show me a romantic picnic look in a floral midi'), false);
  assert.equal(isAdditiveLookEdit('add three more outfit ideas'), false);
});

test('hair and makeup edits keep the same outfit in look briefs', () => {
  assert.equal(isHairOrMakeupEdit('add loose curls to the outfit'), true);
  assert.equal(wantsLookVisualization('add loose curls to the outfit', false), true);
  const brief = normalizeLookBrief({
    userText: 'add loose curls to the outfit',
    modelPrompt: 'soft loose curls',
    outfitContext: 'Coral knit; indigo jeans; white sneakers',
    additive: true,
  });
  assert.match(brief, /SAME styled outfit|SAME full-body person/i);
  assert.match(brief, /do not change any garments/i);
  assert.match(brief, /loose curls/i);
  assert.match(brief, /Coral knit/i);

  const prompt = buildLookVisualPrompt({
    userText: 'add loose curls to the outfit',
    modelPrompt: 'Keep coral knit and jeans; add soft loose curls only',
    hasReferencePhoto: true,
    hasPriorLook: true,
    hasCustomerPhoto: true,
    outfitContext: 'Coral knit; indigo jeans; white sneakers',
  });
  assert.match(prompt, /HAIR\/MAKEUP edit only|do not change any garments/i);
  assert.match(prompt, /Coral knit/i);
});

test('shouldAttachLookImage regenerates when finishing a prior look', () => {
  assert.equal(shouldAttachLookImage({
    userText: 'add red slippers please',
    modelIntent: false,
    hasPriorLook: true,
  }), true);
  assert.equal(shouldAttachLookImage({
    userText: 'add red slippers please',
    modelIntent: false,
    hasPriorLook: false,
  }), false);
  assert.equal(shouldAttachLookImage({
    userText: 'What colours suit me?',
    modelIntent: false,
    hasPriorLook: true,
  }), false);
});

test('normalizeLookBrief forces full-body framing for additive shoe edits', () => {
  const brief = normalizeLookBrief({
    userText: 'Add a nude pump shoe to the outfit',
    modelPrompt: 'nude pumps',
    outfitContext: 'Deep Plum Wine Draped Asymmetric Column Gown',
    additive: true,
  });
  assert.match(brief, /SAME full-body/i);
  assert.match(brief, /nude pumps/i);
  assert.match(brief, /Deep Plum Wine/i);
  assert.match(brief, /shoes clearly on their feet/i);
  assert.match(brief, /Hairstyle|waves|bun|blowout|hair/i);
  assert.doesNotMatch(brief, /^nude pumps$/i);
});

test('ensureHairstyleInLookPrompt always names a hairstyle', () => {
  const withHair = ensureHairstyleInLookPrompt('Coral knit, indigo jeans, white sneakers. Soft loose curls.');
  assert.match(withHair, /curls/i);
  assert.equal(withHair.includes('Hairstyle:'), false);

  const without = ensureHairstyleInLookPrompt('Coral knit, indigo jeans, white sneakers', 'casual bar night');
  assert.match(without, /Hairstyle:/i);
  assert.match(without, /waves|texture|bun|blowout/i);

  const preferred = ensureHairstyleInLookPrompt(
    'Coral knit, indigo jeans, white sneakers',
    'casual',
    ['Sleek low bun', 'Soft blowout'],
  );
  assert.match(preferred, /CRITICAL HAIRSTYLE OVERRIDE|Hairstyle:/i);
  assert.match(preferred, /Sleek low bun|Soft blowout/);
});

test('ensureHairstyleInLookPrompt overrides non-saved hairstyles with a saved one', () => {
  const locked = ensureHairstyleInLookPrompt(
    'Coral knit, indigo jeans. Soft glam side sweep.',
    'casual',
    ['Sleek low bun', 'Soft blowout'],
  );
  assert.match(locked, /CRITICAL HAIRSTYLE OVERRIDE/i);
  assert.match(locked, /Sleek low bun|Soft blowout/);
  assert.match(locked, /saved styles only/i);
});

test('ensureHairstyleInLookPrompt keeps a brief that already names a saved style', () => {
  const kept = ensureHairstyleInLookPrompt(
    'Coral knit with Sleek low bun',
    'casual',
    ['Sleek low bun', 'Soft blowout'],
  );
  assert.equal(kept.includes('CRITICAL HAIRSTYLE OVERRIDE'), false);
  assert.match(kept, /Sleek low bun/);
});

test('buildLookVisualPrompt locks to saved hairstyles and makeups only', () => {
  const prompt = buildLookVisualPrompt({
    userText: 'Show me this look',
    modelPrompt: 'Navy blazer, white tee, indigo jeans',
    hasReferencePhoto: true,
    hasCustomerPhoto: true,
    preferredHairstyles: ['Sleek low bun', 'Soft blowout', 'Neat natural texture', 'Soft polished waves'],
    preferredMakeups: ['Soft everyday natural', 'Classic red lip', 'Soft glam evening', 'Fresh dewy glow'],
  });
  assert.match(prompt, /HAIRSTYLE LOCK/i);
  assert.match(prompt, /Sleek low bun/);
  assert.match(prompt, /Soft blowout/);
  assert.match(prompt, /ONLY one of these saved customer hairstyles/i);
  assert.match(prompt, /MAKEUP LOCK/i);
  assert.match(prompt, /Classic red lip/);
  assert.match(prompt, /ONLY one of these saved customer makeup looks/i);
});

test('buildLookVisualPrompt keeps identity when a reference photo is present', () => {
  const withPhoto = buildLookVisualPrompt({
    userText: 'Add gold hoops and soft waves',
    modelPrompt: 'Soft waves, gold hoop earrings, polished finish',
    hasReferencePhoto: true,
    hasCustomerPhoto: true,
  });
  assert.match(withPhoto, /IDENTITY LOCK/i);
  assert.match(withPhoto, /unmistakable|identical real customer|ethnicity/i);
  assert.match(withPhoto, /Soft waves, gold hoop earrings/);
  assert.match(withPhoto, /full-body/i);
  assert.match(withPhoto, /FORBIDDEN: product photography/i);
  assert.match(withPhoto, /NEVER output the virtual-likeness base outfit/i);
  assert.match(withPhoto, /light-grey|grey tee|charcoal/i);

  const withoutPhoto = buildLookVisualPrompt({
    userText: 'Evening look with a sleek bun',
    modelPrompt: null,
    hasReferencePhoto: false,
  });
  assert.match(withoutPhoto, /photorealistic fashion look/i);
  assert.doesNotMatch(withoutPhoto, /IDENTITY LOCK/i);
  assert.match(withoutPhoto, /full-body/i);
  assert.match(withoutPhoto, /NEVER output the virtual-likeness base outfit/i);
});

test('buildLookVisualPrompt treats prior looks as additive edits with customer identity', () => {
  const prior = buildLookVisualPrompt({
    userText: 'Add nude pumps to this look',
    modelPrompt: 'Keep the deep plum gown and place nude pumps on her feet',
    hasReferencePhoto: true,
    hasPriorLook: true,
    hasCustomerPhoto: true,
    outfitContext: 'Deep plum draped asymmetric column gown',
  });
  assert.match(prior, /customer photograph/i);
  assert.match(prior, /IDENTITY LOCK/i);
  assert.match(prior, /requested addition or change/i);
  assert.match(prior, /NEVER output the virtual-likeness base outfit/i);
  assert.match(prior, /additive edit/i);
  assert.match(prior, /shoes on both feet|shoes clearly on their feet/i);
  assert.match(prior, /never the added accessory alone/i);
  assert.match(prior, /Deep plum draped/i);
});

test('isCompleteOutfitLookBrief detects card See-this-look prompts', () => {
  assert.equal(isCompleteOutfitLookBrief('NEW COMPLETE OUTFIT visualization. Outfit pieces: tops: navy blazer; bottoms: cream trousers.'), true);
  assert.equal(isCompleteOutfitLookBrief('Show me a full-body look visualization of me wearing Option 1: Soft Tailoring.'), true);
  assert.equal(isCompleteOutfitLookBrief('Add nude pumps to this look'), false);
  assert.equal(isCompleteOutfitLookBrief('add loose curls please'), false);
});

test('buildLookVisualPrompt replaces garments for a new complete outfit even with a prior look', () => {
  const prompt = buildLookVisualPrompt({
    userText: 'NEW COMPLETE OUTFIT visualization. Show me a full-body look visualization of me wearing Soft Tailoring. Outfit pieces: tops: navy blazer; bottoms: cream trousers; shoes: loafers. Must wear exactly these garments.',
    modelPrompt: 'Soft Tailoring with navy blazer, cream trousers, loafers',
    hasReferencePhoto: true,
    hasPriorLook: true,
    hasCustomerPhoto: true,
    outfitContext: 'Soft Tailoring; tops: navy blazer; bottoms: cream trousers; shoes: loafers',
  });
  assert.match(prompt, /NEW complete outfit|MUST-WEAR-EXACTLY|replace every garment/i);
  assert.match(prompt, /navy blazer/i);
  assert.match(prompt, /cream trousers/i);
  assert.doesNotMatch(prompt, /additive edit of an existing look/i);
  assert.doesNotMatch(prompt, /Edit the previous fashion look visualization/i);
  assert.match(prompt, /IDENTITY LOCK/i);
});

test('composeLookReferences always puts customer photos before prior looks', () => {
  const profile = [{ mimeType: 'image/jpeg', base64: 'profile-face-bytes' }];
  const prior = { mimeType: 'image/png', base64: 'prior-look-bytes' };
  const composed = composeLookReferences({
    profileImages: profile,
    priorLookImage: prior,
  });
  assert.equal(composed.hasCustomerPhoto, true);
  assert.equal(composed.hasPriorLook, true);
  assert.equal(composed.hasGarmentReferences, false);
  assert.equal(composed.references[0]?.base64, 'profile-face-bytes');
  assert.equal(composed.references[1]?.base64, 'prior-look-bytes');
});

test('composeLookReferences keeps room for garment product photos', () => {
  const profile = [
    { mimeType: 'image/jpeg', base64: 'profile-face-bytes' },
    { mimeType: 'image/jpeg', base64: 'profile-body-bytes' },
    { mimeType: 'image/jpeg', base64: 'profile-extra-bytes' },
  ];
  const garments = [
    { mimeType: 'image/jpeg', base64: 'jacket-product-bytes' },
    { mimeType: 'image/jpeg', base64: 'jean-product-bytes' },
  ];
  const composed = composeLookReferences({
    profileImages: profile,
    garmentImages: garments,
    max: 8,
    maxProfile: 2,
  });
  assert.equal(composed.hasCustomerPhoto, true);
  assert.equal(composed.hasGarmentReferences, true);
  assert.equal(composed.references[0]?.base64, 'profile-face-bytes');
  assert.equal(composed.references[1]?.base64, 'profile-body-bytes');
  assert.equal(composed.references[2]?.base64, 'jacket-product-bytes');
  assert.equal(composed.references[3]?.base64, 'jean-product-bytes');
  assert.equal(composed.references.length, 4);
});

test('isNonGarmentLookPiece filters hairstyle accessory rows', () => {
  assert.equal(isNonGarmentLookPiece('Hairstyle: Soft polished waves', 'accessories'), true);
  assert.equal(isNonGarmentLookPiece('High-fashion curation Hairstyle: Soft polished waves', 'accessories'), true);
  assert.equal(isNonGarmentLookPiece('Nkanyiso Denim Jacket - Black', 'outerwear'), false);
});

test('buildLookVisualPrompt requires garment photo fidelity when refs exist', () => {
  const prompt = buildLookVisualPrompt({
    userText: 'NEW COMPLETE OUTFIT. Outfit pieces: outerwear: Nkanyiso Denim Jacket - Black; bottoms: Super Skinny Denim - Black.',
    modelPrompt: null,
    hasReferencePhoto: true,
    hasCustomerPhoto: true,
    hasGarmentReferences: true,
    outfitContext: 'outerwear: Nkanyiso Denim Jacket - Black; bottoms: Super Skinny Denim - Black',
  });
  assert.match(prompt, /GARMENT PHOTO REFERENCES/i);
  assert.match(prompt, /exact photographed garments|MUST-WEAR/i);
  assert.match(prompt, /Nkanyiso Denim Jacket/i);
});

test('concept complete outfit without garment photos forces text must-wear replace', () => {
  const prompt = buildLookVisualPrompt({
    userText: 'NEW COMPLETE OUTFIT visualization. Outfit pieces: outerwear: Black faux-leather moto jacket; tops: Charcoal band tee; bottoms: Dark skinny jeans; shoes: Black ankle boots. Must wear exactly these garments.',
    modelPrompt: null,
    hasReferencePhoto: true,
    hasPriorLook: false,
    hasCustomerPhoto: true,
    hasGarmentReferences: false,
    outfitContext: 'TEXT-ONLY GARMENT LIST (mandatory — wear every item, invent nothing else): 1. outerwear Black faux-leather moto jacket 2. tops Charcoal band tee 3. bottoms Dark skinny jeans 4. shoes Black ankle boots',
  });
  assert.match(prompt, /CONCEPT OUTFIT|FACE AND BODY identity only/i);
  assert.match(prompt, /MUST-WEAR OUTFIT|MUST-WEAR-EXACTLY|TEXT-ONLY GARMENT LIST/i);
  assert.match(prompt, /Black faux-leather moto jacket/i);
  assert.match(prompt, /Dark skinny jeans/i);
  assert.match(prompt, /Black ankle boots/i);
  assert.match(prompt, /IDENTITY LOCK/i);
  assert.match(prompt, /exact customer|Changing the outfit must NOT change the face|Never swap in a different face/i);
  assert.doesNotMatch(prompt, /additive edit of an existing look/i);
  assert.doesNotMatch(prompt, /Edit the previous fashion look visualization/i);
  // Must-wear appears before hairstyle lock text when locks are present.
  const withLocks = buildLookVisualPrompt({
    userText: 'NEW COMPLETE OUTFIT. Outfit pieces: tops: band tee; bottoms: skinny jeans.',
    modelPrompt: null,
    hasReferencePhoto: true,
    hasCustomerPhoto: true,
    hasGarmentReferences: false,
    outfitContext: 'TEXT-ONLY GARMENT LIST: 1. tops band tee 2. bottoms skinny jeans',
    preferredHairstyles: ['Sleek low bun'],
  });
  const mustIdx = withLocks.indexOf('MUST-WEAR OUTFIT');
  const hairIdx = withLocks.indexOf('HAIRSTYLE LOCK');
  assert.ok(mustIdx >= 0 && hairIdx >= 0 && mustIdx < hairIdx);
});

test('assembleLookProviderPrompt keeps identity roles before garments under the char budget', () => {
  const block = numberedGarmentBlock([
    { name: 'Black faux-leather moto jacket', category: 'outerwear', colour: 'black', notes: null },
    { name: 'Charcoal band tee', category: 'tops', colour: 'charcoal', notes: null },
    { name: 'Dark skinny jeans', category: 'bottoms', colour: 'black', notes: null },
    { name: 'Black ankle boots', category: 'shoes', colour: 'black', notes: null },
  ]);
  assert.ok(block);
  const assembled = assembleLookProviderPrompt({
    garmentBlock: block,
    body: `${'x'.repeat(4000)} trailing body`,
    hairMakeupLocks: 'HAIRSTYLE LOCK: Soft waves',
    maxLen: 800,
    identityProfileCount: 2,
    garmentRefCount: 2,
  });
  assert.match(assembled, /^REFERENCE IMAGE ROLES/i);
  assert.match(assembled, /EXACT customer/i);
  assert.match(assembled, /Black faux-leather moto jacket/);
  assert.ok(assembled.length <= 800);
});
