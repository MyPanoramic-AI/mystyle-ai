import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildStyleAvatarPrompt,
  canBakeStyleAvatar,
  styleAvatarSourceIds,
} from '../src/ai/styleAvatar.js';
import { identityMediaIdsForLooks, type ProfilePhotoSlotIds } from '../src/domain/profilePhotos.js';

function slots(partial: Partial<ProfilePhotoSlotIds>): ProfilePhotoSlotIds {
  return {
    portraitMediaId: null,
    fullBodyFrontMediaId: null,
    fullBodyBackMediaId: null,
    fullBodyAdditionalMediaId: null,
    styleAvatarMediaId: null,
    styleAvatarHairstyles: [],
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

test('styleAvatarSourceIds prefers front then portrait then optional angles (max 3)', () => {
  assert.deepEqual(styleAvatarSourceIds(slots({
    portraitMediaId: 'p1',
    fullBodyFrontMediaId: 'f1',
    fullBodyBackMediaId: 'b1',
    fullBodyAdditionalMediaId: 'a1',
  })), ['f1', 'p1', 'b1']);

  assert.deepEqual(styleAvatarSourceIds(slots({
    portraitMediaId: 'p1',
    fullBodyFrontMediaId: 'f1',
  })), ['f1', 'p1']);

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

test('buildStyleAvatarPrompt locks identity and uses a neutral base layer', () => {
  const prompt = buildStyleAvatarPrompt();
  assert.match(prompt, /IDENTITY LOCK/i);
  assert.match(prompt, /full-body/i);
  assert.match(prompt, /tee|trousers|studio/i);
  assert.match(prompt, /reusable styling avatar/i);
  assert.match(prompt, /HAIR FINISH/i);
  assert.match(prompt, /LIGHT MAKEUP FOR WOMEN/i);
  assert.match(prompt, /same hairstyle/i);
  assert.doesNotMatch(prompt, /editorial styling photo/i);
});

test('buildStyleAvatarPrompt applies the primary saved hairstyle', () => {
  const prompt = buildStyleAvatarPrompt('Soft polished waves');
  assert.match(prompt, /HAIR STYLE/i);
  assert.match(prompt, /Soft polished waves/);
  assert.doesNotMatch(prompt, /HAIR FINISH/i);
});
