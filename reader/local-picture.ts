import { useCallback, useEffect, useRef, useState } from 'react';

export type Picture = { file: File; image: ImageBitmap; revision: number };
class ImageIssue extends Error {}
const formatError = '请选择扩展名与内容一致的 PNG 或 JPEG 图片。';
const damaged = '无法完整读取图片。请重新导出静态 PNG 或 JPEG。';
const maxBytes = 16 * 1024 * 1024;
export const limit = '单张不超过 16 MiB，最长边 8192 像素，最多 1600 万像素。';

function checkSize(width: number, height: number) {
  if (!width || !height) throw new ImageIssue(damaged);
  if (Math.max(width, height) > 8192 || width * height > 16_000_000) throw new ImageIssue(limit);
}

// Read dimensions before allocating a bitmap. Skip JPEG metadata segments to find SOF.
function inspect(bytes: ArrayBuffer, name: string) {
  const v = new DataView(bytes);
  const n = bytes.byteLength;
  if (n < 8) throw new ImageIssue(damaged);
  if (v.getUint32(0) === 0x89504e47 && v.getUint32(4) === 0x0d0a1a0a) {
    if (!/\.png$/i.test(name)) throw new ImageIssue(formatError);
    if (n < 45 || v.getUint32(8) !== 13 || v.getUint32(12) !== 0x49484452) throw new ImageIssue(damaged);
    checkSize(v.getUint32(16), v.getUint32(20));
    for (let i = 33; i + 12 <= n;) {
      const size = v.getUint32(i),
        type = v.getUint32(i + 4);
      if (type === 0x6163544c) throw new ImageIssue('请先将动图导出为单张静态图片。');
      if (type === 0x49454e44 && !size && i + 12 === n) return 'image/png';
      i += 12 + size;
    }
    throw new ImageIssue(damaged);
  }
  if (v.getUint16(0) !== 0xffd8 || !/\.jpe?g$/i.test(name)) throw new ImageIssue(formatError);
  if (v.getUint16(n - 2) !== 0xffd9) throw new ImageIssue(damaged);
  for (let i = 2; i + 4 < n;) {
    if (v.getUint8(i) !== 0xff) break;
    while (i < n && v.getUint8(i) === 0xff) i++;
    if (i + 3 > n) break;
    const marker = v.getUint8(i++);
    const length = v.getUint16(i);
    if (length < 2 || i + length > n || marker === 0xda) break;
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker) && length >= 8) {
      checkSize(v.getUint16(i + 5), v.getUint16(i + 3));
      return 'image/jpeg';
    }
    i += length;
  }
  throw new ImageIssue(damaged);
}

export function usePicture() {
  const [picture, setPicture] = useState<Picture>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const revision = useRef(0);
  const clear = useCallback(() => {
    revision.current++;
    setPicture(undefined);
    setError('');
    setBusy(false);
  }, []);
  useEffect(() => {
    // A browser can keep this page alive in the back/forward cache.
    window.addEventListener('pagehide', clear);
    return () => {
      window.removeEventListener('pagehide', clear);
      revision.current++;
    };
  }, [clear]);
  useEffect(() => () => picture?.image.close(), [picture]);

  async function choose(source: File) {
    const request = ++revision.current;
    setError('');
    setBusy(true);
    try {
      if (source.size > maxBytes) throw new ImageIssue(limit);
      const data = await source.arrayBuffer();
      if (revision.current !== request) return;
      const type = inspect(data, source.name);
      // Keep the exact bytes we verified even if the source file changes on disk.
      const file = new File([data], source.name, { type });
      const image = await createImageBitmap(file);
      if (revision.current !== request) return image.close();
      try {
        checkSize(image.width, image.height);
      } catch (e) {
        image.close();
        throw e;
      }
      setPicture({ file, image, revision: request });
    } catch (e) {
      if (revision.current === request) {
        setError(e instanceof ImageIssue ? e.message : damaged);
      }
    } finally {
      if (revision.current === request) setBusy(false);
    }
  }
  return { picture, busy, choose, clear, error };
}
