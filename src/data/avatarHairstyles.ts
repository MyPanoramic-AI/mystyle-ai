/** Keep in sync with server/api/src/domain/avatarHairstyles.ts */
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

export const AVATAR_HAIRSTYLE_PICK_COUNT = 4;
