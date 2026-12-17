/** Excel のシート名の上限（文字数） */
export const MAX_SHEET_NAME = 31;

const FORBIDDEN = /[\\/?*[\]:]/g;

/** UTF-16 で max 文字以内に切る。サロゲートペアは途中で切らない。 */
function truncate(text: string, max: number): string {
  let out = '';
  for (const ch of text) {
    if (out.length + ch.length > max) break;
    out += ch;
  }
  return out;
}

/**
 * Excel で使えるシート名にする。
 * 使えない文字を "_" に置き換え、31 文字に切り、重複したら "(2)" などを付ける。
 * Excel はシート名の大文字・小文字を区別しないので、used も小文字で持つ。
 */
export function makeSheetName(base: string, used: Set<string>): string {
  let name = base.replace(FORBIDDEN, '_').replace(/^'+|'+$/g, '').trim();
  if (!name) name = 'Sheet';
  name = truncate(name, MAX_SHEET_NAME);

  let candidate = name;
  for (let i = 2; used.has(candidate.toLowerCase()); i++) {
    const suffix = `(${i})`;
    candidate = truncate(name, MAX_SHEET_NAME - suffix.length) + suffix;
  }
  used.add(candidate.toLowerCase());
  return candidate;
}
