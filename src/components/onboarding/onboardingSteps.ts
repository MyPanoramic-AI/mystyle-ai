/**
 * The only onboarding sequence. Header progress and section labels both read this list.
 */
export const ONBOARDING_STEPS = [
  { number: 1, title: 'Welcome' },
  { number: 2, title: 'Personal Details' },
  { number: 3, title: 'Sizes & Fit' },
  { number: 4, title: 'Personal Style' },
  { number: 5, title: 'Palette & Fit' },
  { number: 6, title: 'Smart Shopping' },
  { number: 7, title: 'Your Stylist' },
  { number: 8, title: 'Styling Photographs' },
  { number: 9, title: 'Permissions' },
  { number: 10, title: 'Completion' },
] as const;

export const ONBOARDING_STEP_COUNT = ONBOARDING_STEPS.length;

export function onboardingStepLabel(step: number): string {
  const found = ONBOARDING_STEPS.find((item) => item.number === step);
  if (!found) throw new Error(`Onboarding step ${step} is not in the sequence.`);
  return `Step ${found.number} of ${ONBOARDING_STEP_COUNT} · ${found.title}`;
}

/** Profile edit wizard pages (one section per page, then permissions). */
export const PROFILE_WIZARD_STEPS = [
  { id: 'personal', title: 'Personal Details' },
  { id: 'sizes', title: 'Sizes & Measurements' },
  { id: 'styles', title: 'Personal Style' },
  { id: 'colours', title: 'Palette & Fit' },
  { id: 'shopping', title: 'Smart Shopping' },
  { id: 'stylist', title: 'Personal Stylist' },
  { id: 'photos', title: 'Styling Photographs' },
  { id: 'permissions', title: 'Permissions & Privacy' },
] as const;

export type ProfileWizardStepId = (typeof PROFILE_WIZARD_STEPS)[number]['id'];

export function profileWizardStepIndex(id: ProfileWizardStepId | 'shoes'): number {
  if (id === 'shoes') return PROFILE_WIZARD_STEPS.findIndex((step) => step.id === 'sizes');
  return PROFILE_WIZARD_STEPS.findIndex((step) => step.id === id);
}
