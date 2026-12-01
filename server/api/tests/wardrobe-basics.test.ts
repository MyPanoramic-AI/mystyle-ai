import assert from 'node:assert/strict';
import test from 'node:test';
import { authHeaders, register, startApi } from './harness.js';
import {
  buildEverydayCapsule,
  everydayCapsule,
  resolveEffectiveClothingGender,
  resolveStarterStyleKey,
  starterBasicsForStyles,
} from '../src/domain/wardrobeBasics.js';

test('each known style resolves to exactly 10 starter basics', () => {
  const styles = [
    'Classic & Elegant',
    'Modern & Minimal',
    'Casual & Comfortable',
    'Trendy & Bold',
    'Smart & Professional',
    'Romantic & Feminine',
    'Sporty & Active',
    'Chic & Sophisticated',
  ];
  for (const style of styles) {
    const basics = starterBasicsForStyles([style]);
    assert.equal(basics.length, 10, style);
    assert.equal(new Set(basics.map((item) => item.name)).size, 10, `${style} names unique`);
  }
  assert.equal(resolveStarterStyleKey(['tailored']), 'Smart & Professional');
  assert.equal(resolveStarterStyleKey(['unknown-style']), 'Classic & Elegant');
  const staples = everydayCapsule({
    sizes: { tops: 'M', bottoms: '32', dress: 'SA 34', shoe: '6' },
    clothingGender: 'women',
  });
  assert.ok(staples.length >= 24, 'capsule should be a full mix-and-match checklist');
  assert.equal(new Set(staples.map((piece) => piece.name)).size, staples.length);
  assert.ok(staples.some((piece) => piece.name === 'White Button-Down Shirt'));
  assert.ok(staples.some((piece) => piece.name === 'Beige Trench Coat'));
  assert.ok(staples.some((piece) => piece.name === 'Black Ankle Boots'));
  assert.ok(staples.some((piece) => piece.name === 'Gold Pendant Necklace'));
  assert.equal(staples.find((piece) => piece.name === 'Black Midi Dress')?.sizeLabel, 'SA 34');
  assert.equal(staples.find((piece) => piece.name === 'White Button-Down Shirt')?.sizeLabel, 'M');
  assert.equal(staples.find((piece) => piece.name === 'Gold Pendant Necklace')?.sizeLabel, null);
});

test('capsule personalises by clothing gender, dress preference, and silhouette', () => {
  const men = buildEverydayCapsule({ clothingGender: 'men', sizes: { tops: 'L', bottoms: '34', shoe: '9' } });
  assert.equal(men.department, 'men');
  assert.ok(men.title.toLowerCase().includes('menswear'));
  assert.ok(men.pieces.some((piece) => piece.name === 'White Oxford Shirt'));
  assert.ok(men.pieces.every((piece) => piece.category !== 'dresses'));
  assert.ok(men.pieces.every((piece) => piece.subcategory.toLowerCase() !== 'skirt'));
  assert.equal(men.pieces.find((piece) => piece.name === 'White Oxford Shirt')?.sizeLabel, 'L');

  const noDresses = everydayCapsule({
    clothingGender: 'women',
    dressPreference: 'avoid-dresses-skirts',
  });
  assert.ok(noDresses.every((piece) => piece.category !== 'dresses'));
  assert.ok(noDresses.every((piece) => piece.subcategory.toLowerCase() !== 'skirt'));

  const pear = buildEverydayCapsule({
    clothingGender: 'women',
    bodyShape: 'pear',
    bodyShapeLabel: 'Pear',
  });
  assert.ok(pear.title.includes('Pear'));
  assert.ok(pear.silhouetteGuidance?.toLowerCase().includes('hip'));
  assert.equal(pear.pieces.find((piece) => piece.name === 'Black Midi Skirt')?.subcategory, 'A-line Skirt');

  assert.equal(
    resolveEffectiveClothingGender({
      clothingGender: 'prefer-not-to-say',
      dressPreference: 'happy-with-dresses',
    }),
    'women',
  );
  assert.equal(
    resolveEffectiveClothingGender({
      clothingGender: 'prefer-not-to-say',
      preferredShoeStyles: ['pumps', 'flats'],
    }),
    'women',
  );
  assert.equal(resolveEffectiveClothingGender({ clothingGender: 'men' }), 'men');
});

test('completing a profile leaves the wardrobe empty for the customer to fill', async () => {
  const api = await startApi();
  try {
    const created = await register(api.base, 'basics-seed@example.com');
    const headers = authHeaders(created.cookie, created.body.csrfToken);

    const empty = await fetch(`${api.base}/api/wardrobe`, { headers: { cookie: created.cookie } });
    const emptyBody = await empty.json() as { items: unknown[] };
    assert.equal(empty.status, 200);
    assert.equal(emptyBody.items.length, 0);

    const saved = await fetch(`${api.base}/api/profile`, {
      method: 'PUT',
      headers,
      body: JSON.stringify({
        displayName: 'Naledi',
        styles: ['Casual & Comfortable'],
        sizes: { tops: 'M', bottoms: '32', dress: 'SA 34', shoe: '6' },
        budgetTier: '300-600',
        onboardingStatus: 'completed',
      }),
    });
    assert.equal(saved.status, 200);

    const wardrobe = await fetch(`${api.base}/api/wardrobe`, { headers: { cookie: created.cookie } });
    const body = await wardrobe.json() as { items: unknown[] };
    assert.equal(wardrobe.status, 200);
    assert.equal(body.items.length, 0);

    const again = await fetch(`${api.base}/api/profile`, {
      method: 'PUT',
      headers,
      body: JSON.stringify({ displayName: 'Naledi', styles: ['Casual & Comfortable'] }),
    });
    assert.equal(again.status, 200);
    const still = await fetch(`${api.base}/api/wardrobe`, { headers: { cookie: created.cookie } });
    const stillBody = await still.json() as { items: unknown[] };
    assert.equal(stillBody.items.length, 0);

    const capsule = await fetch(`${api.base}/api/wardrobe/capsule`, { headers: { cookie: created.cookie } });
    const capsuleBody = await capsule.json() as {
      style: string | null;
      pieces: { name: string; owned: boolean; wardrobeItemId: string | null; sizeLabel: string | null; category: string }[];
      shopNote?: string | null;
      retailersQueried?: string[];
    };
    assert.equal(capsule.status, 200);
    assert.equal(capsuleBody.style, null);
    // Without favourite retailers, the capsule stays empty so we never show unpurchasable stubs.
    assert.equal(capsuleBody.pieces.length, 0);
    assert.deepEqual(capsuleBody.retailersQueried, []);
    assert.ok(capsuleBody.shopNote);
  } finally {
    await api.close();
  }
});
