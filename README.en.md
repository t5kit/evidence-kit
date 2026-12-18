# evidence-kit

**A Playwright Test reporter that turns test runs into test evidence workbooks (Excel), ready to hand over.**

Each test step is recorded with a screenshot, URL, timestamp and result (OK / NG), and written to an Excel workbook in the same order as the test specification.
It is built for teams that must deliver screenshot-based test evidence, a common requirement in Japanese system development projects.

![Sample evidence workbook](docs/images/sample.png)

The main documentation is in Japanese: [README.md](README.md).

## Quick start

```bash
npm install -D evidence-kit
```

```ts
// playwright.config.ts
reporter: [['list'], ['evidence-kit', { outputDir: 'evidence', project: 'My project', tester: 'Tester' }]],
```

```ts
// tests/login.spec.ts: import from evidence-kit instead of @playwright/test
import { test, expect } from 'evidence-kit';

test('log in', async ({ page }) => {
  await test.step('Open the login page', async () => {
    await page.goto('/login');
  }, { expected: 'The login page is shown' });
});
```

Each top-level `test.step()` becomes one row with a screenshot. The workbook is written to `evidence/`.
See [examples/tests/sample-evidence.xlsx](examples/tests/sample-evidence.xlsx) for a sample.

## Maintained by

Developed and maintained by Vision Assistant Inc. (株式会社ビジョンアシスタント). For custom templates, migration of existing tests or test automation projects, contact us at https://visas.jp/contact/.

## License

Apache License 2.0. See [LICENSE](LICENSE) and [NOTICE](NOTICE).

Playwright is open-source software developed by Microsoft Corporation. evidence-kit is an independent project and is not affiliated with Microsoft.
