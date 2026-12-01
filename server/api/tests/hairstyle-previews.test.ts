import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildHairstylePreviewPrompt,
} from '../src/ai/hairstylePreviews.js';
import {
  normalizeHairLengthBand,
  selectHairstylesForLength,
} from '../src/domain/avatarHairstyles.js';
import {
  normalizeHairTraits,
  parseHairstylePreviewCache,
} from '../src/domain/hairstylePreviews.js';

test('normalizeHairLengthBand maps common phrases', () => {
  assert.equal(normalizeHairLengthBand('chin-length bob'), 'short');
  assert.equal(normalizeHairLengthBand('shoulder length'), 'medium');
  assert.equal(normalizeHairLengthBand('long mid-back waves'), 'long');
});

test('selectHairstylesForLength prefers matching styles then fills', () => {
  const short = selectHairstylesForLength('short', 8);
  assert.equal(short.length, 8);
  assert.ok(short.includes('Textured bob finish'));
  assert.ok(short.includes('Neat natural texture'));

  const long = selectHairstylesForLength('long', 8);
  assert.ok(long.includes('Loose beach curls'));
  assert.ok(long.includes('Soft polished waves'));
});

test('buildHairstylePreviewPrompt locks face and hair traits', () => {
  const prompt = buildHairstylePreviewPrompt('Soft polished waves', normalizeHairTraits({
    colour: 'dark brown',
    length: 'medium',
    lengthLabel: 'shoulder length',
    texture: 'wavy',
  }));
  assert.match(prompt, /IDENTITY LOCK/i);
  assert.match(prompt, /dark brown/);
  assert.match(prompt, /shoulder length/);
  assert.match(prompt, /Soft polished waves/);
  assert.match(prompt, /no extensions/i);
});

test('parseHairstylePreviewCache keeps valid preset previews only', () => {
  const parsed = parseHairstylePreviewCache({
    sourcePortraitMediaId: 'p1',
    sourceFrontMediaId: 'f1',
    hair: { colour: 'black', length: 'long', lengthLabel: 'long', texture: 'coily' },
    previews: [
      { label: 'Soft polished waves', mediaId: 'm1' },
      { label: 'Not real', mediaId: 'm2' },
      { label: 'Soft polished waves', mediaId: 'm3' },
      { label: 'Sleek low bun', mediaId: 'm4' },
    ],
    updatedAt: '2026-01-01T00:00:00.000Z',
  });
  assert.ok(parsed);
  assert.equal(parsed!.hair.colour, 'black');
  assert.deepEqual(parsed!.previews, [
    { label: 'Soft polished waves', mediaId: 'm1' },
    { label: 'Sleek low bun', mediaId: 'm4' },
  ]);
});
