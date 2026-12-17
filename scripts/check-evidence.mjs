// examples で出力した最新の証跡 Excel を読み、期待どおりの内容か確かめる。
// 使い方: node scripts/check-evidence.mjs [--expect-ng]
import fs from 'node:fs';
import path from 'node:path';
import ExcelJS from 'exceljs';

const dir = path.resolve('examples/evidence');
const files = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith('.xlsx')).sort() : [];
if (files.length === 0) {
  console.error(`証跡 Excel がありません: ${dir}`);
  process.exit(1);
}
const file = path.join(dir, files.at(-1));
const wb = new ExcelJS.Workbook();
await wb.xlsx.readFile(file);

const expectNg = process.argv.includes('--expect-ng');
const errors = [];
const check = (ok, message) => ok || errors.push(message);

const sheets = wb.worksheets.map((s) => s.name);
check(sheets.length === 2, `シート数が 2 ではありません: ${sheets.join(', ')}`);

for (const sheet of wb.worksheets) {
  let headerRow = 0;
  sheet.eachRow((row, n) => {
    if (row.getCell(1).value === 'No') headerRow = n;
  });
  check(headerRow > 0, `${sheet.name}: 見出し行がありません`);
  const steps = [];
  for (let n = headerRow + 1; n <= sheet.rowCount; n++) {
    const row = sheet.getRow(n);
    steps.push({
      no: row.getCell(1).value,
      title: row.getCell(2).value,
      expected: row.getCell(3).value,
      status: row.getCell(4).value,
      url: row.getCell(7).value,
    });
  }
  check(steps.length === 3, `${sheet.name}: 手順が 3 行ではありません (${steps.length})`);
  steps.forEach((s, i) => check(s.no === i + 1, `${sheet.name}: No が連番ではありません`));
  steps.forEach((s) => check(s.expected, `${sheet.name}: ${s.no} 行目に期待結果がありません`));
  steps.forEach((s) => check(String(s.url).startsWith('http'), `${sheet.name}: ${s.no} 行目に URL がありません`));
  const images = sheet.getImages();
  check(images.length === steps.length, `${sheet.name}: 画像が手順の数と違います (${images.length})`);
  const ng = steps.filter((s) => s.status === 'NG').length;
  const shouldBeNg = expectNg && sheet.name.includes('パスワードが違う');
  check(ng === (shouldBeNg ? 1 : 0), `${sheet.name}: NG の数が想定と違います (${ng})`);
  console.log(`  ${sheet.name}: ${steps.map((s) => `${s.no}.${s.title}=${s.status}`).join(' / ')} / 画像 ${images.length} 枚`);
}

if (errors.length) {
  console.error(`NG: ${path.relative(process.cwd(), file)}\n- ${errors.join('\n- ')}`);
  process.exit(1);
}
console.log(`OK: ${path.relative(process.cwd(), file)}`);
