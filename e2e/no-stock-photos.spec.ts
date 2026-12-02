import { expect, test, type Page } from '@playwright/test';
import { garmentPng, grantPrivatePhotoStorage, register, skipToApp } from './support';

const STOCK_IMAGE = /unsplash\.com|\/capsule\/|\/images\/|\/assets\/(?:fashion|hero|occasion|style|beauty)_/i;

async function stockImageSources(page: Page): Promise<string[]> {
  return page.evaluate((pattern) => {
    const re = new RegExp(pattern, 'i');
    const sources = Array.from(document.images).map((img) => img.currentSrc || img.src);
    const backgrounds = Array.from(document.querySelectorAll<HTMLElement>('*'))
      .map((el) => getComputedStyle(el).backgroundImage)
      .filter((value) => value && value !== 'none');
    return [...sources, ...backgrounds].filter((value) => re.test(value));
  }, STOCK_IMAGE.source);
}

test('no stock fashion photography appears across the signed-in app', async ({ page }) => {
  const requested: string[] = [];
  page.on('request', (request) => {
    if (STOCK_IMAGE.test(request.url())) requested.push(request.url());
  });
  await register(page, `qa-nostock-${Date.now()}@example.com`);
  await skipToApp(page);

  await expect(page.getByRole('heading', { name: 'Style for the Occasion' })).toBeVisible();
  expect(await stockImageSources(page)).toEqual([]);

  const screens: Array<{ name: string; open: () => Promise<void> }> = [
    { name: 'discover', open: async () => { await page.getByRole('button', { name: 'Discover Styles' }).first().click(); } },
    { name: 'shop', open: async () => { await page.getByRole('button', { name: 'Home' }).first().click(); await page.getByRole('button', { name: 'Shop' }).first().click(); } },
    { name: 'beauty', open: async () => { await page.getByRole('button', { name: 'Home' }).first().click(); await page.getByRole('button', { name: 'Open AI Beauty Studio' }).click(); } },
    { name: 'family', open: async () => { await page.getByRole('button', { name: 'Home' }).first().click(); await page.getByRole('button', { name: 'Coordinate Family Outfits' }).click(); } },
    { name: 'wardrobe', open: async () => { await page.getByRole('button', { name: 'Home' }).first().click(); await page.getByRole('button', { name: /Browse All/ }).click(); } },
  ];
  for (const screen of screens) {
    await screen.open();
    await page.waitForTimeout(400);
    expect(await stockImageSources(page), `stock imagery on ${screen.name}`).toEqual([]);
  }
  expect(requested).toEqual([]);
});

test('a new wardrobe starts empty and only shows the photo the user uploads', async ({ page }) => {
  await register(page, `qa-wardrobe-empty-${Date.now()}@example.com`);
  await skipToApp(page);
  await grantPrivatePhotoStorage(page);
  await page.getByRole('button', { name: /Browse All/ }).click();
  expect(await stockImageSources(page)).toEqual([]);
  await page.getByRole('button', { name: 'Add Clothing Piece' }).click();
  await expect(page.getByText('Quick Preset Garment Inspiration')).toHaveCount(0);
  await page.locator('input[type="file"]').setInputFiles({ name: 'mine.png', mimeType: 'image/png', buffer: garmentPng });
  await page.getByPlaceholder('e.g. Silk Satin Camisole, Belted Trench Coat').fill('My own shirt');
  await page.getByRole('button', { name: 'Save Piece to Wardrobe' }).click();
  await expect(page.getByText('Added "My own shirt" to your Digital Wardrobe')).toBeVisible();
  expect(await stockImageSources(page)).toEqual([]);
});
