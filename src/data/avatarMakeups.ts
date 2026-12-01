/** Keep in sync with server/api/src/domain/avatarMakeups.ts */
export const AVATAR_MAKEUP_PRESETS = [
  'Soft everyday natural',
  'Fresh dewy glow',
  'Soft romantic blush',
  'Clean polished office',
  'Soft glam evening',
  'Bronze sun-kissed',
  'Classic red lip',
  'Smoky evening eye',
  'Nude rose minimal',
  'Warm peach flush',
  'Cool berry tint',
  'Soft shimmer highlight',
] as const;

export type AvatarMakeupPreset = (typeof AVATAR_MAKEUP_PRESETS)[number];

export const AVATAR_MAKEUP_PICK_COUNT = 4;

/** How many face-matched makeup previews to generate for the picker. */
export const AVATAR_MAKEUP_PREVIEW_COUNT = 8;
