import { test, expect } from '@playwright/test';
import { makeSheetName, MAX_SHEET_NAME } from '../src/excel/sheet-name';

test('使えない文字を置き換える', () => {
  expect(makeSheetName('a/b\\c?d*e[f]g:h', new Set())).toBe('a_b_c_d_e_f_g_h');
});

test('31 文字に切る', () => {
  const name = makeSheetName('あ'.repeat(40), new Set());
  expect(name).toBe('あ'.repeat(MAX_SHEET_NAME));
});

test('重複したら番号を付ける（大文字・小文字は同じとみなす）', () => {
  const used = new Set<string>();
  expect(makeSheetName('Login', used)).toBe('Login');
  expect(makeSheetName('login', used)).toBe('login(2)');
  expect(makeSheetName('LOGIN', used)).toBe('LOGIN(3)');
});

test('長い名前の重複でも 31 文字に収める', () => {
  const used = new Set<string>();
  const base = 'x'.repeat(40);
  makeSheetName(base, used);
  const second = makeSheetName(base, used);
  expect(second.length).toBe(MAX_SHEET_NAME);
  expect(second.endsWith('(2)')).toBe(true);
});

test('サロゲートペアを途中で切らない', () => {
  const name = makeSheetName('a'.repeat(30) + '𠮷', new Set());
  expect(name).toBe('a'.repeat(30));
});

test('空なら Sheet にする', () => {
  expect(makeSheetName("''", new Set())).toBe('Sheet');
});
