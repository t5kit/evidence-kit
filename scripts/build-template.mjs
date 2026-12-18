// 標準テンプレート templates/standard.xlsx を作る。
// テンプレートを変えたいときは、このスクリプトを直して `npm run build:template` を実行する。
//
// プレースホルダの決まり（docs/template.md も参照）
// - {{名前}} はその値に置き換わる
// - {{step.〜}} がある行は、手順の数だけ繰り返す。その行があるシートが「テストごとのシート」のひな形
// - {{list.〜}} がある行は、テストの数だけ繰り返す（表紙の一覧など）
// - {{step.screenshot}} のセルにはスクリーンショットを貼る。列幅に合わせて縮める
import ExcelJS from 'exceljs';

const FONT = 'Meiryo UI';
const HEADER_FILL = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFD9E1F2' } };
const LABEL_FILL = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF2F2F2' } };
const thin = { style: 'thin', color: { argb: 'FF808080' } };
const BORDER = { top: thin, left: thin, bottom: thin, right: thin };

const wb = new ExcelJS.Workbook();
wb.creator = 'evidence-kit';

/** 結合範囲のすべてのセルに同じ書式を付ける（左上のセルだけだと、右側の罫線が出ない） */
function styleRange(sheet, row, fromCol, toCol, options) {
  for (let c = fromCol; c <= toCol; c++) style(sheet.getCell(row, c), options);
}

function style(cell, { bold = false, fill, align = 'left', valign = 'middle', size = 10 } = {}) {
  cell.font = { name: FONT, size, bold };
  if (fill) cell.fill = fill;
  cell.border = BORDER;
  cell.alignment = { horizontal: align, vertical: valign, wrapText: true };
}

// ---- 表紙 -----------------------------------------------------------------
const cover = wb.addWorksheet('表紙', {
  pageSetup: { paperSize: 9, orientation: 'portrait', fitToPage: true, fitToWidth: 1, fitToHeight: 0, horizontalCentered: true },
});
cover.columns = [{ width: 6 }, { width: 40 }, { width: 24 }, { width: 10 }, { width: 10 }, { width: 24 }];

cover.mergeCells('A2:F2');
cover.getCell('A2').value = 'テスト結果報告書（証跡）';
cover.getCell('A2').font = { name: FONT, size: 18, bold: true };
cover.getCell('A2').alignment = { horizontal: 'center' };
cover.getRow(2).height = 32;

// 承認欄（右上）
const stamps = ['承認', '確認', '作成'];
stamps.forEach((label, i) => {
  const col = 4 + i; // D, E, F
  style(cover.getCell(4, col), { bold: true, fill: LABEL_FILL, align: 'center' });
  cover.getCell(4, col).value = label;
  style(cover.getCell(5, col), { align: 'center' });
});
cover.getColumn(6).width = 10;
cover.getRow(5).height = 48;

const info = [
  ['案件名', '{{project}}'],
  ['実施日', '{{date}}'],
  ['実施者', '{{tester}}'],
  ['実行開始', '{{startTime}}'],
  ['総合結果', '{{status}}'],
  ['件数', 'テスト {{total}} 件（OK {{passed}} / NG {{failed}} / スキップ {{skipped}}）'],
];
info.forEach(([label, value], i) => {
  const r = 7 + i;
  cover.mergeCells(r, 3, r, 6);
  styleRange(cover, r, 1, 2, { bold: true, fill: LABEL_FILL });
  styleRange(cover, r, 3, 6);
  cover.mergeCells(r, 1, r, 2);
  cover.getCell(r, 1).value = label;
  cover.getCell(r, 3).value = value;
  cover.getRow(r).height = 20;
});

const listHeader = 14;
['No', 'テスト名', 'ファイル', '結果', '手順数', '所要時間'].forEach((h, i) => {
  const c = cover.getCell(listHeader, i + 1);
  c.value = h;
  style(c, { bold: true, fill: HEADER_FILL, align: 'center' });
});
// テスト名はそのシートへのリンクになる（{{list.link}}）
['{{list.no}}', '{{list.link}}', '{{list.file}}', '{{list.status}}', '{{list.steps}}', '{{list.duration}}'].forEach((v, i) => {
  const c = cover.getCell(listHeader + 1, i + 1);
  c.value = v;
  style(c, { align: i === 0 || i === 3 || i === 4 ? 'center' : i === 5 ? 'right' : 'left', valign: 'top' });
});

// ---- テストごとのシートのひな形 -------------------------------------------------
const steps = wb.addWorksheet('手順', {
  pageSetup: { paperSize: 9, orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
});
steps.columns = [
  { width: 6 },  // No
  { width: 30 }, // 手順
  { width: 30 }, // 期待結果
  { width: 8 },  // 結果
  { width: 20 }, // 実行日時
  { width: 70 }, // 証跡（約 480px）
  { width: 30 }, // URL
  { width: 40 }, // エラー内容
];
const testInfo = [
  ['テスト名', '{{test.title}}'],
  ['ファイル', '{{test.file}}'],
  ['結果', '{{test.status}} {{test.retry}}'],
  ['実行日時', '{{test.startTime}}'],
  ['エラー内容', '{{test.error}}'],
];
testInfo.forEach(([label, value], i) => {
  const r = 1 + i;
  steps.mergeCells(r, 1, r, 2);
  steps.mergeCells(r, 3, r, 8);
  steps.getCell(r, 1).value = label;
  steps.getCell(r, 3).value = value;
  styleRange(steps, r, 1, 2, { bold: true, fill: LABEL_FILL });
  styleRange(steps, r, 3, 8, { valign: 'top' });
});

const header = 7;
['No', '手順', '期待結果', '結果', '実行日時', '証跡', 'URL', 'エラー内容'].forEach((h, i) => {
  const c = steps.getCell(header, i + 1);
  c.value = h;
  style(c, { bold: true, fill: HEADER_FILL, align: 'center' });
});
[
  '{{step.no}}',
  '{{step.title}}',
  '{{step.expected}}',
  '{{step.status}}',
  '{{step.time}}',
  '{{step.screenshot}}',
  '{{step.url}}',
  '{{step.error}}',
].forEach((v, i) => {
  const c = steps.getCell(header + 1, i + 1);
  c.value = v;
  style(c, { align: i === 0 || i === 3 ? 'center' : 'left', valign: 'top' });
});
steps.views = [{ state: 'frozen', ySplit: header }];
steps.pageSetup.printTitlesRow = `${header}:${header}`;

await wb.xlsx.writeFile(new URL('../templates/standard.xlsx', import.meta.url).pathname);
console.log('templates/standard.xlsx を作りました');
