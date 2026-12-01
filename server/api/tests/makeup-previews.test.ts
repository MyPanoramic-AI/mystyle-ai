import assert from 'node:assert/strict';
import test from 'node:test';
import { buildMakeupPreviewPrompt } from '../src/ai/makeupPreviews.js';
import {
  AVATAR_MAKEUP_PRESETS,
  selectMakeupsForPreview,
} from '../src/domain/avatarMakeups.js';
import { parseMakeupPreviewCache } from '../src/domain/makeupPreviews.js';
import { authHeaders, register, startApi } from './harness.js';

test('selectMakeupsForPreview returns curated labels', () => {
  const eight = selectMakeupsForPreview(8);
  assert.equal(eight.length, 8);
  assert.equal(eight[0], AVATAR_MAKEUP_PRESETS[0]);
});

test('buildMakeupPreviewPrompt locks face and keeps hair', () => {
  const prompt = buildMakeupPreviewPrompt('Classic red lip');
  assert.match(prompt, /IDENTITY LOCK/i);
  assert.match(prompt, /Classic red lip/);
  assert.match(prompt, /MAKEUP ONLY/i);
  assert.match(prompt, /Keep their exact hair/i);
});

test('parseMakeupPreviewCache keeps valid preset previews only', () => {
  const parsed = parseMakeupPreviewCache({
    sourcePortraitMediaId: 'p1',
    sourceFrontMediaId: 'f1',
    previews: [
      { label: 'Soft everyday natural', mediaId: 'm1' },
      { label: 'Not real', mediaId: 'm2' },
      { label: 'Soft everyday natural', mediaId: 'm3' },
      { label: 'Classic red lip', mediaId: 'm4' },
    ],
    updatedAt: '2026-01-01T00:00:00.000Z',
  });
  assert.ok(parsed);
  assert.deepEqual(parsed!.previews, [
    { label: 'Soft everyday natural', mediaId: 'm1' },
    { label: 'Classic red lip', mediaId: 'm4' },
  ]);
});

test('PUT /api/profile/avatar-look-preferences saves hair and makeup independently', async () => {
  const api = await startApi();
  try {
    const auth = await register(api.base, `makeup-prefs-${Date.now()}@example.com`);
    assert.equal(auth.response.status, 201);
    const headers = authHeaders(auth.cookie, auth.body.csrfToken);
    const hair = [
      'Soft polished waves',
      'Loose beach curls',
      'Sleek low bun',
      'High polished ponytail',
    ];
    const makeup = AVATAR_MAKEUP_PRESETS.slice(0, 4);

    const hairResponse = await fetch(`${api.base}/api/profile/avatar-look-preferences`, {
      method: 'PUT',
      headers,
      body: JSON.stringify({ hairstyles: hair }),
    });
    assert.equal(hairResponse.status, 200);
    const hairBody = await hairResponse.json() as { hairstyles: string[]; makeups: string[] };
    assert.deepEqual(hairBody.hairstyles, hair);
    assert.deepEqual(hairBody.makeups, []);

    const makeupResponse = await fetch(`${api.base}/api/profile/avatar-look-preferences`, {
      method: 'PUT',
      headers,
      body: JSON.stringify({ makeups: makeup }),
    });
    assert.equal(makeupResponse.status, 200);
    const makeupBody = await makeupResponse.json() as { hairstyles: string[]; makeups: string[] };
    assert.deepEqual(makeupBody.hairstyles, hair);
    assert.deepEqual(makeupBody.makeups, [...makeup]);

    const emptyResponse = await fetch(`${api.base}/api/profile/avatar-look-preferences`, {
      method: 'PUT',
      headers,
      body: JSON.stringify({}),
    });
    assert.equal(emptyResponse.status, 400);
    const emptyBody = await emptyResponse.json() as { code?: string };
    assert.equal(emptyBody.code, 'avatar_preferences_required');
  } finally {
    await api.close();
  }
});
