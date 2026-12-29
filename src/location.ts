import { fileURLToPath } from 'node:url';

export interface SourceLocation {
  file: string;
  line: number;
  column: number;
}

// スタックの1行から、ファイルの場所・行・列を読み取る。
//   "    at name (file:///C:/案件 A/x.spec.ts:10:5)"   … 関数名あり（行の最後が「)」）。ESM では file:// の URL（日本語や空白は %xx）
//   "    at C:\\テスト (1)\\x.spec.ts:10:5"           … 関数名なし（CommonJS でよくある）。行の最後は「行:列」
// パスに空白や括弧が入っていても切れないよう、関数名を外すのは行の最後が「)」のときだけにする。
// 関数名に「 (」は入らないので、関数名ありのときは最初の「 (」から後ろがパス。
const LOCATION = /^(.+):(\d+):(\d+)$/;

/** スタックの1行から場所を取り出す。toPath は file:// の URL をパスに戻す関数（テスト用に差し替えられる）。 */
export function parseStackLine(
  line: string | undefined,
  toPath: (url: string) => string = fileURLToPath,
): SourceLocation | undefined {
  let body = line?.trim();
  if (!body?.startsWith('at ')) return undefined;
  body = body.slice(3);
  if (body.endsWith(')')) {
    const open = body.indexOf(' (');
    if (open < 0) return undefined;
    body = body.slice(open + 2, -1);
  }
  const m = body.match(LOCATION);
  if (!m) return undefined;
  let file = m[1];
  if (file.startsWith('file://')) {
    try {
      file = toPath(file);
    } catch {
      return undefined;
    }
  }
  return { file, line: Number(m[2]), column: Number(m[3]) };
}
