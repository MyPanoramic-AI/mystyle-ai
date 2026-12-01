import assert from 'node:assert/strict';
import test from 'node:test';
import {
  AVATAR_HAIRSTYLE_PRESETS,
  assertExactlyFourHairstyles,
  parseAvatarHairstyles,
} from '../src/domain/avatarHairstyles.js';
import { ApiError } from '../src/errors.js';

test('parseAvatarHairstyles keeps up to four unique presets', () => {
  assert.deepEqual(parseAvatarHairstyles(null), []);
  assert.deepEqual(
    parseAvatarHairstyles([
      'Soft polished waves',
      'Soft polished waves',
      'Not a real style',
      'Sleek low bun',
      'Loose beach curls',
      'Soft blowout',
      'Messy chic updo',
    ]),
    ['Soft polished waves', 'Sleek low bun', 'Loose beach curls', 'Soft blowout'],
  );
});

test('assertExactlyFourHairstyles requires four presets', () => {
  assert.throws(
    () => assertExactlyFourHairstyles(['Soft polished waves']),
    (error: unknown) => error instanceof ApiError && error.code === 'avatar_hairstyles_required',
  );
  const four = AVATAR_HAIRSTYLE_PRESETS.slice(0, 4);
  assert.deepEqual(assertExactlyFourHairstyles(four), [...four]);
});
