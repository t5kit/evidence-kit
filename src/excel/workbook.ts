import ExcelJS from 'exceljs';
import type { RunEvidence, TestEvidence } from '../model';
import { formatDateTime } from '../format';
import { makeSheetName } from './sheet-name';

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
  { header: '手順', width: 36 },
  { header: '期待結果', width: 36 },
  { header: '結果', width: 8 },
  { header: '実行日時', width: 20 },
  { header: 'URL', width: 30 },
  { header: 'エラー内容', width: 40 },
  { header: '証跡', width: 20 },
];

function writeTestSheet(sheet: ExcelJS.Worksheet, test: TestEvidence): void {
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
    const row = sheet.addRow([label, value]);
    row.getCell(1).font = { bold: true };
    sheet.mergeCells(row.number, 2, row.number, COLUMNS.length);
    if (label === '結果' && value === 'NG') row.getCell(2).font = NG_FONT;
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
      step.url ?? '',
      step.error ?? '',
      '',
    ]);
    row.eachCell({ includeEmpty: true }, (cell) => {
      cell.border = THIN;
      cell.alignment = { vertical: 'top', wrapText: true };
    });
    row.getCell(1).alignment = { vertical: 'top', horizontal: 'center' };
    row.getCell(4).alignment = { vertical: 'top', horizontal: 'center' };
    if (step.status === 'NG') row.getCell(4).font = NG_FONT;
  }
}

export function buildWorkbook(run: RunEvidence): ExcelJS.Workbook {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'evidence-kit';
  workbook.created = run.startTime;

  const used = new Set<string>();
  run.tests.forEach((test, i) => {
    const name = makeSheetName(`${String(i + 1).padStart(2, '0')}_${test.title}`, used);
    writeTestSheet(workbook.addWorksheet(name), test);
  });
  return workbook;
}

export async function writeWorkbook(run: RunEvidence, file: string): Promise<void> {
  await buildWorkbook(run).xlsx.writeFile(file);
}
