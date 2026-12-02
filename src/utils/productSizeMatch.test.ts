import assert from 'node:assert/strict';
import test from 'node:test';
import { catalogueFilterSizesFromProfile, pickPreferredProductSize } from './productSizeMatch.ts';
import type { Product } from '../types/shop';
import type { UserProfile } from '../types';

function product(partial: Partial<Product> & Pick<Product, 'category' | 'sizes'>): Product {
  return {
    id: 'p1',
    name: 'Test piece',
    colour: 'Black',
    styleCategory: 'Minimal',
    imageUrl: '',
    retailer: 'Woolworths',
    demoPriceZar: 499,
    occasionTags: [],
    shortDescription: '',
    longDescription: '',
    stylingSuggestions: [],
    dataQualityState: 'Catalogue Listing',
    lastChecked: 'now',
    offers: [],
    ...partial,
  };
}

function profile(sizes: UserProfile['sizes']): UserProfile {
  return {
    personal: {
      displayName: 'Test',
      city: '',
      ageRange: '',
      bodyShape: null,
      bodyShapeLabel: null,
      bodyShapeNote: null,
      bodyShapeSource: null,
    },
    styles: [],
    colours: {
      favoriteColors: [],
      avoidColors: [],
      fitPreference: 'no-preference',
      experimentation: 'no-preference',
      dressPreference: 'no-preference',
    },
    sizes,
    shopping: {
      itemBudget: 'flexible',
      priorities: [],
      favoriteRetailers: [],
    },
    shoePreferences: {
      heelComfort: 'no-preference',
      heelOccasion: 'no-preference',
      preferredStyles: [],
    },
    stylistPersona: {
      name: 'Aria',
      gender: 'no-preference',
      ageVibe: 'no-preference',
      voice: 'no-preference',
      answerLength: 'balanced',
      audioVoice: 'alloy',
    },
    isOnboardingCompleted: true,
  } as UserProfile;
}

test('pickPreferredProductSize maps tops letter from profile label', () => {
  const chosen = pickPreferredProductSize(
    product({ category: 'Tops & Blouses', sizes: ['XS', 'S', 'M', 'L', 'XL'] }),
    profile({
      topsSize: 'M (SA 34)',
      bottomsSize: 'Not sure',
      dressSize: 'Not sure',
      shoeSize: 'Not sure',
    }),
  );
  assert.equal(chosen, 'M');
});

test('pickPreferredProductSize maps dress SA code to letter sizes', () => {
  const chosen = pickPreferredProductSize(
    product({ category: 'Dresses', sizes: ['XS', 'S', 'M', 'L', 'XL'] }),
    profile({
      topsSize: 'Not sure',
      bottomsSize: 'Not sure',
      dressSize: 'SA 34 / UK 10',
      shoeSize: 'Not sure',
    }),
  );
  assert.equal(chosen, 'M');
});

test('pickPreferredProductSize maps bottoms waist number', () => {
  const chosen = pickPreferredProductSize(
    product({ category: 'Jeans & Trousers', sizes: ['30', '32', '34', '36'] }),
    profile({
      topsSize: 'Not sure',
      bottomsSize: '32 (SA 34)',
      dressSize: 'Not sure',
      shoeSize: 'Not sure',
    }),
  );
  assert.equal(chosen, '32');
});

test('pickPreferredProductSize maps SA/UK shoe to EU listing', () => {
  const chosen = pickPreferredProductSize(
    product({ category: 'Shoes', sizes: ['36', '37', '38', '39', '40'] }),
    profile({
      topsSize: 'Not sure',
      bottomsSize: 'Not sure',
      dressSize: 'Not sure',
      shoeSize: 'SA/UK 6',
    }),
  );
  assert.equal(chosen, '39');
});

test('pickPreferredProductSize returns null without a usable profile size', () => {
  const chosen = pickPreferredProductSize(
    product({ category: 'Tops & Blouses', sizes: ['XS', 'S', 'M'] }),
    profile({
      topsSize: 'Not sure',
      bottomsSize: 'Not sure',
      dressSize: 'Not sure',
      shoeSize: 'Not sure',
    }),
  );
  assert.equal(chosen, null);
});

const CATALOGUE_CHIPS = [
  'XS', 'S', 'M', 'L', 'XL', 'XXL',
  '28', '30', '32', '34', '36', '37', '38', '39', '40', '41',
  'One Size',
];

test('catalogueFilterSizesFromProfile pre-selects tops, bottoms, dress, and shoe chips', () => {
  const chips = catalogueFilterSizesFromProfile(
    profile({
      topsSize: 'M (SA 34)',
      bottomsSize: '32 (SA 34)',
      dressSize: 'SA 34 / UK 10',
      shoeSize: 'SA/UK 6',
    }),
    CATALOGUE_CHIPS,
  );
  // Letter + SA/waist numerics from clothing labels, EU shoe, and One Size for accessories.
  assert.deepEqual(chips, ['S', 'M', '32', '34', '39', 'One Size']);
});

test('catalogueFilterSizesFromProfile falls back to body measurements', () => {
  const chips = catalogueFilterSizesFromProfile(
    profile({
      topsSize: 'Not sure',
      bottomsSize: 'Not sure',
      dressSize: 'Not sure',
      shoeSize: 'Not sure',
      bustCm: '88',
      waistCm: '70',
    }),
    CATALOGUE_CHIPS,
  );
  assert.ok(chips.includes('M'));
  assert.ok(chips.includes('34'));
  assert.ok(chips.includes('28') || chips.includes('30')); // ~70cm waist → ~28"
  assert.ok(chips.includes('One Size'));
});

test('catalogueFilterSizesFromProfile returns empty without usable sizes', () => {
  const chips = catalogueFilterSizesFromProfile(
    profile({
      topsSize: 'Not sure',
      bottomsSize: 'Not sure',
      dressSize: 'Not sure',
      shoeSize: 'Not sure',
    }),
    CATALOGUE_CHIPS,
  );
  assert.deepEqual(chips, []);
});
