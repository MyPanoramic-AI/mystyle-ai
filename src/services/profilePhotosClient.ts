import type { TemporaryPhotos } from '../types';
import type { ProfilePhotoSlot, ProfilePhotoSlots } from './accountApi';

export function mediaDisplayUrl(mediaId: string): string {
  return `/api/media/${mediaId}`;
}

export function photosFromSlots(slots: ProfilePhotoSlots): TemporaryPhotos {
  const hairstyles = Array.isArray(slots.styleAvatarHairstyles)
    ? slots.styleAvatarHairstyles.filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
    : [];
  const makeups = Array.isArray(slots.styleAvatarMakeups)
    ? slots.styleAvatarMakeups.filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
    : [];
  return {
    portraitMediaId: slots.portraitMediaId ?? undefined,
    fullBodyFrontMediaId: slots.fullBodyFrontMediaId ?? undefined,
    fullBodyBackMediaId: slots.fullBodyBackMediaId ?? undefined,
    fullBodyAdditionalMediaId: slots.fullBodyAdditionalMediaId ?? undefined,
    styleAvatarMediaId: slots.styleAvatarMediaId ?? undefined,
    styleAvatarHairstyles: hairstyles.length ? hairstyles : undefined,
    styleAvatarMakeups: makeups.length ? makeups : undefined,
    profilePhotoUrl: slots.portraitMediaId ? mediaDisplayUrl(slots.portraitMediaId) : undefined,
    fullBodyFrontUrl: slots.fullBodyFrontMediaId ? mediaDisplayUrl(slots.fullBodyFrontMediaId) : undefined,
    fullBodyBackUrl: slots.fullBodyBackMediaId ? mediaDisplayUrl(slots.fullBodyBackMediaId) : undefined,
    fullBodyAdditionalUrl: slots.fullBodyAdditionalMediaId ? mediaDisplayUrl(slots.fullBodyAdditionalMediaId) : undefined,
    styleAvatarUrl: slots.styleAvatarMediaId ? mediaDisplayUrl(slots.styleAvatarMediaId) : undefined,
  };
}

export function urlKeyForSlot(slot: ProfilePhotoSlot): keyof TemporaryPhotos {
  if (slot === 'portrait') return 'profilePhotoUrl';
  if (slot === 'full_body_front') return 'fullBodyFrontUrl';
  if (slot === 'full_body_back') return 'fullBodyBackUrl';
  return 'fullBodyAdditionalUrl';
}

export function mediaKeyForSlot(slot: ProfilePhotoSlot): keyof TemporaryPhotos {
  if (slot === 'portrait') return 'portraitMediaId';
  if (slot === 'full_body_front') return 'fullBodyFrontMediaId';
  if (slot === 'full_body_back') return 'fullBodyBackMediaId';
  return 'fullBodyAdditionalMediaId';
}

export type PhotoUrlKey = 'profilePhotoUrl' | 'fullBodyFrontUrl' | 'fullBodyBackUrl' | 'fullBodyAdditionalUrl';

export function slotForUrlKey(key: PhotoUrlKey): ProfilePhotoSlot {
  if (key === 'profilePhotoUrl') return 'portrait';
  if (key === 'fullBodyFrontUrl') return 'full_body_front';
  if (key === 'fullBodyBackUrl') return 'full_body_back';
  return 'full_body_additional';
}

export async function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const comma = result.indexOf(',');
      if (comma < 0) {
        reject(new Error('The image could not be encoded.'));
        return;
      }
      resolve(result.slice(comma + 1));
    };
    reader.onerror = () => reject(new Error('The image could not be encoded.'));
    reader.readAsDataURL(file);
  });
}
