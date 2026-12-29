import { fileURLToPath, pathToFileURL } from 'node:url';
import { expect, test } from '@playwright/test';
import { parseStackLine } from '../src/location';

// Windows の file:// URL を、どの OS の上でも Windows のパスに戻す（Node 20.13 / 22.1 以降の windows オプション）
const toWindowsPath = (url: string) => (fileURLToPath as (u: string, o: { windows: boolean }) => string)(url, { windows: true });
const windowsOptionWorks = toWindowsPath('file:///C:/a').startsWith('C:');

test('ESM（file:// の URL）：日本語と空白の入ったパスを元に戻す', () => {
  test.skip(!windowsOptionWorks, 'この Node では Windows のパスに変換できない');
  const line = '    at Object.<anonymous> (file:///C:/work/%E6%A1%88%E4%BB%B6%20A/tests/login.spec.ts:12:7)';
  expect(parseStackLine(line, toWindowsPath)).toEqual({ file: 'C:\\work\\案件 A\\tests\\login.spec.ts', line: 12, column: 7 });
});

test('ESM（file:// の URL）：この OS のパスでも元に戻す', () => {
  const file = process.platform === 'win32' ? 'C:\\work\\案件 A\\x (1).spec.ts' : '/work/案件 A/x (1).spec.ts';
  const line = `    at ${pathToFileURL(file).href}:3:5`;
  expect(parseStackLine(line)).toEqual({ file, line: 3, column: 5 });
});

test('CommonJS：空白の入った Windows のパスが途中で切れない', () => {
  expect(parseStackLine('    at C:\\work\\案件 A\\tests\\login.spec.ts:12:7')).toEqual({
    file: 'C:\\work\\案件 A\\tests\\login.spec.ts',
    line: 12,
    column: 7,
  });
  expect(parseStackLine('    at fn (C:\\work\\案件 A\\テスト (1)\\login.spec.ts:8:3)')).toEqual({
    file: 'C:\\work\\案件 A\\テスト (1)\\login.spec.ts',
    line: 8,
    column: 3,
  });
});

test('関数名なしの行：フォルダ名の括弧を関数名とまちがえない', () => {
  expect(parseStackLine('    at C:\\work\\テスト (1)\\login.spec.ts:8:3')).toEqual({
    file: 'C:\\work\\テスト (1)\\login.spec.ts',
    line: 8,
    column: 3,
  });
  expect(parseStackLine('    at /home/u/テスト (1)/a (2)/x.spec.ts:4:9')).toEqual({ file: '/home/u/テスト (1)/a (2)/x.spec.ts', line: 4, column: 9 });
  expect(parseStackLine(`    at ${pathToFileURL('/work/テスト (1)/x.spec.ts').href}:2:1`)).toEqual({
    file: process.platform === 'win32' ? fileURLToPath(pathToFileURL('/work/テスト (1)/x.spec.ts')) : '/work/テスト (1)/x.spec.ts',
    line: 2,
    column: 1,
  });
});

test('Mac / Linux のふつうのパスと、読めない行', () => {
  expect(parseStackLine('    at async fn (/home/u/my project/a.spec.ts:1:2)')).toEqual({ file: '/home/u/my project/a.spec.ts', line: 1, column: 2 });
  expect(parseStackLine('    at new Promise (<anonymous>)')).toBeUndefined();
  expect(parseStackLine(undefined)).toBeUndefined();
});
