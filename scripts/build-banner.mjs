// README のタイトル画像と、GitHub のソーシャルプレビュー画像を作る。
//   node scripts/build-banner.mjs
// 出力: docs/images/banner.svg（1280x320）、docs/images/social-preview.svg と .png（1280x640）
// PNG は GitHub の Settings → Social preview に手でアップロードする（API がないため）。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.join(root, 'docs/images');

const FONT =
  "-apple-system, BlinkMacSystemFont, 'Segoe UI', 'Hiragino Sans', 'Hiragino Kaku Gothic ProN', 'Noto Sans JP', 'Yu Gothic', Meiryo, Helvetica, Arial, sans-serif";

const TITLE = 'evidence-kit';
const TAGLINE = 'Test evidence workbooks (Excel) from Playwright Test';
const TAGLINE_JA = 'テスト手順ごとのスクショ付き証跡 Excel を、テストのたびに自動で作成';
const PILLS = [
  { text: '1 test.step() = 1 row', width: 206, filled: true },
  { text: 'screenshot · URL · time · OK / NG', width: 300 },
  { text: 'Apache-2.0', width: 112 },
];

const defs = `<defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0c1a2e"/><stop offset="1" stop-color="#14365a"/></linearGradient></defs>`;

/** 文字とバッジ。(x, y) は名前の文字の左下 */
function textBlock(x, y) {
  let out = `<text x="${x - 2}" y="${y}" font-size="56" font-weight="700" fill="#ffffff">${TITLE}</text>
<text x="${x}" y="${y + 44}" font-size="23" fill="#c9d8ee">${TAGLINE}</text>
<text x="${x}" y="${y + 78}" font-size="17" fill="#8fa9cc">${TAGLINE_JA}</text>`;
  let px = x;
  const py = y + 108;
  for (const p of PILLS) {
    out += p.filled
      ? `\n<rect x="${px}" y="${py}" width="${p.width}" height="40" rx="20" fill="#00a888"/>`
      : `\n<rect x="${px}" y="${py}" width="${p.width}" height="40" rx="20" fill="none" stroke="#5b8fd1" stroke-width="1.5"/>`;
    out += `\n<text x="${px + p.width / 2}" y="${py + 26}" font-size="17" font-weight="${p.filled ? 600 : 400}" fill="${p.filled ? '#ffffff' : '#c9d8ee'}" text-anchor="middle">${p.text}</text>`;
    px += p.width + 12;
  }
  return out;
}

/** 小さな画面のスクリーンショット（証跡の列に入る画像） */
function thumb(x, y) {
  return `<rect x="${x}" y="${y}" width="96" height="40" rx="2" fill="#eef2f7" stroke="#c3ccd9" stroke-width="0.8"/>
<rect x="${x}" y="${y}" width="96" height="7" rx="2" fill="#3a5a96"/>
<rect x="${x + 26}" y="${y + 12}" width="44" height="22" rx="2" fill="#ffffff" stroke="#d5dbe5" stroke-width="0.8"/>
<rect x="${x + 30}" y="${y + 17}" width="22" height="3" rx="1.5" fill="#9aa8bd"/>
<rect x="${x + 30}" y="${y + 24}" width="36" height="3" rx="1.5" fill="#d0d7e2"/>`;
}

/** 証跡 Excel の絵。左上が (0, 0)、大きさは 400x246 */
function workbook() {
  const rows = [
    { no: 1, bars: [104, 70], status: 'OK' },
    { no: 2, bars: [118, 86], status: 'OK' },
    { no: 3, bars: [92, 60], status: 'NG' },
  ];
  let out = `<rect x="20" y="0" width="380" height="230" rx="10" fill="#1d3f6b" stroke="#2f5a8f" stroke-width="1.2"/>
<rect x="0" y="16" width="380" height="230" rx="10" fill="#f7f9fc"/>
<path d="M0,26 a10,10 0 0 1 10,-10 h360 a10,10 0 0 1 10,10 v18 h-380 z" fill="#1f7a4d"/>
<text x="14" y="36" font-size="13" font-weight="600" fill="#ffffff">evidence-20261218.xlsx</text>
<rect x="0" y="44" width="380" height="24" fill="#dbe3f0"/>
<text x="20" y="61" font-size="12" font-weight="700" fill="#2b3a55" text-anchor="middle">No</text>
<text x="108" y="61" font-size="12" font-weight="700" fill="#2b3a55" text-anchor="middle">Step</text>
<text x="230" y="61" font-size="12" font-weight="700" fill="#2b3a55" text-anchor="middle">Screenshot</text>
<text x="335" y="61" font-size="12" font-weight="700" fill="#2b3a55" text-anchor="middle">Result</text>`;
  rows.forEach((r, i) => {
    const y = 68 + i * 50;
    out += `\n<line x1="0" y1="${y + 50}" x2="380" y2="${y + 50}" stroke="#d5dbe5" stroke-width="1"/>
<text x="20" y="${y + 29}" font-size="13" fill="#2b3a55" text-anchor="middle">${r.no}</text>
<rect x="48" y="${y + 16}" width="${r.bars[0]}" height="6" rx="3" fill="#9aa8bd"/>
<rect x="48" y="${y + 28}" width="${r.bars[1]}" height="6" rx="3" fill="#c9d1dd"/>
${thumb(182, y + 5)}`;
    const ok = r.status === 'OK';
    out += `\n<rect x="311" y="${y + 13}" width="48" height="24" rx="12" fill="${ok ? '#00a888' : '#d1242f'}"/>
<text x="335" y="${y + 30}" font-size="13" font-weight="700" fill="#ffffff" text-anchor="middle">${r.status}</text>`;
  });
  for (const x of [40, 176, 290]) out += `\n<line x1="${x}" y1="44" x2="${x}" y2="218" stroke="#d5dbe5" stroke-width="1"/>`;
  // シートの見出し（表紙 + テストごとのシート）
  out += `\n<path d="M0,218 h380 v18 a10,10 0 0 1 -10,10 h-360 a10,10 0 0 1 -10,-10 z" fill="#e6ebf2"/>
<text x="16" y="237" font-size="11" fill="#5b6b84">表紙</text>
<rect x="46" y="220" width="84" height="22" fill="#ffffff"/>
<rect x="46" y="240" width="84" height="2" fill="#1f7a4d"/>
<text x="88" y="236" font-size="11" font-weight="600" fill="#1f7a4d" text-anchor="middle">01_ログイン</text>
<text x="140" y="237" font-size="11" fill="#5b6b84">02_顧客登録</text>
<text x="212" y="237" font-size="11" fill="#5b6b84">03_検索</text>`;
  return out;
}

function svg(width, height, desc, body, rx = 0) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" font-family="${FONT}" role="img" aria-labelledby="t d">
<title id="t">${TITLE}</title><desc id="d">${desc}</desc>
${defs}
<rect width="${width}" height="${height}"${rx ? ` rx="${rx}"` : ''} fill="url(#bg)"/>
${body}
</svg>
`;
}

const DESC = `${TAGLINE}. An Excel workbook with one row per test step: step, screenshot and result (OK / NG).`;

const banner = svg(1280, 320, DESC, `${textBlock(64, 104)}\n<g transform="translate(820 38)">\n${workbook()}\n</g>`, 16);
const social = svg(
  1280,
  640,
  'Social preview card.',
  `<g transform="translate(400 44) scale(1.2)">\n${workbook()}\n</g>\n${textBlock(82, 434)}`,
);

fs.writeFileSync(path.join(outDir, 'banner.svg'), banner);
fs.writeFileSync(path.join(outDir, 'social-preview.svg'), social);

// PNG（ソーシャルプレビュー用）。ブラウザで描いて撮る
const { chromium } = await import('@playwright/test');
const browser = await chromium.launch();
for (const [name, content, w, h] of [
  ['social-preview.png', social, 1280, 640],
]) {
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  await page.setContent(`<html><body style="margin:0">${content}</body></html>`);
  await page.screenshot({ path: path.join(outDir, name) });
  await page.close();
}
await browser.close();
console.log('docs/images/banner.svg, social-preview.svg, social-preview.png を作りました');
