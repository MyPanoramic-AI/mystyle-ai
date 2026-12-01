import {
  BudgetTier,
  ClothingGenderId,
  DressPreference,
  ExperimentationLevel,
  FitPreference,
  PreferredShoeStyleId,
  ShoeHeelComfort,
  ShoeHeelOccasion,
  ShoePreferences,
  StylistPersona,
  UserProfile,
} from '../types';
import { DEFAULT_SHOE_PREFERENCES } from '../data/shoePreferences';
import { DEFAULT_DRESS_PREFERENCE } from '../data/dressPreferences';
import { asClothingGender, DEFAULT_CLOTHING_GENDER } from '../data/clothingGender';
import {
  asStylistAgeVibe,
  asStylistAnswerLength,
  asStylistGender,
  asStylistName,
  asStylistPersona,
  asStylistVoice,
  DEFAULT_STYLIST_PERSONA,
} from '../data/stylistPersona';

const BUDGETS = new Set<BudgetTier>(['under-300', '300-600', '600-1000', '1000-2000', '2000-plus', 'flexible']);
const FITS = new Set<FitPreference>(['relaxed', 'regular', 'fitted', 'no-preference']);
const EXPERIMENTS = new Set<ExperimentationLevel>(['classic', 'balanced', 'adventurous', 'no-preference']);
const DRESS_PREFS = new Set<DressPreference>([
  'avoid-dresses-skirts',
  'skirts-ok-no-dresses',
  'sometimes',
  'happy-with-dresses',
  'no-preference',
]);
const HEEL_COMFORT = new Set<ShoeHeelComfort>([
  'cannot-wear-heels',
  'low-heels-only',
  'block-heels-ok',
  'high-heels-ok',
  'no-preference',
]);
const HEEL_OCCASION = new Set<ShoeHeelOccasion>([
  'never',
  'special-occasions',
  'sometimes',
  'often',
  'no-preference',
]);
const SHOE_STYLES = new Set<PreferredShoeStyleId>([
  'sneakers',
  'flats',
  'loafers',
  'boots',
  'sandals',
  'block-heels',
  'pumps',
  'stilettos',
]);

export const PROFILE_STORAGE_KEY = 'mystyle_ai_user_profile_v1';

export const NEVER_IMPORT_KEYS = [
  'mystyle_family_members_v1',
  'mystyle_saved_family_plans_v1',
  'mystyle_wardrobe_items_v1',
  'mystyle_wardrobe_outfits_v1',
  'mystyle_wardrobe_events_v1',
  'mystyle_saved_beauty_looks_v1',
  'mystyle_beauty_shopping_bag_v1',
  'mystyle_saved_looks_v1',
  'mystyle_saved_products_v1',
  'mystyle_membership',
  'mystyle_credits',
  'mystyle_credit_transactions',
  'mystyle_account_settings',
  'mystyle_privacy_settings',
  'mystyle_notification_settings',
] as const;

export interface ImportSelection {
  details: boolean;
  sizes: boolean;
  colours: boolean;
  shopping: boolean;
  measurements: boolean;
}

export interface ImportPreview {
  displayName: string;
  styles: string[];
  hasSizes: boolean;
  hasColours: boolean;
  hasShopping: boolean;
  hasMeasurements: boolean;
  blockedKeysPresent: string[];
}

export interface BrowserStore {
  getItem(key: string): string | null;
}

export function emptyAccountProfile(): UserProfile {
  return {
    personal: {
      firstName: '',
      country: 'South Africa',
      currency: 'ZAR (R)',
      clothingGender: DEFAULT_CLOTHING_GENDER,
    },
    sizes: { topsSize: '', bottomsSize: '', dressSize: '', shoeSize: '' },
    styles: [],
    colours: {
      favoriteColors: [],
      avoidColors: [],
      fitPreference: 'no-preference',
      experimentation: 'no-preference',
      dressPreference: DEFAULT_DRESS_PREFERENCE,
    },
    shopping: { itemBudget: 'flexible', priorities: [], favoriteRetailers: [] },
    shoePreferences: { ...DEFAULT_SHOE_PREFERENCES },
    stylistPersona: { ...DEFAULT_STYLIST_PERSONA },
    isOnboardingCompleted: false,
    onboardingStatus: 'pending',
  };
}

function asBudget(value: unknown): BudgetTier {
  return typeof value === 'string' && BUDGETS.has(value as BudgetTier) ? value as BudgetTier : 'flexible';
}

function asFit(value: unknown): FitPreference {
  return typeof value === 'string' && FITS.has(value as FitPreference) ? value as FitPreference : 'no-preference';
}

function asExperiment(value: unknown): ExperimentationLevel {
  return typeof value === 'string' && EXPERIMENTS.has(value as ExperimentationLevel) ? value as ExperimentationLevel : 'no-preference';
}

function asDressPreference(value: unknown): DressPreference {
  return typeof value === 'string' && DRESS_PREFS.has(value as DressPreference)
    ? value as DressPreference
    : DEFAULT_DRESS_PREFERENCE;
}

function asHeelComfort(value: unknown): ShoeHeelComfort {
  return typeof value === 'string' && HEEL_COMFORT.has(value as ShoeHeelComfort)
    ? value as ShoeHeelComfort
    : 'no-preference';
}

function asHeelOccasion(value: unknown): ShoeHeelOccasion {
  return typeof value === 'string' && HEEL_OCCASION.has(value as ShoeHeelOccasion)
    ? value as ShoeHeelOccasion
    : 'no-preference';
}

function asShoeStyles(value: unknown): PreferredShoeStyleId[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is PreferredShoeStyleId => typeof item === 'string' && SHOE_STYLES.has(item as PreferredShoeStyleId));
}

function textList(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];
}

function asShoePreferences(body: Record<string, unknown>): ShoePreferences {
  const nested = (body.shoePreferences ?? null) as Record<string, unknown> | null;
  return {
    heelComfort: asHeelComfort(nested?.heelComfort ?? body.shoeHeelComfort),
    heelOccasion: asHeelOccasion(nested?.heelOccasion ?? body.shoeHeelOccasion),
    preferredStyles: asShoeStyles(nested?.preferredStyles ?? body.preferredShoeStyles),
  };
}

function asStylistPersonaFromApi(body: Record<string, unknown>): StylistPersona {
  const nested = (body.stylistPersona ?? null) as Record<string, unknown> | null;
  if (nested && typeof nested === 'object') {
    return asStylistPersona({
      ...nested,
      answerLength: nested.answerLength ?? body.stylistAnswerLength,
      audioVoice: nested.audioVoice ?? body.stylistAudioVoice,
    });
  }
  return asStylistPersona({
    name: body.stylistName,
    gender: body.stylistGender,
    ageVibe: body.stylistAgeVibe,
    voice: body.stylistVoice,
    answerLength: body.stylistAnswerLength,
    audioVoice: body.stylistAudioVoice,
  });
}

function measurementText(value: unknown): string {
  return typeof value === 'number' && Number.isFinite(value) ? String(value) : '';
}

export function fromApiProfile(body: Record<string, unknown>): UserProfile {
  const sizes = (body.sizes ?? {}) as Record<string, unknown>;
  const measurements = (body.measurements ?? null) as Record<string, unknown> | null;
  const status = body.onboardingStatus === 'completed' || body.onboardingStatus === 'deferred' || body.onboardingStatus === 'pending'
    ? body.onboardingStatus
    : 'pending';
  const height = measurements?.heightCm;
  const weight = measurements?.weightKg;
  const bodyShape = typeof body.bodyShape === 'string' ? body.bodyShape : undefined;
  return {
    personal: {
      firstName: typeof body.displayName === 'string' ? body.displayName : '',
      ageRange: typeof body.ageRange === 'string' ? body.ageRange : undefined,
      heightCm: typeof height === 'number' ? height : undefined,
      weightKg: typeof weight === 'number' ? weight : undefined,
      country: typeof body.country === 'string' ? body.country : 'South Africa',
      currency: typeof body.currency === 'string' ? body.currency : 'ZAR (R)',
      clothingGender: asClothingGender(body.clothingGender) as ClothingGenderId,
      bodyShape: bodyShape as UserProfile['personal']['bodyShape'],
      bodyShapeLabel: typeof body.bodyShapeLabel === 'string' ? body.bodyShapeLabel : undefined,
      bodyShapeNote: typeof body.bodyShapeNote === 'string' ? body.bodyShapeNote : undefined,
      bodyShapeSource: typeof body.bodyShapeSource === 'string' ? body.bodyShapeSource : undefined,
    },
    sizes: {
      topsSize: typeof sizes.tops === 'string' ? sizes.tops : '',
      bottomsSize: typeof sizes.bottoms === 'string' ? sizes.bottoms : '',
      dressSize: typeof sizes.dress === 'string' ? sizes.dress : '',
      shoeSize: typeof sizes.shoe === 'string' ? sizes.shoe : '',
      bustCm: measurementText(measurements?.bustCm),
      waistCm: measurementText(measurements?.waistCm),
      hipCm: measurementText(measurements?.hipCm),
    },
    styles: textList(body.styles),
    colours: {
      favoriteColors: textList(body.favouriteColours),
      avoidColors: textList(body.avoidColours),
      fitPreference: asFit(body.fitPreference),
      experimentation: asExperiment(body.experimentation),
      dressPreference: asDressPreference(body.dressPreference),
    },
    shopping: {
      itemBudget: asBudget(body.budgetTier),
      priorities: textList(body.shoppingPriorities),
      favoriteRetailers: textList(body.favouriteRetailers),
    },
    shoePreferences: asShoePreferences(body),
    stylistPersona: asStylistPersonaFromApi(body),
    isOnboardingCompleted: status === 'completed',
    onboardingStatus: status,
  };
}

function optionalCm(value: string | undefined): number | null {
  if (!value || !value.trim()) return null;
  const parsed = Number(value);
  return Number.isInteger(parsed) ? parsed : null;
}

export function toApiProfile(profile: UserProfile): Record<string, unknown> {
  const height = profile.personal.heightCm;
  const heightCm = typeof height === 'number' ? height : typeof height === 'string' && height.trim() ? Number(height) : null;
  const weight = profile.personal.weightKg;
  const weightKg = typeof weight === 'number' ? weight : typeof weight === 'string' && weight.trim() ? Number(weight) : null;
  return {
    displayName: profile.personal.firstName,
    ageRange: profile.personal.ageRange ?? null,
    styles: profile.styles,
    sizes: {
      tops: profile.sizes.topsSize || null,
      bottoms: profile.sizes.bottomsSize || null,
      dress: profile.sizes.dressSize || null,
      shoe: profile.sizes.shoeSize || null,
    },
    budgetTier: profile.shopping.itemBudget,
    favouriteColours: profile.colours.favoriteColors,
    avoidColours: profile.colours.avoidColors,
    interests: profile.styles,
    fitPreference: profile.colours.fitPreference,
    experimentation: profile.colours.experimentation,
    dressPreference: profile.colours.dressPreference ?? DEFAULT_DRESS_PREFERENCE,
    country: profile.personal.country,
    currency: profile.personal.currency,
    clothingGender: profile.personal.clothingGender ?? DEFAULT_CLOTHING_GENDER,
    shoppingPriorities: profile.shopping.priorities,
    favouriteRetailers: profile.shopping.favoriteRetailers,
    shoeHeelComfort: profile.shoePreferences?.heelComfort ?? 'no-preference',
    shoeHeelOccasion: profile.shoePreferences?.heelOccasion ?? 'no-preference',
    preferredShoeStyles: profile.shoePreferences?.preferredStyles ?? [],
    stylistName: profile.stylistPersona?.name ?? DEFAULT_STYLIST_PERSONA.name,
    stylistGender: profile.stylistPersona?.gender ?? DEFAULT_STYLIST_PERSONA.gender,
    stylistAgeVibe: profile.stylistPersona?.ageVibe ?? DEFAULT_STYLIST_PERSONA.ageVibe,
    stylistVoice: profile.stylistPersona?.voice ?? DEFAULT_STYLIST_PERSONA.voice,
    stylistAnswerLength: profile.stylistPersona?.answerLength ?? DEFAULT_STYLIST_PERSONA.answerLength,
    stylistAudioVoice: profile.stylistPersona?.audioVoice ?? DEFAULT_STYLIST_PERSONA.audioVoice,
    stylistPersona: profile.stylistPersona ?? { ...DEFAULT_STYLIST_PERSONA },
    onboardingStatus: profile.onboardingStatus ?? (profile.isOnboardingCompleted ? 'completed' : 'pending'),
    measurements: {
      heightCm: typeof heightCm === 'number' && Number.isInteger(heightCm) ? heightCm : null,
      weightKg: typeof weightKg === 'number' && Number.isInteger(weightKg) ? weightKg : null,
      bustCm: optionalCm(profile.sizes.bustCm),
      waistCm: optionalCm(profile.sizes.waistCm),
      hipCm: optionalCm(profile.sizes.hipCm),
    },
    bodyShape: profile.personal.bodyShape ?? null,
    bodyShapeSource: profile.personal.bodyShapeSource ?? null,
  };
}

export function profileForAccount(next: UserProfile): UserProfile {
  return fromApiProfile(toApiProfile({ ...next, onboardingStatus: next.onboardingStatus ?? 'pending' }));
}

function readStoredProfile(store: BrowserStore): UserProfile | null {
  const raw = store.getItem(PROFILE_STORAGE_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<UserProfile>;
    if (!parsed || typeof parsed !== 'object') return null;
    return {
      ...emptyAccountProfile(),
      ...parsed,
      personal: { ...emptyAccountProfile().personal, ...(parsed.personal ?? {}) },
      sizes: { ...emptyAccountProfile().sizes, ...(parsed.sizes ?? {}) },
      colours: { ...emptyAccountProfile().colours, ...(parsed.colours ?? {}) },
      shopping: { ...emptyAccountProfile().shopping, ...(parsed.shopping ?? {}) },
      shoePreferences: {
        ...DEFAULT_SHOE_PREFERENCES,
        ...(parsed.shoePreferences ?? {}),
        preferredStyles: Array.isArray(parsed.shoePreferences?.preferredStyles)
          ? asShoeStyles(parsed.shoePreferences.preferredStyles)
          : [],
        heelComfort: asHeelComfort(parsed.shoePreferences?.heelComfort),
        heelOccasion: asHeelOccasion(parsed.shoePreferences?.heelOccasion),
      },
      stylistPersona: asStylistPersona(parsed.stylistPersona),
      styles: Array.isArray(parsed.styles) ? parsed.styles : [],
    };
  } catch {
    return null;
  }
}

export function inspectBrowserStore(store: BrowserStore): ImportPreview | null {
  const blockedKeysPresent = NEVER_IMPORT_KEYS.filter((key) => store.getItem(key));
  const stored = readStoredProfile(store);
  if (!stored) return null;
  const measurements = Boolean(stored.personal.heightCm || stored.personal.weightKg || stored.sizes.bustCm || stored.sizes.waistCm || stored.sizes.hipCm);
  return {
    displayName: stored.personal.firstName,
    styles: stored.styles,
    hasSizes: Boolean(stored.sizes.topsSize || stored.sizes.bottomsSize || stored.sizes.dressSize || stored.sizes.shoeSize),
    hasColours: stored.colours.favoriteColors.length > 0 || stored.colours.avoidColors.length > 0,
    hasShopping: stored.shopping.priorities.length > 0 || stored.shopping.favoriteRetailers.length > 0,
    hasMeasurements: measurements,
    blockedKeysPresent,
  };
}

export function buildImportProfile(current: UserProfile, store: BrowserStore, selection: ImportSelection): UserProfile {
  const stored = readStoredProfile(store);
  if (!stored) return profileForAccount(current);
  const next = profileForAccount(current);
  if (selection.details) {
    next.personal = {
      ...next.personal,
      firstName: stored.personal.firstName || next.personal.firstName,
      ageRange: stored.personal.ageRange,
      country: stored.personal.country || next.personal.country,
      currency: stored.personal.currency || next.personal.currency,
    };
    next.styles = stored.styles;
  }
  if (selection.sizes) next.sizes = { ...stored.sizes, bustCm: '', waistCm: '', hipCm: '' };
  if (selection.colours) next.colours = { ...stored.colours };
  if (selection.shopping) next.shopping = { ...stored.shopping };
  if (selection.measurements) {
    next.personal = {
      ...next.personal,
      heightCm: stored.personal.heightCm,
      weightKg: stored.personal.weightKg,
    };
    next.sizes = {
      ...next.sizes,
      bustCm: stored.sizes.bustCm,
      waistCm: stored.sizes.waistCm,
      hipCm: stored.sizes.hipCm,
    };
  }
  return next;
}
