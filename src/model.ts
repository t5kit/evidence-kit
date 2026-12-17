/** 証跡データの型。レポーターが集め、Excel 出力が読む。 */

export type StepStatus = 'OK' | 'NG';
export type TestStatus = 'OK' | 'NG' | 'SKIP';

export interface StepEvidence {
  /** テスト内での通し番号（1 から） */
  no: number;
  title: string;
  expected?: string;
  status: StepStatus;
  startTime: Date;
  durationMs: number;
  url?: string;
  error?: string;
  /** ステップ終了時（失敗時は失敗した時点）の画面 */
  screenshot?: Buffer;
}

export interface TestEvidence {
  title: string;
  /** describe を含むタイトル（ファイル名とプロジェクト名は含まない） */
  titlePath: string[];
  /** rootDir からの相対パス */
  file: string;
  line: number;
  projectName: string;
  status: TestStatus;
  /** 何回目の実行の結果か（0 = 初回） */
  retry: number;
  startTime: Date;
  durationMs: number;
  steps: StepEvidence[];
  error?: string;
}

export interface RunEvidence {
  project?: string;
  tester?: string;
  startTime: Date;
  tests: TestEvidence[];
}
