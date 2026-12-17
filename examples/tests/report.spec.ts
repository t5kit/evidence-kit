import fs from 'node:fs/promises';
import { test, expect } from './fixtures';

test('顧客一覧帳票を表示して CSV をダウンロードする', async ({ page }) => {
  await test.step('帳票画面を開く', async () => {
    await page.getByRole('link', { name: '帳票', exact: true }).click();
  }, { expected: '顧客一覧帳票が表示される' });

  await test.step('帳票の件数と一覧を確認する', async () => {
    await expect(page.locator('h1')).toHaveText('顧客一覧帳票');
    await expect(page.locator('tbody tr').first()).toContainText('C0001');
  }, { expected: '件数と顧客の一覧が表示される' });

  await test.step('CSV をダウンロードする', async () => {
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('link', { name: 'CSV ダウンロード' }).click(),
    ]);
    expect(download.suggestedFilename()).toBe('customers.csv');
    const csv = await fs.readFile(await download.path(), 'utf-8');
    expect(csv.split('\r\n')[0]).toBe('\uFEFF顧客番号,氏名,メールアドレス,区分');
    // 証跡には、ダウンロードした CSV の中身も添付として残せる（Excel には入らない）
    await test.info().attach('customers.csv', { body: csv, contentType: 'text/csv' });
  }, { expected: 'customers.csv がダウンロードでき、見出し行が正しい' });
});
