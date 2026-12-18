// examples で出力した最新の証跡 Excel を読み、期待どおりの内容か確かめる。
// 使い方: node scripts/check-evidence.mjs [--expect-ng] [--expect-retry] [--save-sample]
// --save-sample: 確認できたら examples/tests/sample-evidence.xlsx にコピーする（README のサンプル）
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

const expectRetry = process.argv.includes('--expect-retry');
const sheets = wb.worksheets.map((s) => s.name);
// 並びはテストを書いた順。並列実行で終わる順が変わっても同じになること
const expectedSheets = [
  '表紙',
  '01_顧客を登録して検索できる',
  '02_必須項目が空のときは登録できない',
  '03_該当しない条件で検索すると 0 件になる',
  '04_ログインしてダッシュボードを表示',
  '05_パスワードが違うとエラーになる',
  '06_顧客一覧帳票を表示して CSV をダウンロードする',
];
check(
  JSON.stringify(sheets) === JSON.stringify(expectedSheets),
  `シートの並びが想定と違います: ${sheets.join(', ')}`,
);

// 表紙: プレースホルダが残っていないこと、案件名と一覧が入っていること
const cover = wb.getWorksheet('表紙');
const coverTexts = [];
cover.eachRow((row) => row.eachCell((cell) => coverTexts.push(String(cell.text))));
check(!coverTexts.some((t) => t.includes('{{')), `表紙にプレースホルダが残っています`);
check(coverTexts.includes('デモ業務システム 結合テスト'), '表紙に案件名がありません');
check(coverTexts.includes(expectNg ? 'NG' : 'OK'), '表紙の総合結果が想定と違います');
check(
  sheets.slice(1).every((name) => coverTexts.includes(name.replace(/^\d+_/, ''))),
  '表紙の一覧にテスト名がありません',
);

for (const sheet of wb.worksheets.slice(1)) {
  const texts = [];
  sheet.eachRow((row) => row.eachCell((cell) => texts.push(String(cell.text))));
  check(!texts.some((t) => t.includes('{{')), `${sheet.name}: プレースホルダが残っています`);
  const retried = texts.some((t) => t.includes('リトライ 1 回目で成功'));
  const shouldRetry = expectRetry && sheet.name.includes('ダッシュボード');
  check(retried === shouldRetry, `${sheet.name}: リトライの記録が想定と違います`);
  let headerRow = 0;
  sheet.eachRow((row, n) => {
    if (row.getCell(1).value === 'No' && row.getCell(2).value === '手順') headerRow = n;
  });
  check(headerRow > 0, `${sheet.name}: 見出し行がありません`);
  const steps = [];
  for (let n = headerRow + 1; n <= sheet.rowCount; n++) {
    const row = sheet.getRow(n);
    steps.push({
      no: Number(row.getCell(1).value),
      title: row.getCell(2).value,
      expected: row.getCell(3).value,
      status: row.getCell(4).value,
      url: row.getCell(7).value,
    });
  }
  check(steps.length >= 2, `${sheet.name}: 手順が少なすぎます (${steps.length})`);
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

if (process.argv.includes('--save-sample')) {
  const sample = path.resolve('examples/tests/sample-evidence.xlsx');
  fs.copyFileSync(file, sample);
  console.log(`サンプルを更新しました: ${path.relative(process.cwd(), sample)}`);
}
