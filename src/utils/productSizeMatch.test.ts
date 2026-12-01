import assert from 'node:assert/strict';
import test from 'node:test';
import { pickPreferredProductSize } from './productSizeMatch.ts';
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
    dataQualityState: 'Demo Listing',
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
