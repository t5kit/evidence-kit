import { defineConfig } from '@playwright/test';

const PORT = Number(process.env.DEMO_PORT ?? 3100);

export default defineConfig({
  testDir: './tests',
  // テストを並列に動かしても、証跡はテストを書いた順に並ぶ
  fullyParallel: true,
  reporter: [
    ['list'],
    // 公開後は 'evidence-kit' と書く。ここではリポジトリ内のビルド結果を使う。
    ['../dist/index.js', {
      outputDir: 'evidence',
      project: 'デモ業務システム 結合テスト',
      tester: 'テスト 太郎',
    }],
  ],
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
  },
  webServer: {
    command: `node demo-app/server.mjs`,
    env: { PORT: String(PORT) },
    url: `http://127.0.0.1:${PORT}/login`,
    reuseExistingServer: !process.env.CI,
  },
});
