# evidence-kit 設計メモ

MVP の範囲と、実装上の決定事項をまとめます。

## 目的

- テスト証跡の作成（スクショを撮って Excel に貼る作業）を自動化する OSS を公開する

## 想定ユーザー

- SIer、受託開発会社のエンジニア・PM
- 社内システム部門・品質保証部門の担当者
- 納品物として、手順ごとのスクショ付き証跡を求められている人

## MVP の範囲

| 項目 | MVP | 後回し |
|---|---|---|
| 実行環境 | Playwright Test（TypeScript） | pytest-playwright |
| 証跡の単位 | `test.step()` 1 つ = 1 行 | ネストしたステップの扱い |
| 記録する内容 | スクショ、URL、実行日時、OK / NG、エラー内容 | 動画、トレース |
| 出力 | Excel（.xlsx） | PDF |
| 書式 | 標準テンプレート、表紙シート | 凝ったテンプレート |
| シート構成 | テスト（`test()`）ごとに 1 シート | ファイル分割の設定 |

## 決定事項

| 項目 | 決定 |
|---|---|
| スクショの撮り方 | レポーターは `page` にさわれないため、evidence-kit が export する `test` で `test.step()` を包んで撮影し、添付としてレポーターに渡す。利用者は `import { test, expect } from 'evidence-kit'` に変える。素の `test.step()` も行は出す（スクショなし） |
| 期待結果の渡し方 | `test.step()` の 3 番目の引数で渡す: `test.step('手順', async () => {...}, { expected: '期待結果' })` |
| スクショのタイミング | 成功時はステップ終了時に 1 枚。失敗時は失敗した時点の画面を撮り、NG 行に貼る |
| 画像の埋め込み | セル幅（480px 程度）に合わせて縮小表示し、画像データは原寸。JPEG 品質 80、表示範囲のみ（全画面はオプション）。合計サイズが大きいときは警告 |
| Excel ライブラリ | ExcelJS（MIT）。jszip は MIT を選択 |
| 依存のライセンス | 直接の依存は MIT / BSD / Apache のみ。間接依存は ISC・0BSD・Unlicense・BlueOak-1.0.0・Zlib も可。ExcelJS 経由の `buffers`（unzipper → binary）はライセンスの記載がないが、承知のうえで使う（evidence-kit からは使わない読み込み処理の部品） |
| プレースホルダ | `{{project}}` 形式。手順シートは `{{step.*}}` を書いた行をひな形とし、手順の数だけ複製する |
| 並列実行時の順番 | 終了時にまとめて書き出し、テストを書いた順に並べる（workers の数によらず同じ結果）。リトライ時は最後の結果を使う |
| ネストしたステップ | MVP では一番外側のステップだけを行にする |

## ディレクトリ構成

```
evidence-kit/
├── src/               レポーター本体
├── templates/         標準の Excel テンプレート
├── examples/
│   ├── demo-app/      デモ用の業務アプリ（ログイン、登録、検索、帳票出力）
│   └── tests/         デモアプリのテストと、証跡のサンプル
├── docs/
│   ├── design.md      この設計メモ
│   └── images/        README 用の画像（タイトル画像とソーシャルプレビューは scripts/build-banner.mjs で作る）
├── README.md          日本語（メイン）
├── README.en.md       英語（README.md と同じ内容）
├── LICENSE            Apache License 2.0
├── NOTICE             著作権表示
└── CLAUDE.md          開発時の方針
```
