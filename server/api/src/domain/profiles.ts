import { ApiError } from '../errors.js';
import type { Sql } from '../db.js';
import { recordConsent } from '../privacy/consent.js';
import { readProfilePhotoSlots } from './profilePhotos.js';
import { assertSilhouetteId, readSilhouette, saveSilhouette } from './silhouette.js';
import { ensureStarterWardrobeBasics } from './wardrobeBasics.js';

const ONBOARDING = new Set(['pending', 'deferred', 'completed']);
const BUDGETS = new Set(['under-300', '300-600', '600-1000', '1000-2000', '2000-plus', 'flexible']);
const FITS = new Set(['relaxed', 'regular', 'fitted', 'no-preference']);
const EXPERIMENTS = new Set(['classic', 'balanced', 'adventurous', 'no-preference']);
const DRESS_PREFS = new Set([
  'avoid-dresses-skirts',
  'skirts-ok-no-dresses',
  'sometimes',
  'happy-with-dresses',
  'no-preference',
]);
const CLOTHING_GENDERS = new Set(['women', 'men', 'non-binary', 'prefer-not-to-say']);
const HEEL_COMFORT = new Set(['cannot-wear-heels', 'low-heels-only', 'block-heels-ok', 'high-heels-ok', 'no-preference']);
const HEEL_OCCASION = new Set(['never', 'special-occasions', 'sometimes', 'often', 'no-preference']);
const SHOE_STYLES = new Set(['sneakers', 'flats', 'loafers', 'boots', 'sandals', 'block-heels', 'pumps', 'stilettos']);
const STYLIST_GENDERS = new Set(['woman', 'man', 'non-binary', 'neutral']);
const STYLIST_AGE_VIBES = new Set(['mid-twenties', 'thirties', 'forties', 'fifties-plus', 'ageless']);
const STYLIST_VOICES = new Set(['warm-encouraging', 'direct-practical', 'witty-playful', 'polished-editorial', 'calm-minimal']);
const STYLIST_ANSWER_LENGTHS = new Set(['short', 'balanced', 'detailed']);
const STYLIST_AUDIO_VOICES = new Set([
  'alloy', 'ash', 'ballad', 'coral', 'echo', 'marin', 'sage', 'shimmer', 'verse', 'cedar',
]);
const DEFAULT_STYLIST = {
  name: 'Aria',
  gender: 'woman',
  ageVibe: 'thirties',
  voice: 'warm-encouraging',
  answerLength: 'balanced',
  audioVoice: 'marin',
};

function text(value: unknown, max: number, field: string): string | null {
  if (value === undefined || value === null || value === '') return null;
  if (typeof value !== 'string' || value.trim().length > max) throw new ApiError('invalid_profile', `${field} is not valid.`, 400);
  return value.trim();
}

function list(value: unknown, field: string, itemMax = 40): string[] | undefined {
  if (value === undefined) return undefined;
  if (!Array.isArray(value) || value.length > 20 || value.some((item) => typeof item !== 'string' || item.length > itemMax)) {
    throw new ApiError('invalid_profile', `${field} must be a short list of text values.`, 400);
  }
  return value.map((item) => item.trim()).filter(Boolean);
}

function shoeStyleList(value: unknown): string[] | undefined {
  if (value === undefined) return undefined;
  if (!Array.isArray(value) || value.length > 12 || value.some((item) => typeof item !== 'string' || !SHOE_STYLES.has(item))) {
    throw new ApiError('invalid_profile', 'preferredShoeStyles must be a short list of accepted shoe styles.', 400);
  }
  return [...new Set(value)];
}

function cm(value: unknown, field: string): number | null | undefined {
  if (value === undefined) return undefined;
  if (value === null || value === '') return null;
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 40 || value > 250) {
    throw new ApiError('invalid_measurement', `${field} must be a whole number from 40 to 250, or empty.`, 400);
  }
  return value;
}

function kg(value: unknown, field: string): number | null | undefined {
  if (value === undefined) return undefined;
  if (value === null || value === '') return null;
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 30 || value > 250) {
    throw new ApiError('invalid_measurement', `${field} must be a whole number from 30 to 250, or empty.`, 400);
  }
  return value;
}

function enumValue(value: unknown, allowed: Set<string>, field: string): string | null | undefined {
  if (value === undefined) return undefined;
  if (value === null || value === '') return null;
  if (typeof value !== 'string' || !allowed.has(value)) throw new ApiError('invalid_profile', `${field} is not an accepted value.`, 400);
  return value;
}

export function getProfile(db: Sql, userId: string): Record<string, unknown> {
  const profile = db.prepare('SELECT * FROM customer_profiles WHERE user_id = ?').get(userId) as Record<string, unknown> | undefined;
  if (!profile) throw new ApiError('not_found', 'Profile not found.', 404);
  const measurements = db.prepare(
    'SELECT height_cm AS heightCm, weight_kg AS weightKg, bust_cm AS bustCm, waist_cm AS waistCm, hip_cm AS hipCm FROM profile_measurements WHERE user_id = ?',
  ).get(userId) as Record<string, number | null> | undefined;
  const silhouette = readSilhouette(db, userId);
  return {
    displayName: profile.display_name,
    styles: JSON.parse(String(profile.style_preferences_json)),
    sizes: {
      tops: profile.tops_size,
      bottoms: profile.bottoms_size,
      dress: profile.dress_size,
      shoe: profile.shoe_size,
    },
    budgetTier: profile.budget_tier,
    favouriteColours: JSON.parse(String(profile.favourite_colours_json)),
    avoidColours: JSON.parse(String(profile.avoid_colours_json)),
    interests: JSON.parse(String(profile.fashion_interests_json)),
    fitPreference: profile.fit_preference,
    experimentation: profile.experimentation,
    dressPreference: profile.dress_preference ?? 'no-preference',
    clothingGender: profile.clothing_gender ?? 'prefer-not-to-say',
    country: profile.country,
    currency: profile.currency,
    ageRange: profile.age_range,
    shoppingPriorities: JSON.parse(String(profile.shopping_priorities_json ?? '[]')),
    favouriteRetailers: JSON.parse(String(profile.favourite_retailers_json ?? '[]')),
    shoeHeelComfort: profile.shoe_heel_comfort ?? 'no-preference',
    shoeHeelOccasion: profile.shoe_heel_occasion ?? 'no-preference',
    preferredShoeStyles: JSON.parse(String(profile.preferred_shoe_styles_json ?? '[]')),
    shoePreferences: {
      heelComfort: profile.shoe_heel_comfort ?? 'no-preference',
      heelOccasion: profile.shoe_heel_occasion ?? 'no-preference',
      preferredStyles: JSON.parse(String(profile.preferred_shoe_styles_json ?? '[]')),
    },
    stylistName: profile.stylist_name ?? DEFAULT_STYLIST.name,
    stylistGender: profile.stylist_gender ?? DEFAULT_STYLIST.gender,
    stylistAgeVibe: profile.stylist_age_vibe ?? DEFAULT_STYLIST.ageVibe,
    stylistVoice: profile.stylist_voice ?? DEFAULT_STYLIST.voice,
    stylistAnswerLength: profile.stylist_answer_length ?? DEFAULT_STYLIST.answerLength,
    stylistAudioVoice: profile.stylist_audio_voice ?? DEFAULT_STYLIST.audioVoice,
    stylistPersona: {
      name: profile.stylist_name ?? DEFAULT_STYLIST.name,
      gender: profile.stylist_gender ?? DEFAULT_STYLIST.gender,
      ageVibe: profile.stylist_age_vibe ?? DEFAULT_STYLIST.ageVibe,
      voice: profile.stylist_voice ?? DEFAULT_STYLIST.voice,
      answerLength: profile.stylist_answer_length ?? DEFAULT_STYLIST.answerLength,
      audioVoice: profile.stylist_audio_voice ?? DEFAULT_STYLIST.audioVoice,
    },
    onboardingStatus: profile.onboarding_status ?? 'pending',
    completionStatus: profile.completion_status,
    measurements: measurements ?? null,
    bodyShape: silhouette.bodyShape,
    bodyShapeLabel: silhouette.bodyShapeLabel,
    bodyShapeSource: silhouette.bodyShapeSource,
    bodyShapeUpdatedAt: silhouette.bodyShapeUpdatedAt,
    bodyShapeNote: silhouette.note,
    photos: readProfilePhotoSlots(db, userId),
  };
}

export function updateProfile(db: Sql, userId: string, body: Record<string, unknown>, now: number): Record<string, unknown> {
  const current = db.prepare('SELECT * FROM customer_profiles WHERE user_id = ?').get(userId) as Record<string, unknown> | undefined;
  if (!current) throw new ApiError('not_found', 'Profile not found.', 404);
  const displayName = body.displayName === undefined ? current.display_name : text(body.displayName, 80, 'displayName');
  const styles = list(body.styles, 'styles') ?? JSON.parse(String(current.style_preferences_json));
  const sizes = (body.sizes ?? {}) as Record<string, unknown>;
  const tops = body.sizes === undefined ? current.tops_size : text(sizes.tops, 32, 'tops size');
  const bottoms = body.sizes === undefined ? current.bottoms_size : text(sizes.bottoms, 32, 'bottoms size');
  const dress = body.sizes === undefined ? current.dress_size : text(sizes.dress, 32, 'dress size');
  const shoe = body.sizes === undefined ? current.shoe_size : text(sizes.shoe, 32, 'shoe size');
  const budget = body.budgetTier === undefined ? current.budget_tier : enumValue(body.budgetTier, BUDGETS, 'budgetTier');
  const favourite = list(body.favouriteColours, 'favouriteColours') ?? JSON.parse(String(current.favourite_colours_json));
  const avoid = list(body.avoidColours, 'avoidColours') ?? JSON.parse(String(current.avoid_colours_json));
  const interests = list(body.interests, 'interests') ?? JSON.parse(String(current.fashion_interests_json));
  const priorities = list(body.shoppingPriorities, 'shoppingPriorities') ?? JSON.parse(String(current.shopping_priorities_json ?? '[]'));
  const retailers = list(body.favouriteRetailers, 'favouriteRetailers', 80) ?? JSON.parse(String(current.favourite_retailers_json ?? '[]'));
  const ageRange = body.ageRange === undefined ? current.age_range : text(body.ageRange, 40, 'ageRange');
  const onboarding = body.onboardingStatus === undefined ? current.onboarding_status : enumValue(body.onboardingStatus, ONBOARDING, 'onboardingStatus');
  const fit = body.fitPreference === undefined ? current.fit_preference : enumValue(body.fitPreference, FITS, 'fitPreference');
  const experiment = body.experimentation === undefined ? current.experimentation : enumValue(body.experimentation, EXPERIMENTS, 'experimentation');
  const dressPreference = body.dressPreference === undefined
    ? current.dress_preference
    : enumValue(body.dressPreference, DRESS_PREFS, 'dressPreference');
  const clothingGender = body.clothingGender === undefined
    ? current.clothing_gender
    : enumValue(body.clothingGender, CLOTHING_GENDERS, 'clothingGender');
  const nestedShoe = (body.shoePreferences ?? null) as Record<string, unknown> | null;
  const shoeHeelComfort = body.shoeHeelComfort === undefined && nestedShoe?.heelComfort === undefined
    ? current.shoe_heel_comfort
    : enumValue(body.shoeHeelComfort ?? nestedShoe?.heelComfort, HEEL_COMFORT, 'shoeHeelComfort');
  const shoeHeelOccasion = body.shoeHeelOccasion === undefined && nestedShoe?.heelOccasion === undefined
    ? current.shoe_heel_occasion
    : enumValue(body.shoeHeelOccasion ?? nestedShoe?.heelOccasion, HEEL_OCCASION, 'shoeHeelOccasion');
  const preferredShoeStyles = shoeStyleList(body.preferredShoeStyles ?? nestedShoe?.preferredStyles)
    ?? JSON.parse(String(current.preferred_shoe_styles_json ?? '[]'));
  const nestedStylist = (body.stylistPersona ?? null) as Record<string, unknown> | null;
  const stylistNameRaw = body.stylistName === undefined && nestedStylist?.name === undefined
    ? current.stylist_name
    : text(body.stylistName ?? nestedStylist?.name, 40, 'stylistName');
  const stylistName = stylistNameRaw === undefined
    ? current.stylist_name
    : (stylistNameRaw ?? DEFAULT_STYLIST.name);
  const stylistGender = body.stylistGender === undefined && nestedStylist?.gender === undefined
    ? current.stylist_gender
    : enumValue(body.stylistGender ?? nestedStylist?.gender, STYLIST_GENDERS, 'stylistGender');
  const stylistAgeVibe = body.stylistAgeVibe === undefined && nestedStylist?.ageVibe === undefined
    ? current.stylist_age_vibe
    : enumValue(body.stylistAgeVibe ?? nestedStylist?.ageVibe, STYLIST_AGE_VIBES, 'stylistAgeVibe');
  const stylistVoice = body.stylistVoice === undefined && nestedStylist?.voice === undefined
    ? current.stylist_voice
    : enumValue(body.stylistVoice ?? nestedStylist?.voice, STYLIST_VOICES, 'stylistVoice');
  const stylistAnswerLength = body.stylistAnswerLength === undefined && nestedStylist?.answerLength === undefined
    ? current.stylist_answer_length
    : enumValue(body.stylistAnswerLength ?? nestedStylist?.answerLength, STYLIST_ANSWER_LENGTHS, 'stylistAnswerLength');
  const stylistAudioVoice = body.stylistAudioVoice === undefined && nestedStylist?.audioVoice === undefined
    ? current.stylist_audio_voice
    : enumValue(body.stylistAudioVoice ?? nestedStylist?.audioVoice, STYLIST_AUDIO_VOICES, 'stylistAudioVoice');
  const country = body.country === undefined ? current.country : text(body.country, 80, 'country');
  const currency = body.currency === undefined ? current.currency : text(body.currency, 16, 'currency');
  const complete = Boolean(displayName) && styles.length > 0 && Boolean(tops) && Boolean(budget);
  const stamp = new Date(now).toISOString();
  db.prepare(
    `UPDATE customer_profiles SET display_name=?, style_preferences_json=?, tops_size=?, bottoms_size=?, dress_size=?, shoe_size=?,
      budget_tier=?, favourite_colours_json=?, avoid_colours_json=?, fashion_interests_json=?, fit_preference=?, experimentation=?,
      dress_preference=?, clothing_gender=?,
      country=?, currency=?, age_range=?, shopping_priorities_json=?, favourite_retailers_json=?,
      shoe_heel_comfort=?, shoe_heel_occasion=?, preferred_shoe_styles_json=?,
      stylist_name=?, stylist_gender=?, stylist_age_vibe=?, stylist_voice=?, stylist_answer_length=?, stylist_audio_voice=?,
      onboarding_status=?, completion_status=?, updated_at=? WHERE user_id=?`,
  ).run(
    displayName,
    JSON.stringify(styles),
    tops,
    bottoms,
    dress,
    shoe,
    budget,
    JSON.stringify(favourite),
    JSON.stringify(avoid),
    JSON.stringify(interests),
    fit,
    experiment,
    dressPreference ?? 'no-preference',
    clothingGender ?? 'prefer-not-to-say',
    country,
    currency,
    ageRange,
    JSON.stringify(priorities),
    JSON.stringify(retailers),
    shoeHeelComfort,
    shoeHeelOccasion,
    JSON.stringify(preferredShoeStyles),
    stylistName ?? DEFAULT_STYLIST.name,
    stylistGender ?? DEFAULT_STYLIST.gender,
    stylistAgeVibe ?? DEFAULT_STYLIST.ageVibe,
    stylistVoice ?? DEFAULT_STYLIST.voice,
    stylistAnswerLength ?? DEFAULT_STYLIST.answerLength,
    stylistAudioVoice ?? DEFAULT_STYLIST.audioVoice,
    onboarding ?? 'pending',
    complete ? 'complete' : 'incomplete',
    stamp,
    userId,
  );
  if (body.measurements !== undefined) {
    const raw = body.measurements;
    if (raw === null) {
      db.prepare('DELETE FROM profile_measurements WHERE user_id = ?').run(userId);
    } else if (!raw || typeof raw !== 'object') {
      throw new ApiError('invalid_measurement', 'Measurements must be an object or null.', 400);
    } else {
      const values = raw as Record<string, unknown>;
      const height = cm(values.heightCm, 'heightCm');
      const weight = kg(values.weightKg, 'weightKg');
      const bust = cm(values.bustCm, 'bustCm');
      const waist = cm(values.waistCm, 'waistCm');
      const hip = cm(values.hipCm, 'hipCm');
      db.prepare(
        `INSERT INTO profile_measurements (user_id, height_cm, weight_kg, bust_cm, waist_cm, hip_cm) VALUES (?, ?, ?, ?, ?, ?)
         ON CONFLICT(user_id) DO UPDATE SET
           height_cm=excluded.height_cm,
           weight_kg=excluded.weight_kg,
           bust_cm=excluded.bust_cm,
           waist_cm=excluded.waist_cm,
           hip_cm=excluded.hip_cm`,
      ).run(userId, height ?? null, weight ?? null, bust ?? null, waist ?? null, hip ?? null);
    }
  }
  if (body.bodyShape !== undefined) {
    if (body.bodyShape === null || body.bodyShape === '') {
      db.prepare(
        `UPDATE customer_profiles SET body_shape = NULL, body_shape_source = NULL, body_shape_updated_at = NULL, updated_at = ? WHERE user_id = ?`,
      ).run(stamp, userId);
    } else {
      const source = body.bodyShapeSource === 'measurements'
        || body.bodyShapeSource === 'manual'
        || body.bodyShapeSource === 'photo_scan'
        ? body.bodyShapeSource
        : 'manual';
      saveSilhouette(db, userId, assertSilhouetteId(body.bodyShape), source, now);
    }
  }
  const profile = getProfile(db, userId);
  ensureStarterWardrobeBasics(db, userId, profile, now);
  return profile;
}

export function getPreferences(db: Sql, userId: string): Record<string, unknown> {
  const row = db.prepare('SELECT * FROM user_preferences WHERE user_id = ?').get(userId) as Record<string, unknown> | undefined;
  if (!row) throw new ApiError('not_found', 'Preferences not found.', 404);
  return {
    privacy: JSON.parse(String(row.privacy_json)),
    notifications: JSON.parse(String(row.notifications_json)),
    aiPersonalisationConsent: row.ai_personalisation_consent === 1,
    marketingOptIn: row.marketing_opt_in === 1,
  };
}

export function updatePreferences(db: Sql, userId: string, body: Record<string, unknown>, now: number): Record<string, unknown> {
  const current = getPreferences(db, userId);
  const privacy = body.privacy === undefined ? current.privacy : body.privacy;
  const notifications = body.notifications === undefined ? current.notifications : body.notifications;
  if (!privacy || typeof privacy !== 'object' || Array.isArray(privacy)) throw new ApiError('invalid_preferences', 'Privacy settings must be an object.', 400);
  if (!notifications || typeof notifications !== 'object' || Array.isArray(notifications)) {
    throw new ApiError('invalid_preferences', 'Notification settings must be an object.', 400);
  }
  if (body.aiPersonalisationConsent !== undefined && typeof body.aiPersonalisationConsent !== 'boolean') {
    throw new ApiError('invalid_preferences', 'AI personalisation consent must be true or false.', 400);
  }
  if (body.marketingOptIn !== undefined && typeof body.marketingOptIn !== 'boolean') {
    throw new ApiError('invalid_preferences', 'Marketing consent must be true or false.', 400);
  }
  db.prepare(
    `UPDATE user_preferences SET privacy_json=?, notifications_json=?, updated_at=? WHERE user_id=?`,
  ).run(JSON.stringify(privacy), JSON.stringify(notifications), new Date(now).toISOString(), userId);
  if (body.aiPersonalisationConsent !== undefined) {
    recordConsent(db, {
      userId,
      purpose: 'ai_personalisation',
      granted: body.aiPersonalisationConsent === true,
      captureMethod: 'settings_toggle',
      evidence: { source: 'preferences_api' },
    }, now);
  }
  if (body.marketingOptIn !== undefined) {
    recordConsent(db, {
      userId,
      purpose: 'marketing',
      granted: body.marketingOptIn === true,
      captureMethod: 'settings_toggle',
      evidence: { source: 'preferences_api' },
    }, now);
  }
  return getPreferences(db, userId);
}
