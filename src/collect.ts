import path from 'node:path';
import type { TestCase, TestResult, TestStep } from '@playwright/test/reporter';
import type { StepEvidence, TestEvidence, TestStatus } from './model';
import { stripAnsi } from './format';
import { STEP_META_ATTACHMENT, type StepMeta } from './protocol';

function toTestStatus(result: TestResult): TestStatus {
  if (result.status === 'passed') return 'OK';
  if (result.status === 'skipped') return 'SKIP';
  return 'NG';
}

function errorText(error: { message?: string; value?: string } | undefined): string | undefined {
  const text = error?.message ?? error?.value;
  if (!text) return undefined;
  // 証跡には要点だけ残す。Playwright の詳しい呼び出しログ（Call log）は省く。
  return stripAnsi(text).split(/\n\s*Call log:/)[0].trim();
}

/** 証跡の行にするステップ。MVP では一番外側の test.step() だけ。 */
function evidenceSteps(result: TestResult): TestStep[] {
  return result.steps.filter((s) => s.category === 'test.step');
}

/** evidence-kit の test.step() が添付した手順の情報を、添付した順に取り出す */
function stepMetas(result: TestResult): { meta: StepMeta; screenshot?: Buffer }[] {
  const byName = new Map(result.attachments.map((a) => [a.name, a]));
  return result.attachments
    .filter((a) => a.name === STEP_META_ATTACHMENT && a.body)
    .map((a) => {
      const meta = JSON.parse(a.body!.toString('utf-8')) as StepMeta;
      const shot = meta.screenshot ? byName.get(meta.screenshot) : undefined;
      return { meta, screenshot: shot?.body };
    })
    .sort((a, b) => a.meta.index - b.meta.index);
}

export function collectTest(test: TestCase, result: TestResult, rootDir: string): TestEvidence {
  // 手順の情報は、同じタイトルの手順に順番に対応させる。
  // 素の @playwright/test の test.step() が混ざっていても、ずれないようにするため。
  const metas = stepMetas(result);
  let next = 0;
  const steps: StepEvidence[] = evidenceSteps(result).map((step, i) => {
    const found = metas[next]?.meta.title === step.title ? metas[next++] : undefined;
    return {
      no: i + 1,
      title: step.title,
      expected: found?.meta.expected,
      status: step.error ? 'NG' : 'OK',
      startTime: step.startTime,
      durationMs: step.duration,
      url: found?.meta.url,
      error: errorText(step.error),
      screenshot: found?.screenshot,
    };
  });

  // titlePath() = ['', プロジェクト名, ファイル名, ...describe, テスト名]
  const titlePath = test.titlePath().slice(3);

  return {
    title: test.title,
    titlePath,
    file: path.relative(rootDir, test.location.file).split(path.sep).join('/'),
    line: test.location.line,
    projectName: test.parent.project()?.name ?? '',
    status: toTestStatus(result),
    retry: result.retry,
    startTime: result.startTime,
    durationMs: result.duration,
    steps,
    error: errorText(result.error),
  };
}
