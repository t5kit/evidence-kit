// evidence-kit 自体の単体テスト用（examples/ のデモは examples/playwright.config.ts）
import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './test',
  reporter: 'list',
});
