import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildStyleAvatarPrompt,
  canBakeStyleAvatar,
  styleAvatarImageQuality,
  styleAvatarSourceIds,
} from '../src/ai/styleAvatar.js';
import { identityMediaIdsForLooks, type ProfilePhotoSlotIds } from '../src/domain/profilePhotos.js';
import { normalizeHairTraits } from '../src/domain/hairstylePreviews.js';

function slots(partial: Partial<ProfilePhotoSlotIds>): ProfilePhotoSlotIds {
  return {
    portraitMediaId: null,
    fullBodyFrontMediaId: null,
    fullBodyBackMediaId: null,
    fullBodyAdditionalMediaId: null,
    styleAvatarMediaId: null,
    styleAvatarHairstyles: [],
    styleAvatarMakeups: [],
    ...partial,
  };
}

test('canBakeStyleAvatar requires portrait and full-body front', () => {
  assert.equal(canBakeStyleAvatar(slots({})), false);
  assert.equal(canBakeStyleAvatar(slots({ portraitMediaId: 'p1' })), false);
  assert.equal(canBakeStyleAvatar(slots({ fullBodyFrontMediaId: 'f1' })), false);
  assert.equal(canBakeStyleAvatar(slots({
    portraitMediaId: 'p1',
    fullBodyFrontMediaId: 'f1',
  })), true);
});

test('styleAvatarSourceIds prefers portrait then front then optional angles (max 3)', () => {
  assert.deepEqual(styleAvatarSourceIds(slots({
    portraitMediaId: 'p1',
    fullBodyFrontMediaId: 'f1',
    fullBodyBackMediaId: 'b1',
    fullBodyAdditionalMediaId: 'a1',
  })), ['p1', 'f1', 'b1']);

  assert.deepEqual(styleAvatarSourceIds(slots({
    portraitMediaId: 'p1',
    fullBodyFrontMediaId: 'f1',
  })), ['p1', 'f1']);

  assert.deepEqual(styleAvatarSourceIds(slots({ portraitMediaId: 'p1' })), []);
});

test('identityMediaIdsForLooks prefers avatar plus portrait for likeness', () => {
  assert.deepEqual(identityMediaIdsForLooks(slots({
    styleAvatarMediaId: 'avatar-1',
    portraitMediaId: 'p1',
    fullBodyFrontMediaId: 'f1',
    fullBodyBackMediaId: 'b1',
  })), ['avatar-1', 'p1', 'f1']);

  assert.deepEqual(identityMediaIdsForLooks(slots({
    portraitMediaId: 'p1',
    fullBodyFrontMediaId: 'f1',
    fullBodyBackMediaId: 'b1',
  })), ['p1', 'f1', 'b1']);
});

test('buildStyleAvatarPrompt locks identity from portrait and body from front', () => {
  const prompt = buildStyleAvatarPrompt();
  assert.match(prompt, /IDENTITY LOCK/i);
  assert.match(prompt, /REFERENCE ROLES/i);
  assert.match(prompt, /FACE identity/i);
  assert.match(prompt, /BODY proportions/i);
  assert.match(prompt, /Do NOT beautify/i);
  assert.match(prompt, /full-body/i);
  assert.match(prompt, /tee|trousers|studio/i);
  assert.match(prompt, /reusable styling avatar/i);
  assert.match(prompt, /HAIR FINISH/i);
  assert.match(prompt, /MAKEUP/i);
  assert.match(prompt, /same hairstyle/i);
  assert.doesNotMatch(prompt, /editorial styling photo/i);
});

test('buildStyleAvatarPrompt applies the primary saved hairstyle, makeup, and photo hair traits', () => {
  const prompt = buildStyleAvatarPrompt(
    'Soft polished waves',
    normalizeHairTraits({
      colour: 'dark brown',
      length: 'medium',
      lengthLabel: 'shoulder length',
      texture: 'wavy',
    }),
    'Soft glam evening',
  );
  assert.match(prompt, /HAIR STYLE/i);
  assert.match(prompt, /Soft polished waves/);
  assert.match(prompt, /dark brown/);
  assert.match(prompt, /shoulder length/);
  assert.match(prompt, /no extensions/i);
  assert.match(prompt, /Soft glam evening/);
  assert.doesNotMatch(prompt, /HAIR FINISH/i);
});

test('styleAvatarImageQuality floors low to medium', () => {
  assert.equal(styleAvatarImageQuality('low'), 'medium');
  assert.equal(styleAvatarImageQuality('medium'), 'medium');
  assert.equal(styleAvatarImageQuality('high'), 'high');
});
