import { test, expect } from '@playwright/test';
import { fitSize, readImageSize } from '../src/excel/images';

test('ブラウザのスクショ（JPEG / PNG）から縦横を読む', async ({ page }) => {
  await page.setViewportSize({ width: 640, height: 360 });
  await page.setContent('<h1>size</h1>');
  expect(readImageSize(await page.screenshot({ type: 'jpeg' }))).toEqual({ type: 'jpeg', width: 640, height: 360 });
  expect(readImageSize(await page.screenshot({ type: 'png' }))).toEqual({ type: 'png', width: 640, height: 360 });
});

test('画像でなければ undefined', () => {
  expect(readImageSize(Buffer.from('not an image'))).toBeUndefined();
});

test('縦横比を保って縮め、拡大はしない', () => {
  expect(fitSize({ width: 1280, height: 720 }, 480, 1000)).toEqual({ width: 480, height: 270 });
  expect(fitSize({ width: 600, height: 2000 }, 480, 500)).toEqual({ width: 150, height: 500 });
  expect(fitSize({ width: 100, height: 50 }, 480, 500)).toEqual({ width: 100, height: 50 });
});
