import { fileURLToPath } from 'node:url';

export interface SourceLocation {
  file: string;
  line: number;
  column: number;
}

// スタックの1行から、ファイルの場所・行・列を読み取る。
//   "    at name (file:///C:/案件 A/x.spec.ts:10:5)"   … ESM（file:// の URL。日本語や空白は %xx になる）
//   "    at C:\案件 A\x.spec.ts:10:5"                 … CommonJS（関数名なし）
// パスに空白や括弧が入っていても切れないよう、行・列の手前までをまるごとパスとして扱う。
const STACK_LINE = /^\s*at (?:.*? \()?(.+?):(\d+):(\d+)\)?\s*$/;

/** スタックの1行から場所を取り出す。toPath は file:// の URL をパスに戻す関数（テスト用に差し替えられる）。 */
export function parseStackLine(
  line: string | undefined,
  toPath: (url: string) => string = fileURLToPath,
): SourceLocation | undefined {
  const m = line?.match(STACK_LINE);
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
