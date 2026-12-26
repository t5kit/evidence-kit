import { AsyncLocalStorage } from 'node:async_hooks';
import {
  test as base,
  expect,
  type Fixtures,
  type Page,
  type PlaywrightTestArgs,
  type PlaywrightTestOptions,
  type PlaywrightWorkerArgs,
  type PlaywrightWorkerOptions,
  type TestType,
} from '@playwright/test';
import { SCREENSHOT_ATTACHMENT, STEP_META_ATTACHMENT, type StepMeta } from './protocol';

/** スクショの撮り方。playwright.config.ts の use で変えられる。 */
export interface EvidenceScreenshotOptions {
  /** ページ全体を撮るか。既定 false（表示されている範囲だけ） */
  fullPage?: boolean;
  /** JPEG の画質（0〜100）。既定 80 */
  quality?: number;
}

type BaseStep = TestType<{}, {}>['step'];
type BaseStepOptions = NonNullable<Parameters<BaseStep>[2]>;
type BaseStepBodyArgs = Parameters<Parameters<BaseStep>[1]>;

export type EvidenceStepOptions = BaseStepOptions & {
  /** 期待結果。証跡の「期待結果」欄に出る */
  expected?: string;
};

export interface EvidenceStep {
  <T>(title: string, body: (...args: BaseStepBodyArgs) => T | Promise<T>, options?: EvidenceStepOptions): Promise<T>;
}

type KeyValue = { [key: string]: any };

/** evidence-kit の test。test.step() の 3 番目の引数で expected を渡せる。extend() しても同じ。 */
export type EvidenceTestType<T extends KeyValue, W extends KeyValue> = {
  step: EvidenceStep;
  extend<T2 extends KeyValue, W2 extends KeyValue = {}>(
    fixtures: Fixtures<T2, W2, T, W>,
  ): EvidenceTestType<T & T2, W & W2>;
} & TestType<T, W>;

export interface EvidenceFixtures {
  /** スクショの撮り方（use: { evidenceScreenshot: { fullPage: true } } のように指定） */
  evidenceScreenshot: EvidenceScreenshotOptions;
}

// --- ワーカー内の状態 -------------------------------------------------------

/** いま実行中のテストの page。ワーカーは同時に 1 テストしか動かさない。 */
let currentPage: Page | undefined;
let currentScreenshot: Required<EvidenceScreenshotOptions> = { fullPage: false, quality: 80 };
/** テストごとの証跡ステップの通し番号 */
const stepCounters = new WeakMap<object, number>();
/** 証跡ステップの中にいるか（ネストしたステップはスクショを撮らない） */
const insideEvidenceStep = new AsyncLocalStorage<boolean>();

const CAPTURE_TIMEOUT = 5000;
/** 画面の移動の直後は、読み込みが落ち着くまでこの時間だけ待つ */
const SETTLE_TIMEOUT = 2000;
/** 撮影に失敗したときに撮り直す回数（最初の 1 回を含む） */
const CAPTURE_ATTEMPTS = 3;
const RETRY_DELAY = 200;

async function settle(page: Page): Promise<void> {
  // 待ちきれなくても撮影は試すので、ここでの失敗は無視する
  await page.waitForLoadState('domcontentloaded', { timeout: SETTLE_TIMEOUT }).catch(() => {});
}

async function capture(title: string): Promise<{ url?: string; image?: Buffer }> {
  const page = currentPage;
  if (!page || page.isClosed()) return {};
  let url = page.url();
  let lastError: unknown;
  for (let attempt = 1; attempt <= CAPTURE_ATTEMPTS && !page.isClosed(); attempt++) {
    // ボタンを押して画面が移動する手順では、移動の途中だと撮れないことがある
    await settle(page);
    url = page.url();
    try {
      const image = await page.screenshot({
        type: 'jpeg',
        quality: currentScreenshot.quality,
        fullPage: currentScreenshot.fullPage,
        timeout: CAPTURE_TIMEOUT,
      });
      return { url, image };
    } catch (error) {
      lastError = error;
      // 応答しないページは撮り直しても時間がかかるだけなので、あきらめる
      if ((error as Error)?.name === 'TimeoutError') break;
      if (attempt < CAPTURE_ATTEMPTS) await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY));
    }
  }
  // ページが閉じた、応答しないなど。証跡はスクショなしで残し、理由を知らせる
  if (!page.isClosed()) {
    const reason = String((lastError as Error)?.message ?? lastError).split('\n')[0];
    console.warn(`evidence-kit: 手順「${title}」のスクリーンショットを撮れませんでした: ${reason}`);
  }
  return { url };
}

async function record(title: string, expected: string | undefined): Promise<void> {
  const info = base.info();
  const index = stepCounters.get(info) ?? 0;
  stepCounters.set(info, index + 1);

  const { url, image } = await capture(title);
  const meta: StepMeta = { index, title, expected, url };
  if (image) {
    meta.screenshot = `${SCREENSHOT_ATTACHMENT}-${index}`;
    await info.attach(meta.screenshot, { body: image, contentType: 'image/jpeg' });
  }
  await info.attach(STEP_META_ATTACHMENT, { body: JSON.stringify(meta), contentType: 'application/json' });
}

/** 呼び出し元（利用者のテストコード）の位置。包んだせいでレポートの位置がずれないようにする。 */
function callerLocation(): BaseStepOptions['location'] {
  const holder: { stack?: string } = {};
  Error.captureStackTrace(holder, callerLocation);
  const lines = (holder.stack ?? '').split('\n').slice(1);
  // 0: evidenceStep 本体, 1: 呼び出し元
  const m = lines[1]?.match(/\(?((?:file:\/\/)?[^()\s]+):(\d+):(\d+)\)?\s*$/);
  if (!m) return undefined;
  const file = m[1].startsWith('file://') ? new URL(m[1]).pathname : m[1];
  return { file, line: Number(m[2]), column: Number(m[3]) };
}

function wrapStep(original: BaseStep): BaseStep {
  const step = function evidenceStep<T>(
    title: string,
    body: (...args: BaseStepBodyArgs) => T | Promise<T>,
    options: EvidenceStepOptions = {},
  ): Promise<T> {
    const { expected, ...pwOptions } = options;
    if (!pwOptions.location) pwOptions.location = callerLocation();

    // ネストしたステップは普通の test.step() として動かす（MVP では一番外側だけが証跡の行）
    if (insideEvidenceStep.getStore()) return original(title, body, pwOptions);

    return original(
      title,
      (...args: BaseStepBodyArgs) =>
        insideEvidenceStep.run(true, async () => {
          let result: T;
          try {
            result = await body(...args);
          } catch (error) {
            // 失敗した時点の画面を残してから、エラーをそのまま返す
            await insideEvidenceStep.run(false, () => record(title, expected));
            throw error;
          }
          await record(title, expected);
          return result;
        }),
      pwOptions,
    );
  };
  return Object.assign(step, { skip: original.skip }) as BaseStep;
}

/** test.step を包み、extend() で作った test にも同じ処理が付くようにする */
function withEvidence<T extends TestType<any, any>>(t: T): T {
  const originalStep = t.step;
  const originalExtend = t.extend;
  t.step = wrapStep(originalStep);
  (t as any).extend = (fixtures: any) => withEvidence(originalExtend.call(t, fixtures));
  return t;
}

const extended = base.extend<EvidenceFixtures>({
  evidenceScreenshot: [{ fullPage: false, quality: 80 }, { option: true }],
  // page を使うテストだけ、その page をスクショ用に覚えておく
  page: async ({ page, evidenceScreenshot }, use) => {
    currentPage = page;
    currentScreenshot = { fullPage: false, quality: 80, ...evidenceScreenshot };
    try {
      await use(page);
    } finally {
      currentPage = undefined;
    }
  },
});

export const test = withEvidence(extended) as unknown as EvidenceTestType<
  PlaywrightTestArgs & PlaywrightTestOptions & EvidenceFixtures,
  PlaywrightWorkerArgs & PlaywrightWorkerOptions
>;
export { expect };
