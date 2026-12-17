import path from 'node:path';
import type { TestCase, TestResult, TestStep } from '@playwright/test/reporter';
import type { StepEvidence, TestEvidence, TestStatus } from './model';
import { stripAnsi } from './format';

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

export function collectTest(test: TestCase, result: TestResult, rootDir: string): TestEvidence {
  const steps: StepEvidence[] = evidenceSteps(result).map((step, i) => ({
    no: i + 1,
    title: step.title,
    status: step.error ? 'NG' : 'OK',
    startTime: step.startTime,
    durationMs: step.duration,
    error: errorText(step.error),
  }));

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
