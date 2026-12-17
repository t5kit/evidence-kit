import { test, expect } from '@playwright/test';
import { fillText, placeholderNames } from '../src/excel/placeholders';

test('{{name}} を置き換える。空白があってもよい', () => {
  expect(fillText('案件: {{project}} / {{ step.no }}', { project: 'A', 'step.no': '1' })).toBe('案件: A / 1');
});

test('値が undefined なら空にする', () => {
  expect(fillText('[{{tester}}]', { tester: undefined })).toBe('[]');
});

test('知らない名前はそのまま残す（書き間違いに気づけるように）', () => {
  expect(fillText('{{projcet}}', { project: 'A' })).toBe('{{projcet}}');
});

test('プレースホルダ名を取り出す', () => {
  expect(placeholderNames('{{step.no}}: {{step.title}}')).toEqual(['step.no', 'step.title']);
});
