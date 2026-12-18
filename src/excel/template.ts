import fs from 'node:fs';
import path from 'node:path';
import ExcelJS from 'exceljs';

/** 同梱の標準テンプレート（dist/excel/ からも src/excel/ からも同じ位置） */
export const STANDARD_TEMPLATE = path.resolve(__dirname, '../../templates/standard.xlsx');

export async function loadTemplate(file: string = STANDARD_TEMPLATE): Promise<ExcelJS.Workbook> {
  if (!fs.existsSync(file)) throw new Error(`evidence-kit: テンプレートが見つかりません: ${file}`);
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.readFile(file);
  return workbook;
}

/**
 * シートを複製する。ExcelJS には複製の機能がないので、シートの中身（model）を写す。
 * 値・書式・列幅・行の高さ・結合セル・印刷設定が写る。画像や図形は写らない。
 */
export function copySheet(workbook: ExcelJS.Workbook, source: ExcelJS.Worksheet, name: string): ExcelJS.Worksheet {
  const copy = workbook.addWorksheet(name);
  const model = structuredClone(source.model) as any;
  model.name = name;
  model.id = copy.id;
  model.mergeCells = model.merges;
  // 結合範囲の左上以外のセルは、ExcelJS が model から読むときに捨ててしまい、罫線などの書式が消える。
  // 空のセルとして渡し、書式を残す（結合は mergeCells で付け直される）。
  for (const row of model.rows ?? []) {
    for (const cell of row.cells ?? []) {
      if (cell.type === ExcelJS.ValueType.Merge) {
        cell.type = ExcelJS.ValueType.Null;
        delete cell.master;
        delete cell.value;
      }
    }
  }
  model.media = [];
  copy.model = model;
  copy.name = name;
  return copy;
}
