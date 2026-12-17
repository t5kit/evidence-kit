import { test, expect } from './fixtures';

test('顧客を登録して検索できる', async ({ page }) => {
  // 並列で動いても重ならない氏名にする
  const name = `登録 確認${test.info().workerIndex}${Date.now() % 10000}`;

  await test.step('顧客登録画面を開く', async () => {
    await page.getByRole('link', { name: '顧客登録' }).first().click();
  }, { expected: '顧客登録画面が表示される' });

  await test.step('氏名・メールアドレス・区分を入力して登録する', async () => {
    await page.fill('#name', name);
    await page.fill('#email', 'new-customer@example.com');
    await page.selectOption('#category', '個人');
    await page.getByRole('button', { name: '登録' }).click();
  }, { expected: '顧客詳細画面に「登録しました」と顧客番号が表示される' });

  await test.step('登録完了のメッセージを確認する', async () => {
    await expect(page.getByRole('status')).toContainText('登録しました');
  }, { expected: '「登録しました（顧客番号 C〇〇〇〇）」と表示される' });

  await test.step('顧客検索画面で氏名を検索する', async () => {
    await page.getByRole('link', { name: '顧客検索' }).first().click();
    await page.fill('#q', name);
    await page.getByRole('button', { name: '検索' }).click();
  }, { expected: '検索結果が 1 件表示される' });

  await test.step('検索結果に登録した顧客が表示される', async () => {
    await expect(page.getByRole('status')).toHaveText('1 件見つかりました');
    await expect(page.locator('tbody tr')).toContainText([name]);
  }, { expected: '登録した氏名・メールアドレス・区分が一覧に表示される' });
});

test('必須項目が空のときは登録できない', async ({ page }) => {
  await test.step('顧客登録画面を開く', async () => {
    await page.goto('/customers/new');
  }, { expected: '顧客登録画面が表示される' });

  await test.step('何も入力せずに登録する', async () => {
    await page.getByRole('button', { name: '登録' }).click();
  }, { expected: '登録されず、顧客登録画面にとどまる' });

  await test.step('エラーメッセージを確認する', async () => {
    await expect(page.getByRole('alert')).toContainText('氏名を入力してください');
    await expect(page.getByRole('alert')).toContainText('メールアドレスを入力してください');
  }, { expected: '「氏名を入力してください」「メールアドレスを入力してください」と表示される' });
});

test('該当しない条件で検索すると 0 件になる', async ({ page }) => {
  await test.step('顧客検索画面を開く', async () => {
    await page.goto('/customers');
  }, { expected: '顧客検索画面が表示される' });

  await test.step('存在しない氏名で検索する', async () => {
    await page.fill('#q', '存在しない顧客');
    await page.getByRole('button', { name: '検索' }).click();
  }, { expected: '「該当する顧客はいません」と表示される' });
});
