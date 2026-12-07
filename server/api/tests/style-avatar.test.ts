import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildStyleAvatarPrompt,
  canBakeStyleAvatar,
  styleAvatarImageQuality,
  styleAvatarSourceIds,
} from '../src/ai/styleAvatar.js';
import {
  identityMediaIdsForConceptLooks,
  identityMediaIdsForLookGeneration,
  identityMediaIdsForLooks,
  type ProfilePhotoSlotIds,
} from '../src/domain/profilePhotos.js';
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

test('styleAvatarSourceIds prefers portrait then front then additional then back (max 4)', () => {
  assert.deepEqual(styleAvatarSourceIds(slots({
    portraitMediaId: 'p1',
    fullBodyFrontMediaId: 'f1',
    fullBodyBackMediaId: 'b1',
    fullBodyAdditionalMediaId: 'a1',
  })), ['p1', 'f1', 'a1', 'b1']);

  assert.deepEqual(styleAvatarSourceIds(slots({
    portraitMediaId: 'p1',
    fullBodyFrontMediaId: 'f1',
  })), ['p1', 'f1']);

  assert.deepEqual(styleAvatarSourceIds(slots({ portraitMediaId: 'p1' })), []);
});

test('identityMediaIdsForLooks prefers virtual likeness plus portrait for likeness', () => {
  assert.deepEqual(identityMediaIdsForLooks(slots({
    styleAvatarMediaId: 'virtual likeness-1',
    portraitMediaId: 'p1',
    fullBodyFrontMediaId: 'f1',
    fullBodyBackMediaId: 'b1',
  })), ['virtual likeness-1', 'p1', 'f1']);

  assert.deepEqual(identityMediaIdsForLooks(slots({
    portraitMediaId: 'p1',
    fullBodyFrontMediaId: 'f1',
    fullBodyBackMediaId: 'b1',
  })), ['p1', 'f1', 'b1']);
});

test('identityMediaIdsForConceptLooks excludes virtual likeness when portrait exists', () => {
  assert.deepEqual(identityMediaIdsForConceptLooks(slots({
    styleAvatarMediaId: 'virtual likeness-1',
    portraitMediaId: 'p1',
    fullBodyFrontMediaId: 'f1',
    fullBodyBackMediaId: 'b1',
  })), ['p1', 'f1']);

  // Virtual-likeness-only is last resort so we never emit empty refs (stranger risk).
  assert.deepEqual(identityMediaIdsForConceptLooks(slots({
    styleAvatarMediaId: 'virtual likeness-only',
  })), ['virtual likeness-only']);
});

test('identityMediaIdsForLookGeneration anchors on portrait first for product mode', () => {
  assert.deepEqual(identityMediaIdsForLookGeneration(slots({
    styleAvatarMediaId: 'virtual likeness-1',
    portraitMediaId: 'p1',
    fullBodyFrontMediaId: 'f1',
  }), 'default'), ['p1', 'virtual likeness-1', 'f1']);

  assert.deepEqual(identityMediaIdsForLookGeneration(slots({
    styleAvatarMediaId: 'virtual likeness-1',
    portraitMediaId: 'p1',
    fullBodyFrontMediaId: 'f1',
  }), 'concept'), ['p1', 'f1']);
});

test('buildStyleAvatarPrompt locks identity from portrait and body from front', () => {
  const prompt = buildStyleAvatarPrompt();
  assert.match(prompt, /IDENTITY TRANSFER/i);
  assert.match(prompt, /IMAGE ROLES/i);
  assert.match(prompt, /Image 1 is the FACE/i);
  assert.match(prompt, /Image 2 is the BODY/i);
  assert.match(prompt, /FACE LOCK/i);
  assert.match(prompt, /BODY LOCK/i);
  assert.match(prompt, /not a cousin/i);
  assert.match(prompt, /Do NOT beautify/i);
  assert.match(prompt, /full-body/i);
  assert.match(prompt, /tee|trousers|studio/i);
  assert.match(prompt, /reusable virtual likeness/i);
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
  assert.match(prompt, /HAIR STYLE/i);
  assert.doesNotMatch(prompt, /HAIR FINISH \(surface only\)/i);
});

test('styleAvatarImageQuality always uses high for likeness', () => {
  assert.equal(styleAvatarImageQuality('low'), 'high');
  assert.equal(styleAvatarImageQuality('medium'), 'high');
  assert.equal(styleAvatarImageQuality('high'), 'high');
});
