import fs from 'node:fs';
import path from 'node:path';
import type { FullConfig, Reporter, Suite, TestCase, TestResult } from '@playwright/test/reporter';
import { collectTest } from './collect';
import { formatFileStamp } from './format';
import type { RunEvidence } from './model';
import { resolveOptions, type EvidenceReporterOptions, type ResolvedOptions } from './options';
import { writeWorkbook } from './excel/workbook';

/** 画像の合計がこれを超えたら警告する */
const LARGE_IMAGES_BYTES = 50 * 1024 * 1024;

export class EvidenceReporter implements Reporter {
  private readonly options: ResolvedOptions;
  private config?: FullConfig;
  private rootSuite?: Suite;
  private startTime = new Date();
  /** テストごとの最後の結果（リトライしたら上書き） */
  private readonly results = new Map<string, TestResult>();

  constructor(options: EvidenceReporterOptions = {}) {
    this.options = resolveOptions(options);
  }

  printsToStdio(): boolean {
    return false;
  }

  onBegin(config: FullConfig, suite: Suite): void {
    this.config = config;
    this.rootSuite = suite;
    this.startTime = new Date();
  }

  onTestEnd(test: TestCase, result: TestResult): void {
    this.results.set(test.id, result);
  }

  async onEnd(): Promise<void> {
    if (!this.config || !this.rootSuite) return;
    const rootDir = this.config.rootDir;

    // 並び順はテストを書いた順（終わった順ではない）。workers の数によらず同じになる。
    const tests = this.rootSuite
      .allTests()
      .filter((t) => this.results.has(t.id))
      .map((t) => collectTest(t, this.results.get(t.id)!, rootDir));
    if (tests.length === 0) return;

    const run: RunEvidence = {
      project: this.options.project,
      tester: this.options.tester,
      startTime: this.startTime,
      tests,
    };

    const baseDir = this.config.configFile ? path.dirname(this.config.configFile) : process.cwd();
    const outDir = path.resolve(baseDir, this.options.outputDir);
    fs.mkdirSync(outDir, { recursive: true });
    const fileName = this.options.fileName ?? `evidence-${formatFileStamp(this.startTime)}.xlsx`;
    const file = path.join(outDir, fileName);

    const template = this.options.template ? path.resolve(baseDir, this.options.template) : undefined;
    const stats = await writeWorkbook(run, file, template);
    console.log(`\nevidence-kit: 証跡を出力しました: ${path.relative(process.cwd(), file)}`);
    if (stats.imageBytes > LARGE_IMAGES_BYTES) {
      const mb = Math.round(stats.imageBytes / 1024 / 1024);
      console.warn(
        `evidence-kit: 画像の合計が ${mb}MB あります。Excel が重くなる場合は、テストを分けて実行するか、` +
          `use: { evidenceScreenshot: { quality: 60 } } で画質を下げてください。`,
      );
    }
  }
}
