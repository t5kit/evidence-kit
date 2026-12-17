import { test, expect } from '@playwright/test';
import ExcelJS from 'exceljs';
import { buildWorkbook } from '../src/excel/workbook';
import type { RunEvidence, TestEvidence } from '../src/model';

const at = new Date(2026, 11, 18, 10, 0, 1);

function makeTest(title: string, statuses: ('OK' | 'NG')[]): TestEvidence {
  return {
    title,
    titlePath: [title],
    file: 'tests/a.spec.ts',
    line: 1,
    projectName: '',
    status: statuses.includes('NG') ? 'NG' : 'OK',
    retry: 0,
    startTime: at,
    durationMs: 1000,
    steps: statuses.map((status, i) => ({
      no: i + 1,
      title: `手順${i + 1}`,
      expected: `期待${i + 1}`,
      status,
      startTime: at,
      durationMs: 10,
      error: status === 'NG' ? 'エラー' : undefined,
    })),
  };
}

const run: RunEvidence = {
  project: '案件A',
  tester: '実施者A',
  startTime: at,
  tests: [makeTest('テスト1', ['OK', 'OK']), makeTest('テスト2', ['OK', 'NG', 'OK'])],
};

function texts(sheet: ExcelJS.Worksheet): string[][] {
  const out: string[][] = [];
  sheet.eachRow((row) => out.push((row.values as unknown[]).slice(1).map((v: any) => String(v?.text ?? v ?? ''))));
  return out;
}

test('標準テンプレート: 表紙 + テストごとのシートができ、プレースホルダが残らない', async () => {
  const { workbook } = await buildWorkbook(run);
  expect(workbook.worksheets.map((s) => s.name)).toEqual(['表紙', '01_テスト1', '02_テスト2']);
  for (const sheet of workbook.worksheets) {
    expect(texts(sheet).flat().join('\n')).not.toContain('{{');
  }
  const cover = texts(workbook.getWorksheet('表紙')!).flat();
  expect(cover).toContain('案件A');
  expect(cover).toContain('2026-12-18');
  expect(cover).toContain('02_テスト2');

  const rows = texts(workbook.getWorksheet('02_テスト2')!);
  const stepRows = rows.filter((r) => /^手順\d/.test(r[1] ?? ''));
  expect(stepRows.map((r) => [r[0], r[1], r[2], r[3]])).toEqual([
    ['1', '手順1', '期待1', 'OK'],
    ['2', '手順2', '期待2', 'NG'],
    ['3', '手順3', '期待3', 'OK'],
  ]);
});

test('自作テンプレート: 手順の行の下にある行は、手順の数だけ下にずれる', async () => {
  const tpl = new ExcelJS.Workbook();
  const cover = tpl.addWorksheet('かがみ');
  cover.getCell('A1').value = '{{project}} / {{tester}}';
  cover.getCell('A3').value = '{{list.no}}';
  cover.getCell('B3').value = '{{list.title}}';
  cover.getCell('A4').value = '以上';
  const steps = tpl.addWorksheet('ひな形');
  steps.getCell('A1').value = '{{test.title}}';
  steps.getCell('A2').value = '{{step.no}}';
  steps.getCell('B2').value = '{{step.title}}';
  steps.getCell('A3').value = '確認印';
  const file = test.info().outputPath('template.xlsx');
  await tpl.xlsx.writeFile(file);

  const { workbook } = await buildWorkbook(run, file);
  expect(workbook.worksheets.map((s) => s.name)).toEqual(['かがみ', '01_テスト1', '02_テスト2']);
  expect(texts(workbook.getWorksheet('かがみ')!)).toEqual([['案件A / 実施者A'], ['1', 'テスト1'], ['2', 'テスト2'], ['以上']]);
  expect(texts(workbook.getWorksheet('02_テスト2')!)).toEqual([
    ['テスト2'],
    ['1', '手順1'],
    ['2', '手順2'],
    ['3', '手順3'],
    ['確認印'],
  ]);
});

test('手順の行がないテンプレートはエラーにする', async () => {
  const tpl = new ExcelJS.Workbook();
  tpl.addWorksheet('表紙').getCell('A1').value = '{{project}}';
  const file = test.info().outputPath('no-step.xlsx');
  await tpl.xlsx.writeFile(file);
  await expect(buildWorkbook(run, file)).rejects.toThrow('{{step.');
});

test('スキップしたテスト（手順 0 件）でも出力できる', async () => {
  const skipped: TestEvidence = { ...makeTest('スキップ', []), status: 'SKIP' };
  const { workbook } = await buildWorkbook({ ...run, tests: [skipped] });
  const rows = texts(workbook.getWorksheet('01_スキップ')!);
  expect(rows.flat().join('\n')).not.toContain('{{');
  expect(rows.flat()).toContain('SKIP');
});

test('プロジェクトが複数あるときは、シート名と一覧にプロジェクト名を付ける', async () => {
  const a = { ...makeTest('ログイン', ['OK']), projectName: 'chromium' };
  const b = { ...makeTest('ログイン', ['OK']), projectName: 'firefox' };
  const { workbook } = await buildWorkbook({ ...run, tests: [a, b] });
  expect(workbook.worksheets.map((s) => s.name)).toEqual(['表紙', '01_chromium_ログイン', '02_firefox_ログイン']);
  expect(texts(workbook.getWorksheet('表紙')!).flat()).toContain('[firefox] ログイン');
});

test('リトライで成功したテストは、そのことを書く', async () => {
  const flaky = { ...makeTest('不安定', ['OK']), retry: 1 };
  const { workbook } = await buildWorkbook({ ...run, tests: [flaky] });
  expect(texts(workbook.getWorksheet('01_不安定')!).flat()).toContain('OK （リトライ 1 回目で成功）');
});
