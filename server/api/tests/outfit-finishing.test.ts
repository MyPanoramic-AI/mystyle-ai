import assert from 'node:assert/strict';
import test from 'node:test';
import {
  isFinishingFollowUp,
  isFinishingOnlyOutfit,
  mergeFinishingIntoPriorOutfit,
  resolvePriorComponents,
  synthesizeFinishingReply,
} from '../src/ai/outfitFinishing.js';
import type { StylistReply } from '../src/ai/schema.js';

function baseReply(partial: Partial<StylistReply>): StylistReply {
  return {
    responseText: 'ok',
    recommendationType: 'style_suggestion',
    specialist: 'style',
    availability: 'ready',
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
    ...partial,
  };
}

const priorOption3 = {
  title: 'Casual Cool with Colour',
  whyItWorks: 'Relaxed bar-night energy.',
  components: [
    { name: 'Coral knit', category: 'tops' as const, colour: 'coral', notes: null, owned: false },
    { name: 'Dark straight jean', category: 'bottoms' as const, colour: 'indigo', notes: null, owned: true },
    { name: 'Soft blazer', category: 'outerwear' as const, colour: 'stone', notes: null, owned: false },
  ],
};

test('isFinishingFollowUp detects sneaker and shoe asks', () => {
  assert.equal(isFinishingFollowUp('add sneakers to option 3'), true);
  assert.equal(isFinishingFollowUp('swap the shoes for white trainers'), true);
  assert.equal(isFinishingFollowUp('What should I wear to a wedding?'), false);
});

test('isFinishingOnlyOutfit is true for shoes-only replies', () => {
  assert.equal(isFinishingOnlyOutfit([
    { name: 'White sneaker', category: 'shoes', colour: 'white', notes: null, owned: false },
  ]), true);
  assert.equal(isFinishingOnlyOutfit(priorOption3.components), false);
});

test('resolvePriorComponents prefers the option the customer named', () => {
  const prior = {
    outfitComponents: priorOption3.components,
    outfitOptions: [
      { title: 'One', whyItWorks: null, components: [{ name: 'A', category: 'tops' as const, colour: null, notes: null, owned: false }] },
      { title: 'Two', whyItWorks: null, components: [{ name: 'B', category: 'tops' as const, colour: null, notes: null, owned: false }] },
      priorOption3,
    ],
  };
  const picked = resolvePriorComponents(prior, ['I like option 3', 'add sneakers']);
  assert.equal(picked[0]?.name, 'Coral knit');
});

test('mergeFinishingIntoPriorOutfit keeps the chosen look and adds sneakers', () => {
  const prior = {
    outfitTitle: 'Casual Cool with Colour',
    occasion: 'Bar night',
    outfitComponents: priorOption3.components,
    outfitOptions: [
      { title: 'One', whyItWorks: null, components: priorOption3.components },
      { title: 'Two', whyItWorks: null, components: priorOption3.components },
      priorOption3,
    ],
  };
  const shoesOnly = baseReply({
    responseText: 'Here are sneaker ideas.',
    outfitTitle: 'White sneakers',
    outfitComponents: [
      { name: 'Clean white sneaker', category: 'shoes', colour: 'white', notes: 'Casual finish', owned: false },
    ],
    outfitOptions: [
      {
        title: 'White sneaker',
        whyItWorks: 'Easy',
        components: [{ name: 'Clean white sneaker', category: 'shoes', colour: 'white', notes: null, owned: false }],
      },
      {
        title: 'Gum-sole trainer',
        whyItWorks: 'Softer',
        components: [{ name: 'Gum-sole trainer', category: 'shoes', colour: 'cream', notes: null, owned: false }],
      },
      {
        title: 'Retro court shoe',
        whyItWorks: 'Sporty',
        components: [{ name: 'Retro court shoe', category: 'shoes', colour: 'navy', notes: null, owned: false }],
      },
    ],
  });

  const merged = mergeFinishingIntoPriorOutfit(
    shoesOnly,
    prior,
    'add sneakers to option 3',
    ['go with option 3'],
  );

  assert.ok(merged.outfitComponents.some((piece) => piece.category === 'tops' && piece.name === 'Coral knit'));
  assert.ok(merged.outfitComponents.some((piece) => piece.category === 'bottoms'));
  assert.ok(merged.outfitComponents.some((piece) => piece.category === 'shoes'));
  assert.equal(merged.outfitOptions.length, 3);
  for (const option of merged.outfitOptions) {
    assert.ok(option.components.some((piece) => piece.category === 'tops'));
    assert.ok(option.components.some((piece) => piece.category === 'shoes'));
  }
});

test('mergeFinishingIntoPriorOutfit locks clothes for loose curls', () => {
  const prior = {
    outfitTitle: 'Casual Cool with Colour',
    occasion: 'Bar night',
    outfitComponents: priorOption3.components,
    outfitOptions: [priorOption3],
  };
  const changedClothes = baseReply({
    responseText: 'Here is a new look with curls.',
    outfitTitle: 'Different outfit',
    outfitComponents: [
      { name: 'Black slip dress', category: 'dresses', colour: 'black', notes: null, owned: false },
      { name: 'Strappy heel', category: 'shoes', colour: 'nude', notes: null, owned: false },
    ],
    outfitOptions: [],
  });
  const merged = mergeFinishingIntoPriorOutfit(changedClothes, prior, 'add loose curls to the outfit', []);
  assert.ok(merged.outfitComponents.some((piece) => piece.name === 'Coral knit'));
  assert.ok(!merged.outfitComponents.some((piece) => piece.name === 'Black slip dress'));
  assert.equal(merged.lookVisualIntent, true);
  assert.match(merged.lookVisualPrompt ?? '', /curls/i);
  assert.match(merged.lookVisualPrompt ?? '', /Coral knit/i);
});

test('synthesizeFinishingReply rebuilds option 1 with sneakers', () => {
  const prior = {
    outfitTitle: 'Casual Cool with Colour',
    occasion: 'Bar night',
    outfitComponents: priorOption3.components,
    outfitOptions: [priorOption3, priorOption3, priorOption3],
  };
  const recovered = synthesizeFinishingReply(prior, 'Give me option 1 but with sneakers', []);
  assert.ok(recovered);
  assert.equal(recovered?.recommendationType, 'style_suggestion');
  assert.ok(recovered!.outfitComponents.some((piece) => piece.name === 'Coral knit'));
  assert.ok(recovered!.outfitComponents.some((piece) => piece.category === 'shoes'));
  assert.equal(recovered?.outfitOptions.length, 3);
  assert.equal(recovered?.lookVisualIntent, true);
  assert.match(recovered?.lookVisualPrompt ?? '', /Coral knit/i);
  assert.match(recovered?.lookVisualPrompt ?? '', /sneaker|complete outfit/i);
});

test('mergeFinishingIntoPriorOutfit leaves complete outfits alone', () => {
  const full = baseReply({
    outfitComponents: [
      ...priorOption3.components,
      { name: 'White sneaker', category: 'shoes', colour: 'white', notes: null, owned: false },
    ],
    outfitOptions: [{
      title: 'Full look',
      whyItWorks: 'Done',
      components: [
        ...priorOption3.components,
        { name: 'White sneaker', category: 'shoes', colour: 'white', notes: null, owned: false },
      ],
    }],
  });
  const merged = mergeFinishingIntoPriorOutfit(full, {
    outfitTitle: 'Prior',
    occasion: null,
    outfitComponents: priorOption3.components,
    outfitOptions: [priorOption3],
  }, 'add sneakers');
  assert.equal(merged, full);
});
