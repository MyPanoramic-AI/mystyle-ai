import assert from 'node:assert/strict';
import test from 'node:test';
import { authHeaders, register, startApi } from './harness.js';

test('a customer can save profile, measurements, and preferences', async () => {
  const api = await startApi();
  try {
    const created = await register(api.base, 'ada@example.com');
    const headers = authHeaders(created.cookie, created.body.csrfToken);
    const saved = await fetch(`${api.base}/api/profile`, {
      method: 'PUT',
      headers,
      body: JSON.stringify({
        displayName: 'Ada',
        styles: ['tailored'],
        sizes: { tops: 'M' },
        budgetTier: '600-1000',
        favouriteColours: ['navy'],
        interests: ['workwear'],
        measurements: { heightCm: 168, waistCm: 70 },
      }),
    });
    const profile = await saved.json() as { completionStatus: string; measurements: { heightCm: number }; displayName: string };
    assert.equal(saved.status, 200);
    assert.equal(profile.displayName, 'Ada');
    assert.equal(profile.completionStatus, 'complete');
    assert.equal(profile.measurements.heightCm, 168);
    const detailed = await fetch(`${api.base}/api/profile`, {
      method: 'PUT',
      headers,
      body: JSON.stringify({
        ageRange: '25–34',
        shoppingPriorities: ['Quality and durability'],
        favouriteRetailers: ['Woolworths'],
        onboardingStatus: 'completed',
        sizes: { dress: 'SA 34 / UK 10' },
        shoeHeelComfort: 'block-heels-ok',
        shoeHeelOccasion: 'special-occasions',
        preferredShoeStyles: ['flats', 'block-heels'],
        stylistName: 'Nova',
        stylistGender: 'non-binary',
        stylistAgeVibe: 'forties',
        stylistVoice: 'direct-practical',
        stylistAnswerLength: 'short',
      }),
    });
    const detailedBody = await detailed.json() as {
      ageRange: string;
      shoppingPriorities: string[];
      favouriteRetailers: string[];
      onboardingStatus: string;
      sizes: { dress: string };
      shoeHeelComfort: string;
      shoeHeelOccasion: string;
      preferredShoeStyles: string[];
      shoePreferences: { heelComfort: string; heelOccasion: string; preferredStyles: string[] };
      stylistName: string;
      stylistGender: string;
      stylistAgeVibe: string;
      stylistVoice: string;
      stylistAnswerLength: string;
      stylistPersona: { name: string; gender: string; ageVibe: string; voice: string; answerLength: string; audioVoice?: string };
      clothingGender: string;
    };
    assert.equal(detailed.status, 200);
    assert.equal(detailedBody.ageRange, '25–34');
    assert.deepEqual(detailedBody.shoppingPriorities, ['Quality and durability']);
    assert.deepEqual(detailedBody.favouriteRetailers, ['Woolworths']);
    assert.equal(detailedBody.onboardingStatus, 'completed');
    assert.equal(detailedBody.sizes.dress, 'SA 34 / UK 10');
    assert.equal(detailedBody.shoeHeelComfort, 'block-heels-ok');
    assert.equal(detailedBody.shoeHeelOccasion, 'special-occasions');
    assert.deepEqual(detailedBody.preferredShoeStyles, ['flats', 'block-heels']);
    assert.equal(detailedBody.shoePreferences.heelComfort, 'block-heels-ok');
    assert.equal(detailedBody.shoePreferences.heelOccasion, 'special-occasions');
    assert.deepEqual(detailedBody.shoePreferences.preferredStyles, ['flats', 'block-heels']);
    assert.equal(detailedBody.stylistName, 'Nova');
    assert.equal(detailedBody.stylistGender, 'non-binary');
    assert.equal(detailedBody.stylistAgeVibe, 'forties');
    assert.equal(detailedBody.stylistVoice, 'direct-practical');
    assert.equal(detailedBody.stylistAnswerLength, 'short');
    assert.deepEqual(detailedBody.stylistPersona, {
      name: 'Nova',
      gender: 'non-binary',
      ageVibe: 'forties',
      voice: 'direct-practical',
      answerLength: 'short',
      audioVoice: 'marin',
    });
    assert.equal(detailedBody.clothingGender, 'prefer-not-to-say');
    const preferences = await fetch(`${api.base}/api/preferences`, {
      method: 'PUT',
      headers,
      body: JSON.stringify({ aiPersonalisationConsent: true, privacy: { shareProfileWithStylist: false }, notifications: { productAlerts: false } }),
    });
    const preferenceBody = await preferences.json() as { aiPersonalisationConsent: boolean };
    assert.equal(preferences.status, 200);
    assert.equal(preferenceBody.aiPersonalisationConsent, true);
    const invalid = await fetch(`${api.base}/api/profile`, {
      method: 'PUT',
      headers,
      body: JSON.stringify({ measurements: { heightCm: 10 } }),
    });
    assert.equal(invalid.status, 400);
  } finally {
    await api.close();
  }
});

test('a new account receives a free entitlement and no credits', async () => {
  const api = await startApi();
  try {
    const created = await register(api.base, 'ada@example.com');
    const headers = { cookie: created.cookie };
    const credits = await fetch(`${api.base}/api/credits`, { headers });
    const entitlements = await fetch(`${api.base}/api/entitlements`, { headers });
    const integrations = await fetch(`${api.base}/api/integrations`, { headers });
    const creditBody = await credits.json() as { balance: number; entries: unknown[]; unit: string };
    const entitlementBody = await entitlements.json() as { paid: boolean; current: { planCode: string; status: string } };
    assert.equal(creditBody.balance, 0);
    assert.deepEqual(creditBody.entries, []);
    assert.equal(creditBody.unit, 'test_credit');
    assert.equal(entitlementBody.paid, false);
    assert.equal(entitlementBody.current.planCode, 'FREE');
    assert.equal(entitlementBody.current.status, 'active');
    const boundary = await integrations.json() as { tryOn: { status: string }; billing: { status: string } };
    assert.equal(boundary.tryOn.status, 'mock_ready');
    assert.equal(boundary.billing.status, 'not_connected');
  } finally {
    await api.close();
  }
});
