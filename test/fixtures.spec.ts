import { expect } from '@playwright/test';
import { test as evidenceTest } from '../src/fixtures';
import { STEP_META_ATTACHMENT, type StepMeta } from '../src/protocol';

// 利用者が自分のフィクスチャを足した test でも、証跡が残ることを確かめる
const test = evidenceTest.extend<{ greeting: string }>({
  greeting: async ({}, use) => use('こんにちは'),
});

function metas(): StepMeta[] {
  return test
    .info()
    .attachments.filter((a) => a.name === STEP_META_ATTACHMENT)
    .map((a) => JSON.parse(a.body!.toString()));
}

test('extend() した test でも、期待結果・URL・スクショが残る', async ({ page, greeting }) => {
  await test.step('表示する', async () => {
    await page.setContent(`<h1>${greeting}</h1>`);
  }, { expected: '挨拶が表示される' });

  const [meta] = metas();
  expect(meta).toMatchObject({ index: 0, title: '表示する', expected: '挨拶が表示される', url: 'about:blank' });
  expect(test.info().attachments.find((a) => a.name === meta.screenshot)?.contentType).toBe('image/jpeg');
});

test('ネストしたステップは証跡にならない', async ({ page }) => {
  await test.step('外', async () => {
    await test.step('中', async () => {
      await page.setContent('<p>nested</p>');
    });
  });
  expect(metas().map((m) => m.title)).toEqual(['外']);
});

test('失敗したステップも、失敗した時点の画面を残してエラーを返す', async ({ page }) => {
  const error = await test
    .step('失敗する', async () => {
      await page.setContent('<p>before failure</p>');
      throw new Error('わざと失敗');
    })
    .catch((e: Error) => e);
  expect(error).toBeInstanceOf(Error);
  expect((error as Error).message).toBe('わざと失敗');
  expect(metas().map((m) => [m.title, Boolean(m.screenshot)])).toEqual([['失敗する', true]]);
});

test('page を使わないテストでは、スクショなしで記録する', async () => {
  await test.step('計算する', async () => {
    expect(1 + 1).toBe(2);
  });
  expect(metas()).toEqual([{ index: 0, title: '計算する' }]);
});

test('スクショの撮影に一度失敗しても、撮り直して残す', async ({ page }) => {
  // 画面の移動の途中などで撮影が失敗する状況を、1 回目だけ失敗させてまねる
  const original = page.screenshot.bind(page);
  let calls = 0;
  page.screenshot = (async (options?: Parameters<typeof original>[0]) => {
    calls++;
    if (calls === 1) throw new Error('Unable to capture screenshot');
    return original(options);
  }) as typeof page.screenshot;

  await test.step('表示する', async () => {
    await page.setContent('<h1>retry</h1>');
  });
  expect(calls).toBe(2);
  const [meta] = metas();
  expect(test.info().attachments.find((a) => a.name === meta.screenshot)?.contentType).toBe('image/jpeg');
});

test('撮り直しても撮れないときは、スクショなしで URL だけ残す', async ({ page }) => {
  let calls = 0;
  page.screenshot = (async () => {
    calls++;
    throw new Error('Unable to capture screenshot');
  }) as typeof page.screenshot;

  await test.step('表示する', async () => {
    await page.setContent('<h1>no image</h1>');
  });
  expect(calls).toBe(3);
  expect(metas()).toEqual([{ index: 0, title: '表示する', url: 'about:blank' }]);
});
