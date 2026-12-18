import type ExcelJS from 'exceljs';
import type { RunEvidence, StepEvidence, TestEvidence, TestStatus } from '../model';
import { formatDateTime } from '../format';
import { makeSheetName } from './sheet-name';
import { fitSize, readImageSize } from './images';
import { fillRow, fillSheet, findRepeatRow, repeatRow, type Values } from './placeholders';
import { copySheet, loadTemplate } from './template';

/** 証跡画像の表示の高さの上限（ピクセル）。Excel の行の高さは 409pt（約 545px）まで。 */
const IMAGE_MAX_HEIGHT = 530;
const PX_TO_PT = 0.75;
/** Excel の列幅（文字数）をピクセルにする目安 */
const colWidthToPx = (width: number) => Math.floor(width * 7 + 5);

export interface WriteStats {
  images: number;
  imageBytes: number;
}

/** プロジェクト（ブラウザなど）が複数あるときは、名前の前にプロジェクト名を付けて区別する */
function displayTitle(test: TestEvidence, multiProject: boolean): string {
  const title = test.titlePath.join(' › ');
  return multiProject && test.projectName ? `[${test.projectName}] ${title}` : title;
}

function retryText(test: TestEvidence): string {
  if (test.retry === 0) return '';
  return test.status === 'OK' ? `（リトライ ${test.retry} 回目で成功）` : `（リトライ ${test.retry} 回）`;
}

function runValues(run: RunEvidence): Values {
  const count = (s: TestStatus) => run.tests.filter((t) => t.status === s).length;
  const failed = count('NG');
  return {
    project: run.project,
    tester: run.tester,
    date: formatDateTime(run.startTime).slice(0, 10),
    startTime: formatDateTime(run.startTime),
    status: failed > 0 ? 'NG' : 'OK',
    total: String(run.tests.length),
    passed: String(count('OK')),
    failed: String(failed),
    skipped: String(count('SKIP')),
  };
}

function testValues(test: TestEvidence, multiProject: boolean): Values {
  return {
    'test.title': displayTitle(test, multiProject),
    'test.file': `${test.file}:${test.line}`,
    'test.project': test.projectName,
    'test.status': test.status,
    'test.startTime': formatDateTime(test.startTime),
    'test.duration': `${(test.durationMs / 1000).toFixed(1)} 秒`,
    'test.retry': retryText(test),
    // 手順の行に NG が出ていれば、そちらに同じ内容があるので繰り返さない
    'test.error': test.steps.some((s) => s.status === 'NG') ? '（NG の手順を参照）' : test.error,
  };
}

function stepValues(step: StepEvidence): Values {
  return {
    'step.no': String(step.no),
    'step.title': step.title,
    'step.expected': step.expected,
    'step.status': step.status,
    'step.time': formatDateTime(step.startTime),
    'step.url': step.url,
    'step.error': step.error,
  };
}

class Writer {
  readonly stats: WriteStats = { images: 0, imageBytes: 0 };

  /** 表紙など、手順の行がないシート */
  constructor(
    private readonly workbook: ExcelJS.Workbook,
    private readonly multiProject: boolean,
  ) {}

  fillRunSheet(sheet: ExcelJS.Worksheet, run: RunEvidence, values: Values, sheetNames: string[]): void {
    const listRow = findRepeatRow(sheet, 'list');
    if (listRow) {
      repeatRow(sheet, listRow, run.tests.length);
      run.tests.forEach((test, i) => {
        const row = sheet.getRow(listRow + i);
        const sheetName = sheetNames[i];
        const title = displayTitle(test, this.multiProject);
        const link = (text: string) => ({ text, hyperlink: `#'${sheetName.replace(/'/g, "''")}'!A1` });
        fillRow(row, {
          ...values,
          'list.no': String(i + 1),
          'list.title': title,
          'list.file': test.file,
          'list.status': test.status,
          'list.retry': retryText(test),
          'list.steps': String(test.steps.length),
          'list.duration': `${(test.durationMs / 1000).toFixed(1)} 秒`,
        }, (cell, names) => {
          // {{list.link}} はテスト名、{{list.sheet}} はシート名を、そのシートへのリンクにする
          if (names.length !== 1 || (names[0] !== 'list.link' && names[0] !== 'list.sheet')) return false;
          cell.value = link(names[0] === 'list.link' ? title : sheetName);
          cell.style = { ...cell.style, font: { ...cell.style.font, color: { argb: 'FF0563C1' }, underline: true } };
          return true;
        });
      });
    }
    fillSheet(sheet, values);
  }

  /** テストごとのシート（ひな形を複製したもの） */
  fillTestSheet(sheet: ExcelJS.Worksheet, test: TestEvidence, values: Values): void {
    const stepRow = findRepeatRow(sheet, 'step')!;
    repeatRow(sheet, stepRow, test.steps.length);
    test.steps.forEach((step, i) => {
      const row = sheet.getRow(stepRow + i);
      fillRow(row, { ...values, ...stepValues(step) }, (cell, names) => {
        if (!names.includes('step.screenshot')) return false;
        cell.value = null;
        this.placeImage(sheet, row, cell, step.screenshot);
        return true;
      });
    });
    fillSheet(sheet, { ...values, ...testValues(test, this.multiProject) });
  }

  private placeImage(sheet: ExcelJS.Worksheet, row: ExcelJS.Row, cell: ExcelJS.Cell, image: Buffer | undefined): void {
    const size = image ? readImageSize(image) : undefined;
    if (!image || !size) {
      cell.value = '（スクリーンショットなし）';
      return;
    }
    const col = Number(cell.col);
    const maxWidth = colWidthToPx(sheet.getColumn(col).width ?? 10) - 4;
    // 画像データは原寸のまま入れ、表示だけセルに合わせて縮める（拡大すれば細部が読める）
    const shown = fitSize(size, maxWidth, IMAGE_MAX_HEIGHT);
    const id = this.workbook.addImage({ buffer: image as any, extension: size.type });
    sheet.addImage(id, { tl: { col: col - 1, row: row.number - 1 }, ext: shown, editAs: 'oneCell' });
    row.height = Math.max(row.height ?? 0, shown.height * PX_TO_PT + 4);
    this.stats.images++;
    this.stats.imageBytes += image.length;
  }
}

export async function buildWorkbook(
  run: RunEvidence,
  templateFile?: string,
): Promise<{ workbook: ExcelJS.Workbook; stats: WriteStats }> {
  const workbook = await loadTemplate(templateFile);
  workbook.creator = 'evidence-kit';
  workbook.created = run.startTime;

  const sheets = [...workbook.worksheets];
  const stepTemplate = sheets.find((s) => findRepeatRow(s, 'step'));
  if (!stepTemplate) {
    throw new Error('evidence-kit: テンプレートに {{step.〜}} のある行がありません（テストごとのシートのひな形が必要です）');
  }

  const multiProject = new Set(run.tests.map((t) => t.projectName)).size > 1;
  const writer = new Writer(workbook, multiProject);
  const values = runValues(run);

  // シート名を先に決める（表紙の一覧からリンクするため）
  const used = new Set(sheets.filter((s) => s !== stepTemplate).map((s) => s.name.toLowerCase()));
  const names = run.tests.map((t, i) => {
    const project = multiProject && t.projectName ? `${t.projectName}_` : '';
    return makeSheetName(`${String(i + 1).padStart(2, '0')}_${project}${t.title}`, used);
  });

  for (const sheet of sheets) {
    if (sheet !== stepTemplate) writer.fillRunSheet(sheet, run, values, names);
  }
  run.tests.forEach((test, i) => {
    writer.fillTestSheet(copySheet(workbook, stepTemplate, names[i]), test, values);
  });
  workbook.removeWorksheet(stepTemplate.id);

  return { workbook, stats: writer.stats };
}

export async function writeWorkbook(run: RunEvidence, file: string, templateFile?: string): Promise<WriteStats> {
  const { workbook, stats } = await buildWorkbook(run, templateFile);
  await workbook.xlsx.writeFile(file);
  return stats;
}
