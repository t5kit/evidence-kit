const pad = (n: number, width = 2) => String(n).padStart(width, '0');

/** "2026-12-18 10:00:01"（ローカル時刻） */
export function formatDateTime(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

/** "20261218-100001"（ファイル名用） */
export function formatFileStamp(d: Date): string {
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
}

// eslint-disable-next-line no-control-regex
const ANSI = /\u001b\[[0-9;]*[A-Za-z]/g;

/** エラーメッセージから色付けの制御文字を取り除く */
export function stripAnsi(text: string): string {
  return text.replace(ANSI, '');
}
