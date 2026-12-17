import { test as base, expect } from 'evidence-kit';

/**
 * ログイン済みの page を使う test。
 * ログインは手順（test.step）ではないので、証跡の行にはならない。
 * evidence-kit の test を extend() しても、test.step() の証跡はそのまま残る。
 */
export const test = base.extend({
  page: async ({ page }, use) => {
    await page.goto('/login');
    await page.fill('#id', 'demo');
    await page.fill('#password', 'demo');
    await page.getByRole('button', { name: 'ログイン' }).click();
    await expect(page.locator('h1')).toHaveText('ダッシュボード');
    await use(page);
  },
});

export { expect };
