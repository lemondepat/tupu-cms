// 按需运行 node scripts/sync-canvas-assets.mjs ../tupu，同步练习包额外用到的主站公开素材。
import { build } from 'esbuild';
import { copyFile, mkdir, lstat, writeFile } from 'node:fs/promises';
import { resolve, basename } from 'node:path';

const source = resolve(process.argv[2] || '../tupu');
const output = new URL('../public/learn/kits/', import.meta.url);
const files = [
  'tutorial/lesson02-seedream-55.png',
  'tutorial/lesson02-perfume.svg',
  'tutorial/lesson02-perfume.gif',
  'tutorial/lesson03-ref-scene.jpg',
  'tutorial/lesson05-narration.mp3',
  'tutorial/lesson06-reading.png',
  'tutorial/lesson06-dinner.png',
  'tutorial/wn-3d-lamp.glb',
  'tutorial/wn-bloom-bg.png',
  'learn/image-editor/poppy.png',
];
const { outputFiles } = await build({
  entryPoints: [resolve(source, 'src/lib/tutorial/layerSplitDrill.ts')],
  bundle: true,
  platform: 'node',
  format: 'esm',
  write: false,
});
const { createTutorialLayerSplitDoc } = await import(
  'data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64')
);
const poster = createTutorialLayerSplitDoc();
if (!poster?.base || poster.layers?.length !== 8) throw Error('主站海报图层已更新，请核对画布练习包');
const asAsset = url => {
  const file = files.find(name => '/' + name === url);
  if (!file) throw Error('未收录的海报素材 ' + url);
  return 'assets/' + basename(file);
};
poster.base.src = asAsset(poster.base.src);
for (const item of poster.layers) if (item.kind === 'image') item.src = asAsset(item.src);
for (const item of poster.sources) item.url = asAsset(item.url);
await mkdir(output, { recursive: true });
for (const file of files) {
  const path = resolve(source, 'public', file);
  if (!(await lstat(path)).isFile()) throw Error('无效素材 ' + path);
  await copyFile(path, new URL(basename(file), output));
}
await writeFile(new URL('bloom.json', output), JSON.stringify(poster, null, 2) + '\n');
console.log('已同步 %d 份画布素材及花展海报的 %d 个图层。', files.length, poster.layers.length);
