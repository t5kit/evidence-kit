/**
 * テスト側（ワーカー）とレポーター側で共有する、添付ファイルの約束ごと。
 * スクショと手順の情報は testInfo.attach() でレポーターに渡す。
 */

export const STEP_META_ATTACHMENT = 'evidence-kit:step';
export const SCREENSHOT_ATTACHMENT = 'evidence-kit:screenshot';

export interface StepMeta {
  /** このテストの中で何番目の証跡ステップか（0 から） */
  index: number;
  title: string;
  expected?: string;
  url?: string;
  /** スクショの添付名。撮れなかったときは undefined */
  screenshot?: string;
}
