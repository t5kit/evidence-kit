import ExcelJS from 'exceljs';
import type { RunEvidence, TestEvidence } from '../model';
import { formatDateTime } from '../format';
import { makeSheetName } from './sheet-name';
import { fitSize, readImageSize } from './images';

/** 証跡画像の表示サイズの上限（ピクセル）。Excel の行の高さは 409pt（約 545px）まで。 */
const IMAGE_MAX_WIDTH = 480;
const IMAGE_MAX_HEIGHT = 530;
const PX_TO_PT = 0.75;
const SCREENSHOT_COL = 6;

const HEADER_FILL: ExcelJS.Fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFD9E1F2' } };
const NG_FONT: Partial<ExcelJS.Font> = { color: { argb: 'FFC00000' }, bold: true };
const THIN: Partial<ExcelJS.Borders> = {
  top: { style: 'thin' },
  left: { style: 'thin' },
  bottom: { style: 'thin' },
  right: { style: 'thin' },
};

const COLUMNS = [
  { header: 'No', width: 6 },
  { header: '手順', width: 30 },
  { header: '期待結果', width: 30 },
  { header: '結果', width: 8 },
  { header: '実行日時', width: 20 },
  // 480px の画像が収まる幅（Excel の幅の単位は約 7px）
  { header: '証跡', width: 70 },
  { header: 'URL', width: 30 },
  { header: 'エラー内容', width: 40 },
];

function writeTestSheet(workbook: ExcelJS.Workbook, sheet: ExcelJS.Worksheet, test: TestEvidence, stats: WriteStats): void {
  COLUMNS.forEach((c, i) => (sheet.getColumn(i + 1).width = c.width));

  const info: [string, string][] = [
    ['テスト名', test.titlePath.join(' › ')],
    ['ファイル', `${test.file}:${test.line}`],
    ['結果', test.status],
    ['実行日時', formatDateTime(test.startTime)],
  ];
  if (test.retry > 0) info.push(['リトライ', `${test.retry} 回`]);
  if (test.error && test.steps.every((s) => s.status === 'OK')) info.push(['エラー内容', test.error]);

  for (const [label, value] of info) {
    // 見出しは No と手順の列をまとめた幅、値は残りの列をまとめた幅に書く
    const row = sheet.addRow([label, '', value]);
    sheet.mergeCells(row.number, 1, row.number, 2);
    sheet.mergeCells(row.number, 3, row.number, COLUMNS.length);
    row.getCell(1).font = { bold: true };
    row.getCell(3).alignment = { vertical: 'top', wrapText: true };
    if (label === '結果' && value === 'NG') row.getCell(3).font = NG_FONT;
  }
  sheet.addRow([]);

  const header = sheet.addRow(COLUMNS.map((c) => c.header));
  header.eachCell((cell) => {
    cell.font = { bold: true };
    cell.fill = HEADER_FILL;
    cell.border = THIN;
    cell.alignment = { vertical: 'middle', horizontal: 'center' };
  });
  sheet.views = [{ state: 'frozen', ySplit: header.number }];

  for (const step of test.steps) {
    const row = sheet.addRow([
      step.no,
      step.title,
      step.expected ?? '',
      step.status,
      formatDateTime(step.startTime),
      '',
      step.url ?? '',
      step.error ?? '',
    ]);
    row.eachCell({ includeEmpty: true }, (cell) => {
      cell.border = THIN;
      cell.alignment = { vertical: 'top', wrapText: true };
    });
    row.getCell(1).alignment = { vertical: 'top', horizontal: 'center' };
    row.getCell(4).alignment = { vertical: 'top', horizontal: 'center' };
    if (step.status === 'NG') row.getCell(4).font = NG_FONT;
    placeScreenshot(workbook, sheet, row, step.screenshot, stats);
  }
}

function placeScreenshot(
  workbook: ExcelJS.Workbook,
  sheet: ExcelJS.Worksheet,
  row: ExcelJS.Row,
  image: Buffer | undefined,
  stats: WriteStats,
): void {
  const size = image ? readImageSize(image) : undefined;
  if (!image || !size) {
    row.getCell(SCREENSHOT_COL).value = '（スクリーンショットなし）';
    return;
  }
  // 画像データは原寸のまま入れ、表示だけセル幅に合わせて縮める（拡大すれば細部が読める）
  const shown = fitSize(size, IMAGE_MAX_WIDTH, IMAGE_MAX_HEIGHT);
  const id = workbook.addImage({ buffer: image as any, extension: size.type });
  sheet.addImage(id, {
    tl: { col: SCREENSHOT_COL - 1, row: row.number - 1 },
    ext: shown,
    editAs: 'oneCell',
  });
  row.height = Math.max(row.height ?? 0, shown.height * PX_TO_PT + 4);
  stats.images++;
  stats.imageBytes += image.length;
}

export interface WriteStats {
  images: number;
  imageBytes: number;
}

export function buildWorkbook(run: RunEvidence): { workbook: ExcelJS.Workbook; stats: WriteStats } {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'evidence-kit';
  workbook.created = run.startTime;
  const stats: WriteStats = { images: 0, imageBytes: 0 };

  const used = new Set<string>();
  run.tests.forEach((test, i) => {
    const name = makeSheetName(`${String(i + 1).padStart(2, '0')}_${test.title}`, used);
    writeTestSheet(workbook, workbook.addWorksheet(name), test, stats);
  });
  return { workbook, stats };
}

export async function writeWorkbook(run: RunEvidence, file: string): Promise<WriteStats> {
  const { workbook, stats } = buildWorkbook(run);
  await workbook.xlsx.writeFile(file);
  return stats;
}
