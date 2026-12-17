export interface EvidenceReporterOptions {
  /** 出力先フォルダ。設定ファイルのあるフォルダからの相対パス。既定: "evidence" */
  outputDir?: string;
  /** 出力ファイル名。既定: "evidence-YYYYMMDD-HHmmss.xlsx" */
  fileName?: string;
  /** 案件名（表紙に出す） */
  project?: string;
  /** 実施者（表紙に出す） */
  tester?: string;
  /** Excel テンプレートのパス。設定ファイルのあるフォルダからの相対パス。省略時は標準テンプレート */
  template?: string;
}

export interface ResolvedOptions {
  outputDir: string;
  fileName?: string;
  project?: string;
  tester?: string;
  template?: string;
}

export function resolveOptions(options: EvidenceReporterOptions = {}): ResolvedOptions {
  return {
    outputDir: options.outputDir ?? 'evidence',
    fileName: options.fileName,
    project: options.project,
    tester: options.tester,
    template: options.template,
  };
}
