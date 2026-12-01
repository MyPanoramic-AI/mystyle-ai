/** Keep in sync with server/api/src/domain/avatarHairstyles.ts */

export type HairLengthBand = 'short' | 'medium' | 'long';

export const AVATAR_HAIRSTYLE_PRESETS = [
  'Soft polished waves',
  'Loose beach curls',
  'Sleek low bun',
  'High polished ponytail',
  'Neat natural texture',
  'Soft blowout',
  'Romantic half-up waves',
  'Straight centre-part silk',
  'Textured bob finish',
  'Soft glam side sweep',
  'Braided crown detail',
  'Messy chic updo',
] as const;

export type AvatarHairstylePreset = (typeof AVATAR_HAIRSTYLE_PRESETS)[number];

/** Length bands each preset suits best (still keep the customer's real length in renders). */
export const AVATAR_HAIRSTYLE_LENGTHS: Record<AvatarHairstylePreset, HairLengthBand[]> = {
  'Soft polished waves': ['medium', 'long'],
  'Loose beach curls': ['medium', 'long'],
  'Sleek low bun': ['medium', 'long'],
  'High polished ponytail': ['medium', 'long'],
  'Neat natural texture': ['short', 'medium', 'long'],
  'Soft blowout': ['medium', 'long'],
  'Romantic half-up waves': ['medium', 'long'],
  'Straight centre-part silk': ['medium', 'long'],
  'Textured bob finish': ['short', 'medium'],
  'Soft glam side sweep': ['short', 'medium', 'long'],
  'Braided crown detail': ['medium', 'long'],
  'Messy chic updo': ['medium', 'long'],
};

export const AVATAR_HAIRSTYLE_PICK_COUNT = 4;

export const AVATAR_HAIRSTYLE_PREVIEW_COUNT = 8;
