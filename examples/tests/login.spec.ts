import { test, expect } from '@playwright/test';

test('ログインしてダッシュボードを表示', async ({ page }) => {
  await test.step('ログイン画面を開く', async () => {
    await page.goto('/login');
    await expect(page.locator('h1')).toHaveText('ログイン');
  });
  await test.step('ID とパスワードを入力してログイン', async () => {
    await page.fill('#id', 'demo');
    await page.fill('#password', 'demo');
    await page.getByRole('button', { name: 'ログイン' }).click();
  });
  await test.step('ダッシュボードが表示される', async () => {
    await expect(page.locator('h1')).toHaveText('ダッシュボード');
  });
});

test('パスワードが違うとエラーになる', async ({ page }) => {
  await test.step('ログイン画面を開く', async () => {
    await page.goto('/login');
  });
  await test.step('間違ったパスワードでログイン', async () => {
    await page.fill('#id', 'demo');
    await page.fill('#password', 'wrong');
    await page.click('button[type=submit]');
  });
  await test.step('エラーメッセージが表示される', async () => {
    // DEMO_FAIL=1 のときはわざと失敗させ、NG 行の出力を確認する
    const expected = process.env.DEMO_FAIL ? '存在しないメッセージ' : 'ユーザーIDまたはパスワードが違います';
    await expect(page.getByRole('alert')).toHaveText(expected, { timeout: 2000 });
  });
});
