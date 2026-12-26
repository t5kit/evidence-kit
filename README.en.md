<p align="center"><img alt="evidence-kit: test evidence workbooks (Excel) from Playwright Test" src="docs/images/banner.svg" width="100%"></p>

# evidence-kit

English | [日本語](README.md)

**A reporter for Playwright Test that turns test runs into test evidence workbooks (Excel), ready to hand over.**

Each test step is recorded with a screenshot, URL, timestamp and result (OK / NG), and written to an Excel workbook in the same order as the test specification.
"Click through the screen, take a screenshot, paste it into Excel, fix the layout": evidence-kit does this on every test run, in minutes.

It is built for teams that must deliver screenshot-based test evidence, a common requirement in Japanese system development projects.
The standard template uses Japanese labels; you can replace it with your own (see [Templates](#templates)).

![Sample evidence workbook](docs/images/sample.png)

## The work it removes

- Hundreds of test cases, and days spent only on pasting screenshots
- Every change in the specification means retesting and taking all screenshots again
- A home-made VBA macro builds the evidence workbook, and only its author can fix it
- Automated tests exist, but the evidence for delivery is still made by hand

## Features

- Each `test.step()` becomes one row of the evidence workbook
- Records a screenshot, URL, timestamp and result for every step
- Adds a cover sheet (project, date, tester, approval boxes)
- One sheet per test (`test()`)
- Replace the Excel template to match your company's format
- Failed steps are recorded as NG, with the screen at the moment of failure

## Sample output

Evidence produced by the tests of the demo app: [download sample-evidence.xlsx](https://github.com/t5kit/evidence-kit/raw/main/examples/tests/sample-evidence.xlsx) (cover sheet + 6 tests)

| No | Step | Expected result | Result | Time | Evidence |
|---|---|---|---|---|---|
| 1 | Open the login page | The login page is shown | OK | 2026-12-17 10:00:01 | (screenshot) |
| 2 | Log in with ID and password | The dashboard is shown | OK | 2026-12-17 10:00:03 | (screenshot) |
| 3 | Check the dashboard | The heading says "Dashboard" | OK | 2026-12-17 10:00:04 | (screenshot) |

## Quick start

```bash
npm install -D evidence-kit
```

Add one reporter line to `playwright.config.ts`.

```ts
import { defineConfig } from '@playwright/test';

export default defineConfig({
  reporter: [
    ['list'],
    ['evidence-kit', {
      outputDir: 'evidence',
      project: 'XYZ system, integration test',
      tester: 'Tester name',
    }],
  ],
});
```

Run the tests. The evidence workbook is written to `evidence/`.

```bash
npx playwright test
```

## Writing steps

Import `test` and `expect` from `evidence-kit` instead of `@playwright/test`. One `test.step()` is one row of evidence.
The screen at the end of the step (or at the moment it failed) becomes the screenshot of that row.
Pass the expected result as the third argument of `test.step()`.

```ts
import { test, expect } from 'evidence-kit';

test('log in and show the dashboard', async ({ page }) => {
  await test.step('Open the login page', async () => {
    await page.goto('/login');
  }, { expected: 'The login page is shown' });

  await test.step('Log in with ID and password', async () => {
    await page.fill('#id', 'demo');
    await page.fill('#password', 'demo');
    await page.getByRole('button', { name: 'Log in' }).click();
  }, { expected: 'The dashboard is shown' });

  await test.step('Check the dashboard', async () => {
    await expect(page.locator('h1')).toHaveText('Dashboard');
  }, { expected: 'The heading says "Dashboard"' });
});
```

- Steps nested inside a `test.step()` do not become rows (only the outermost step is one row).
- With the plain `test` from `@playwright/test`, rows are still written, but without screenshots and expected results.
- A `test` with your own fixtures from `test.extend()` works the same way.
- `expected` is text for the evidence and is not checked automatically. OK / NG depends only on whether an error occurred in the step. Check the expected result with `expect()` as well.
- If a step keeps waiting for an element until the whole test times out, the step is NG, but no screenshot or URL is recorded. Set `actionTimeout` (for example `10_000`) in `use` of `playwright.config.ts` shorter than the test timeout (30 seconds by default). The action then fails first, and the screen at the moment of failure is kept.

## Templates

Besides the standard template, you can use your own Excel template.

Copy the standard template ([templates/standard.xlsx](templates/standard.xlsx)), edit it, and set it in the options.

```ts
['evidence-kit', { template: './my-template.xlsx' }]
```

Write `{{name}}` in a cell, and it is replaced with the value.

| Where | Names |
|---|---|
| Any sheet | `{{project}}` project, `{{tester}}` tester, `{{date}}` date, `{{startTime}}` start time, `{{status}}` overall result, `{{total}}` `{{passed}}` `{{failed}}` `{{skipped}}` counts |
| List row (repeated for each test) | `{{list.no}}` `{{list.title}}` `{{list.link}}` (test title, linked to its sheet) `{{list.file}}` `{{list.status}}` `{{list.retry}}` `{{list.steps}}` `{{list.duration}}` `{{list.sheet}}` (sheet name, linked to the sheet) |
| Per-test sheet | `{{test.title}}` `{{test.file}}` `{{test.status}}` `{{test.retry}}` (only when retried) `{{test.startTime}}` `{{test.duration}}` `{{test.error}}` |
| Step row (repeated for each step) | `{{step.no}}` `{{step.title}}` `{{step.expected}}` `{{step.status}}` `{{step.time}}` `{{step.url}}` `{{step.error}}` `{{step.screenshot}}` (screenshot) |

- A sheet with a `{{step.…}}` row is the model for the per-test sheets. It is copied once for each test.
- Other sheets (such as the cover) stay single, and their values are filled in.
- The screenshot is scaled to the width of the column where `{{step.screenshot}}` is written.
- Cells whose result is NG are shown in red.
- A misspelled name stays as `{{...}}`.
- Repeated rows (list rows and step rows) cannot contain merged cells. Merged cells below a repeated row may not shift correctly.

For complex templates, such as merged cells or layouts across several sheets, please contact us (see [Maintained by](#maintained-by)).

## Migrating from existing test specifications

How to migrate from manual tests or existing automated tests depends on the format of your test specifications. We can help with migration as well.

## Demo

`examples/demo-app` is a small business app for the demo, with login, customer registration, customer search and a report with CSV download. `examples/tests` tests it end to end. The app runs on Node.js only, and all data is fictional.

Clone the repository and run:

```bash
npm install
npx playwright install chromium
npm run example         # build, start the demo app and run the tests
npm run example:check   # check the content of the evidence workbook
```

The evidence workbook is written to `examples/evidence/`. With these environment variables, you can see NG and retries in the output.

| Variable | What it does |
|---|---|
| `DEMO_FAIL=1` | Makes one test fail on purpose (an NG row with the screen at the moment of failure) |
| `DEMO_FLAKY=1` | Makes one test fail only on the first try. Use with `--retries=1` (the workbook says it passed on retry 1) |

## Requirements

- Node.js 20 or later
- `@playwright/test` 1.40 or later (CI checks 1.40 and the latest version)

## Roadmap

- [x] Excel (.xlsx) output and the standard template
- [x] Cover sheet (project, date, tester, approval boxes)
- [x] Custom templates
- [x] Demo app and sample evidence
- [ ] PDF output
- [ ] Sample for migrating from Excel test specifications
- [ ] Importing screenshots taken during manual tests
- [ ] Python (pytest-playwright) version

## FAQ

**Q. Do you support test tools other than Playwright?**
A. Only Playwright Test for now.

**Q. Can I deliver the evidence as it is?**
A. The standard template follows a common evidence format. If your client has its own format, replace the template.

## Maintained by

Developed and maintained by Vision Assistant Inc. (株式会社ビジョンアシスタント). For custom templates, migration of existing tests or test automation projects, contact us at https://visas.jp/contact/.

## License

Apache License 2.0. See [LICENSE](LICENSE) and [NOTICE](NOTICE).

Playwright is open-source software developed by Microsoft Corporation. evidence-kit is an independent project and is not affiliated with Microsoft.
