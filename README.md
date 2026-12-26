<p align="center"><img alt="evidence-kit: test evidence workbooks (Excel) from Playwright Test" src="docs/images/banner.svg" width="100%"></p>

# evidence-kit

[English](README.en.md) | 日本語

> **In English:** a reporter for Playwright Test that writes screenshot-based test evidence workbooks (Excel):
> one row per test step, with a screenshot, URL, timestamp and OK / NG, plus a cover sheet.
> See the [English README](README.en.md).

**Playwright Test のテスト実行から、そのまま納品できるテスト証跡（Excel）を作るレポーター**

テスト手順ごとのスクリーンショット、実行日時、結果（OK / NG）を、テスト仕様書と同じ並びの Excel にまとめて出力します。
「操作して、スクショを撮って、Excel に貼って、体裁を整える」作業を、テストを実行するたびに数分で終わらせます。

![証跡 Excel の出力例](docs/images/sample.png)

## こんな作業をなくします

- テストケースが数百件あり、証跡のスクショ貼りだけで何日もかかる
- 仕様変更のたびに再テストになり、証跡を全部撮り直している
- 証跡の Excel を VBA マクロで自作していて、作った人しか直せない
- 自動テストはあるのに、納品用の証跡は手作業で別に作っている

## できること

- `test.step()` で書いた手順が、そのまま証跡 Excel の 1 行になる
- 手順ごとに、スクリーンショット・URL・実行日時・結果を自動で記録する
- 表紙シート（案件名、実施日、実施者、承認欄）を付けて出力する
- テスト（`test()`）ごとにシートを分ける
- Excel テンプレートを差し替えて、自社の書式に合わせる
- 失敗した手順は NG として記録し、失敗時の画面も残す

<!-- 予定: PDF 出力、手動テスト中のスクショ取り込み、Excel のテスト仕様書からの移行、Python（pytest）版 -->

## 出力サンプル

デモアプリのテストから出力した証跡です：[sample-evidence.xlsx をダウンロード](https://github.com/t5kit/evidence-kit/raw/main/examples/tests/sample-evidence.xlsx)（表紙 + テスト 6 件）


| No | 手順 | 期待結果 | 結果 | 実行日時 | 証跡 |
|---|---|---|---|---|---|
| 1 | ログイン画面を開く | ログイン画面が表示される | OK | 2026-12-17 10:00:01 | （スクリーンショット） |
| 2 | ID とパスワードを入力してログイン | ダッシュボードに遷移する | OK | 2026-12-17 10:00:03 | （スクリーンショット） |
| 3 | ダッシュボードが表示される | 見出しに「ダッシュボード」と表示される | OK | 2026-12-17 10:00:04 | （スクリーンショット） |

## クイックスタート

```bash
npm install -D evidence-kit
```

`playwright.config.ts` にレポーターを 1 行追加します。

```ts
import { defineConfig } from '@playwright/test';

export default defineConfig({
  reporter: [
    ['list'],
    ['evidence-kit', {
      outputDir: 'evidence',
      project: '○○システム 結合テスト',
      tester: '実施者名',
    }],
  ],
});
```

テストを実行すると、`evidence/` に証跡 Excel が出力されます。

```bash
npx playwright test
```

## 手順の書き方

`import` を `@playwright/test` から `evidence-kit` に変えます。`test.step()` の 1 つが、証跡の 1 行になります。
手順が終わった時点（失敗したときは失敗した時点）の画面が、その行のスクリーンショットになります。
期待結果は `test.step()` の 3 番目の引数で渡します。

```ts
import { test, expect } from 'evidence-kit';

test('ログインしてダッシュボードを表示', async ({ page }) => {
  await test.step('ログイン画面を開く', async () => {
    await page.goto('/login');
  }, { expected: 'ログイン画面が表示される' });

  await test.step('ID とパスワードを入力してログイン', async () => {
    await page.fill('#id', 'demo');
    await page.fill('#password', 'demo');
    await page.getByRole('button', { name: 'ログイン' }).click();
  }, { expected: 'ダッシュボードに遷移する' });

  await test.step('ダッシュボードが表示される', async () => {
    await expect(page.locator('h1')).toHaveText('ダッシュボード');
  }, { expected: '見出しに「ダッシュボード」と表示される' });
});
```

- `test.step()` の中に書いたステップは行になりません（一番外側のステップだけが 1 行）。
- `@playwright/test` の `test` のままでも行は出力されますが、スクリーンショットと期待結果は入りません。
- `test.extend()` で独自のフィクスチャを足した `test` でも、同じように使えます。
- `expected` は証跡に載せる文章で、自動では判定されません。OK / NG は、手順の中でエラーが起きたかどうかで決まります。期待結果は `expect()` でも確かめてください。
- 要素を待ち続けてテスト全体が時間切れになると、その手順は NG になりますが、スクリーンショットと URL は残りません。`playwright.config.ts` の `use` で `actionTimeout`（例：`10_000`）をテスト全体の制限時間（既定 30 秒）より短くすると、操作が先にエラーになり、失敗した時点の画面が残ります。

## テンプレート（書式の変更）

標準テンプレートのほかに、自社の Excel テンプレートを指定できます。

標準テンプレート（[templates/standard.xlsx](templates/standard.xlsx)）をコピーして書き換え、設定で指定します。

```ts
['evidence-kit', { template: './my-template.xlsx' }]
```

セルに `{{名前}}` と書くと、その値に置き換わります。

| 書く場所 | 使える名前 |
|---|---|
| どのシートでも | `{{project}}` 案件名、`{{tester}}` 実施者、`{{date}}` 実施日、`{{startTime}}` 実行開始、`{{status}}` 総合結果、`{{total}}` `{{passed}}` `{{failed}}` `{{skipped}}` 件数 |
| 一覧の行（テストの数だけ繰り返す） | `{{list.no}}` `{{list.title}}` `{{list.link}}`（テスト名を、そのシートへのリンクにする）`{{list.file}}` `{{list.status}}` `{{list.retry}}` `{{list.steps}}` `{{list.duration}}` `{{list.sheet}}`（シート名を、そのシートへのリンクにする） |
| テストごとのシート | `{{test.title}}` `{{test.file}}` `{{test.status}}` `{{test.retry}}`（リトライしたときだけ）`{{test.startTime}}` `{{test.duration}}` `{{test.error}}` |
| 手順の行（手順の数だけ繰り返す） | `{{step.no}}` `{{step.title}}` `{{step.expected}}` `{{step.status}}` `{{step.time}}` `{{step.url}}` `{{step.error}}` `{{step.screenshot}}`（スクリーンショット） |

- `{{step.〜}}` を書いた行があるシートが、テストごとのシートのひな形になります。テストの数だけ複製されます。
- それ以外のシート（表紙など）は、1 枚のまま値が入ります。
- スクリーンショットは、`{{step.screenshot}}` を書いたセルの列幅に合わせて縮小して貼ります。
- 結果が NG のセルは赤字になります。
- 名前を書き間違えると、`{{...}}` のまま残ります。
- 繰り返す行（一覧の行、手順の行）には結合セルを使えません。繰り返す行より下に結合セルを置くと、正しくずれないことがあります。


結合セルや複数シートにまたがる書式など、複雑なテンプレートへの対応はご相談ください（下の「開発・メンテナンス」）。

## 既存のテスト仕様書からの移行

<!-- TODO: Excel のテスト仕様書から手順を読み込み、テストの雛形を作るサンプルを examples/ に置く -->

手作業のテストや既存の自動テストからの移行は、テスト仕様書の形式によって手順が変わります。移行のご相談も承っています。

## デモ

`examples/demo-app` に、ログイン・顧客登録・顧客検索・帳票出力（CSV ダウンロード）を備えたデモ用の業務アプリを置いています。`examples/tests` は、それを通しでテストするコードです。アプリは Node.js だけで動き、データはすべて架空のものです。

リポジトリを取得して、次のコマンドを実行します。

```bash
npm install
npx playwright install chromium
npm run example         # ビルドして、デモアプリを起動し、テストを実行する
npm run example:check   # 出力した証跡 Excel の中身を確かめる
```

`examples/evidence/` に証跡 Excel が出力されます。次の環境変数を付けると、NG やリトライの出力を確かめられます。

| 環境変数 | 内容 |
|---|---|
| `DEMO_FAIL=1` | 1 件をわざと失敗させる（NG の行と、失敗した時点の画面が入る） |
| `DEMO_FLAKY=1` | 1 件を 1 回目だけ失敗させる。`--retries=1` と一緒に使う（「リトライ 1 回目で成功」と入る） |

## 対応環境

- Node.js 20 以上
- `@playwright/test` 1.40 以上（CI で 1.40 と最新版を確認しています）

## ロードマップ

- [x] Excel（.xlsx）出力と標準テンプレート
- [x] 表紙シート（案件名、実施日、実施者、承認欄）
- [x] テンプレートの差し替え
- [x] デモアプリと証跡のサンプル
- [ ] PDF 出力
- [ ] Excel のテスト仕様書からの移行サンプル
- [ ] 手動テスト中のスクリーンショット取り込み
- [ ] Python（pytest-playwright）版

## よくある質問

<!-- TODO: 公開前に、想定質問を埋める -->

**Q. Playwright 以外のテストツールにも対応しますか？**
A. 現在は Playwright Test のみです。

**Q. 出力した証跡はそのまま納品に使えますか？**
A. 標準テンプレートは一般的な証跡の形式に合わせています。納品先の指定書式がある場合は、テンプレートを差し替えてください。

## 開発・メンテナンス

株式会社ビジョンアシスタントが開発・保守しています。
自社のテスト仕様書の書式への対応、既存テストの移行、業務システムのテスト自動化のご相談は https://visas.jp/contact/ へ。

## ライセンス

Apache License 2.0。詳しくは [LICENSE](LICENSE) と [NOTICE](NOTICE) を参照してください。

Playwright は Microsoft Corporation が開発するオープンソースソフトウェアです。evidence-kit は Microsoft とは関係のない、独立したプロジェクトです。
