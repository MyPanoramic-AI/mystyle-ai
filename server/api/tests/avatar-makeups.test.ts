import assert from 'node:assert/strict';
import test from 'node:test';
import {
  AVATAR_MAKEUP_PRESETS,
  assertExactlyFourMakeups,
  parseAvatarMakeups,
} from '../src/domain/avatarMakeups.js';
import { ApiError } from '../src/errors.js';

test('parseAvatarMakeups keeps up to four unique presets', () => {
  assert.deepEqual(parseAvatarMakeups(null), []);
  assert.deepEqual(
    parseAvatarMakeups([
      'Soft everyday natural',
      'Soft everyday natural',
      'Not a real look',
      'Classic red lip',
      'Fresh dewy glow',
      'Soft glam evening',
      'Smoky evening eye',
    ]),
    ['Soft everyday natural', 'Classic red lip', 'Fresh dewy glow', 'Soft glam evening'],
  );
});

test('assertExactlyFourMakeups requires four presets', () => {
  assert.throws(
    () => assertExactlyFourMakeups(['Soft everyday natural']),
    (error: unknown) => error instanceof ApiError && error.code === 'avatar_makeups_required',
  );
  const four = AVATAR_MAKEUP_PRESETS.slice(0, 4);
  assert.deepEqual(assertExactlyFourMakeups(four), [...four]);
});
