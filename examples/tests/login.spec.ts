import { test, expect } from 'evidence-kit';

test('ログインしてダッシュボードを表示', async ({ page }) => {
  await test.step('ログイン画面を開く', async () => {
    await page.goto('/login');
  }, { expected: 'ログイン画面が表示される' });

  await test.step('ID とパスワードを入力してログイン', async () => {
    // 中にあるステップは行にならない（一番外側のステップだけが証跡の 1 行）
    await test.step('入力', async () => {
      await page.fill('#id', 'demo');
      await page.fill('#password', 'demo');
    });
    await page.getByRole('button', { name: 'ログイン' }).click();
  }, { expected: 'ダッシュボードに遷移する' });

  await test.step('ダッシュボードが表示される', async () => {
    // DEMO_FLAKY=1 のときは 1 回目だけ失敗させ、リトライの記録を確認する（--retries=1 と一緒に使う）
    if (process.env.DEMO_FLAKY && test.info().retry === 0) throw new Error('1 回目だけの失敗');
    await expect(page.locator('h1')).toHaveText('ダッシュボード');
  }, { expected: '見出しに「ダッシュボード」と表示される' });
});

test('パスワードが違うとエラーになる', async ({ page }) => {
  await test.step('ログイン画面を開く', async () => {
    await page.goto('/login');
  }, { expected: 'ログイン画面が表示される' });

  await test.step('間違ったパスワードでログイン', async () => {
    await page.fill('#id', 'demo');
    await page.fill('#password', 'wrong');
    await page.getByRole('button', { name: 'ログイン' }).click();
  }, { expected: 'ログイン画面にとどまる' });

  await test.step('エラーメッセージが表示される', async () => {
    // DEMO_FAIL=1 のときはわざと失敗させ、NG 行と失敗時の画面を確認する
    const message = process.env.DEMO_FAIL ? '存在しないメッセージ' : 'ユーザーIDまたはパスワードが違います';
    await expect(page.getByRole('alert')).toHaveText(message, { timeout: 2000 });
  }, { expected: '「ユーザーIDまたはパスワードが違います」と表示される' });
});
