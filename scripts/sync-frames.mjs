import { readFile, writeFile } from 'node:fs/promises';
const input = await readFile('../tupu/src/lib/media/extractVideoFrames.ts', 'utf8');
const media = "import { withRawEdit } from './imageVariant'";
if (!input.startsWith(media) || /\bimport\b/.test(input.slice(media.length)))
  throw Error('请检查新版视频提取器的依赖');
const adapter = `// Synced by scripts/sync-frames.mjs from tupu/src/lib/media/extractVideoFrames.ts.
// The classroom accepts only the bundled sample or an object URL from this browser.
import {coffeeUrl} from './frames';
import {toolbarClip} from './toolbar-model';
function withRawEdit(src:string){
  if (src !== coffeeUrl && src !== toolbarClip && !src.startsWith('blob:' + location.origin + '/')) throw Error('请在本机选择视频。');
  return src;
}`;
await writeFile('reader/extract-video-frames.ts', input.replace(media, adapter));
