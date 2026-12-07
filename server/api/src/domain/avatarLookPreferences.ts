import type { Sql } from '../db.js';
import { assertExactlyFourHairstyles, saveAvatarHairstyles } from './avatarHairstyles.js';
import { assertExactlyFourMakeups, saveAvatarMakeups } from './avatarMakeups.js';
import { readProfilePhotoSlots, type ProfilePhotoSlotIds } from './profilePhotos.js';
import { ApiError } from '../errors.js';

/** Persist hair and/or makeup picks without regenerating the virtual likeness image. */
export function saveAvatarLookPreferences(options: {
  db: Sql;
  userId: string;
  hairstyles?: unknown;
  makeups?: unknown;
  now: number;
}): {
  hairstyles: string[];
  makeups: string[];
  photos: ProfilePhotoSlotIds;
} {
  const hasHair = options.hairstyles !== undefined;
  const hasMakeup = options.makeups !== undefined;
  if (!hasHair && !hasMakeup) {
    throw new ApiError(
      'avatar_preferences_required',
      'Provide hairstyles and/or makeups to save.',
      400,
    );
  }

  let hairstyles: string[] = [];
  let makeups: string[] = [];
  if (hasHair) {
    hairstyles = saveAvatarHairstyles(options.db, options.userId, assertExactlyFourHairstyles(options.hairstyles), options.now);
  }
  if (hasMakeup) {
    makeups = saveAvatarMakeups(options.db, options.userId, assertExactlyFourMakeups(options.makeups), options.now);
  }

  const photos = readProfilePhotoSlots(options.db, options.userId);
  return {
    hairstyles: hasHair ? hairstyles : photos.styleAvatarHairstyles,
    makeups: hasMakeup ? makeups : photos.styleAvatarMakeups,
    photos,
  };
}
