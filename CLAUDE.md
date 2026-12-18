# evidence-kit

Playwright Test reporter that writes test evidence workbooks (Excel): one row per
`test.step()`, with screenshot, URL, timestamp and OK / NG, plus a cover sheet.
Target users: Japanese SIers, contract developers and QA teams who must deliver
screenshot-based test evidence.

## Non-negotiable policies

- **This repository is public. Never write secrets or private information into it** —
  passwords, API keys, tokens, personal names / emails / contact details, local absolute
  paths, client names, internal company data. This covers code, CLAUDE.md, docs, tests,
  sample evidence, commit messages and issues. Commits use a no-reply email.
- **Never commit real evidence.** Screenshots of real systems can contain client data.
  Sample evidence comes only from `examples/demo-app`.
- Code license: Apache-2.0. Direct dependencies must be MIT / BSD / Apache.
  Transitive dependencies may also be ISC, 0BSD, Unlicense, BlueOak-1.0.0 or Zlib
  (known exception: `buffers` via exceljs has no license field; see docs/design.md).
  Check before adding.
- **Naming:** do not put "Playwright" in the package, product or repository name.
  Refer to it only as compatibility ("for Playwright Test"). See README for the notice.

## Design direction (see docs/design.md)

- Reporter API of `@playwright/test`; `test.step()` = one evidence row.
- Excel first, PDF later. Japanese is the primary language for README and templates.
- README.en.md is a full English translation of README.md: keep both in sync. The entry points
  (banner, GitHub description and topics, the top lines of README.md) are in English, so the
  repository reads well next to other English repositories. Banner images: `scripts/build-banner.mjs`.
- The standard template must work out of the box. Custom templates: simple
  placeholder replacement is self-serve; complex layouts are left for consulting.
