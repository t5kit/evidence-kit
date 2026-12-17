export interface ImageSize {
  width: number;
  height: number;
}

export type ImageType = 'jpeg' | 'png';

/** PNG / JPEG のヘッダーから縦横のピクセル数を読む。読めなければ undefined。 */
export function readImageSize(buf: Buffer): (ImageSize & { type: ImageType }) | undefined {
  // PNG: シグネチャ 8 バイト + IHDR（幅・高さは 16〜23 バイト目）
  if (buf.length >= 24 && buf.readUInt32BE(0) === 0x89504e47 && buf.toString('ascii', 12, 16) === 'IHDR') {
    return { type: 'png', width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
  }
  // JPEG: SOF マーカー（C0〜CF のうち C4, C8, CC 以外）を探す
  if (buf.length >= 4 && buf[0] === 0xff && buf[1] === 0xd8) {
    let i = 2;
    while (i + 9 < buf.length) {
      if (buf[i] !== 0xff) return undefined;
      const marker = buf[i + 1];
      if (marker === 0xff) {
        i++;
        continue;
      }
      const length = buf.readUInt16BE(i + 2);
      if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
        return { type: 'jpeg', height: buf.readUInt16BE(i + 5), width: buf.readUInt16BE(i + 7) };
      }
      i += 2 + length;
    }
  }
  return undefined;
}

/** 幅 maxWidth・高さ maxHeight に収まるよう、縦横比を保って縮める（拡大はしない） */
export function fitSize(size: ImageSize, maxWidth: number, maxHeight: number): ImageSize {
  const scale = Math.min(1, maxWidth / size.width, maxHeight / size.height);
  return { width: Math.round(size.width * scale), height: Math.round(size.height * scale) };
}
