import type ExcelJS from 'exceljs';

/** {{name}} または {{ name.sub }} */
const PLACEHOLDER = /\{\{\s*([A-Za-z][\w.]*)\s*\}\}/g;

export type Values = Record<string, string | undefined>;

/** 文字列の中の {{name}} を置き換える。知らない名前はそのまま残す（書き間違いに気づけるように）。 */
export function fillText(text: string, values: Values): string {
  return text.replace(PLACEHOLDER, (whole, name: string) => (name in values ? (values[name] ?? '') : whole));
}

/** 文字列の中のプレースホルダ名の一覧 */
export function placeholderNames(text: string): string[] {
  return Array.from(text.matchAll(PLACEHOLDER), (m) => m[1]);
}

function cellText(cell: ExcelJS.Cell): string | undefined {
  return typeof cell.value === 'string' ? cell.value : undefined;
}

/** 行の中に "prefix." で始まるプレースホルダがあるか */
export function rowHasPrefix(row: ExcelJS.Row, prefix: string): boolean {
  let found = false;
  row.eachCell((cell) => {
    const text = cellText(cell);
    if (text && placeholderNames(text).some((n) => n.startsWith(`${prefix}.`))) found = true;
  });
  return found;
}

/** "prefix." のプレースホルダを含む最初の行の番号 */
export function findRepeatRow(sheet: ExcelJS.Worksheet, prefix: string): number | undefined {
  for (let r = 1; r <= sheet.rowCount; r++) {
    if (rowHasPrefix(sheet.getRow(r), prefix)) return r;
  }
  return undefined;
}

export interface CellHook {
  /** 置き換えの前に呼ばれる。true を返したセルは置き換えない */
  (cell: ExcelJS.Cell, names: string[]): boolean | void;
}

/** 1 行の中のプレースホルダを置き換える */
export function fillRow(row: ExcelJS.Row, values: Values, hook?: CellHook): void {
  row.eachCell((cell) => fillCell(cell, values, hook));
}

/** シート全体のプレースホルダを置き換える（結合セルは左上のセルだけ） */
export function fillSheet(sheet: ExcelJS.Worksheet, values: Values, hook?: CellHook): void {
  sheet.eachRow((row) => fillRow(row, values, hook));
}

function fillCell(cell: ExcelJS.Cell, values: Values, hook?: CellHook): void {
  if (cell.isMerged && cell.master !== cell) return;
  const text = cellText(cell);
  if (!text || !text.includes('{{')) return;
  const names = placeholderNames(text);
  if (hook?.(cell, names)) return;
  // 空の値で終わったとき（例: "{{test.status}} {{test.retry}}"）に、末尾の空白を残さない
  const filled = fillText(text, values).trimEnd();
  // セルがプレースホルダ 1 つだけで、値が数字なら数値で入れる（文字列だと Excel が「数値が文字列として保存」の印を出す）
  const onlyPlaceholder = names.length === 1 && text.trim().replace(PLACEHOLDER, '') === '';
  cell.value = onlyPlaceholder && /^\d+$/.test(filled) ? Number(filled) : filled;
  // 結果が NG のセルは赤字にする。スタイルは行の複製で共有されていることがあるので、複製してから変える
  if (names.some((n) => n === 'status' || n.endsWith('.status')) && filled.includes('NG')) {
    cell.style = { ...cell.style, font: { ...cell.style.font, color: { argb: 'FFC00000' }, bold: true } };
  }
}

/**
 * 行 rowNum を count 行に増やす（下の行は下にずらす）。count が 0 なら行を消す。
 * 注意: 下にある結合セルは正しくずれないことがある。繰り返す行はシートの最後に置く。
 */
export function repeatRow(sheet: ExcelJS.Worksheet, rowNum: number, count: number): void {
  if (count === 0) {
    sheet.spliceRows(rowNum, 1);
    return;
  }
  if (count > 1) sheet.duplicateRow(rowNum, count - 1, true);
}
