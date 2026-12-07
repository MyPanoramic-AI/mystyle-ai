import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ONBOARDING_STEP_COUNT, ONBOARDING_STEPS, onboardingStepLabel, PROFILE_WIZARD_STEPS } from './onboardingSteps.ts';

test('onboarding steps include permissions before completion', () => {
  assert.equal(ONBOARDING_STEP_COUNT, 10);
  assert.equal(ONBOARDING_STEPS.length, 10);
  assert.equal(onboardingStepLabel(2), 'Step 2 of 10 · Personal Details');
  assert.equal(onboardingStepLabel(3), 'Step 3 of 10 · Sizes & Fit');
  assert.equal(onboardingStepLabel(7), 'Step 7 of 10 · Your Stylist');
  assert.equal(onboardingStepLabel(8), 'Step 8 of 10 · Styling Photographs');
  assert.equal(onboardingStepLabel(9), 'Step 9 of 10 · Permissions');
  assert.equal(onboardingStepLabel(10), 'Step 10 of 10 · Completion');
  assert.equal(PROFILE_WIZARD_STEPS.length, 8);
  assert.equal(PROFILE_WIZARD_STEPS[7].id, 'permissions');
});
