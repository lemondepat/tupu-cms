import { build } from 'esbuild';
import { copyFile, mkdir, readFile, readdir, rename, rm, writeFile } from 'node:fs/promises';
import { basename, join } from 'node:path';

const outdir = 'public/reader';
const result = await build({
  entryPoints: ['reader/main.tsx'],
  bundle: true,
  platform: 'browser',
  target: 'es2022',
  format: 'esm',
  jsx: 'automatic',
  metafile: true,
  outdir,
  entryNames: 'app-[hash]',
  minify: true,
  legalComments: 'linked',
});
const assets = new Set(Object.keys(result.metafile.outputs).map(p => basename(p)));
const html = (await readFile('reader/index.html', 'utf8')).replace(/app\.(js|css)/g, (_, ext) => {
  const name = [...assets].find(file => file.startsWith('app-') && file.endsWith('.' + ext));
  if (!name) throw Error('Missing reader asset ' + ext);
  return name;
});
await mkdir(outdir, { recursive: true });
await copyFile('reader/favicon-32.png', join(outdir,'favicon-32.png'));
await writeFile(join(outdir,'index.next'), html);
await rename(join(outdir,'index.next'), join(outdir,'index.html'));
// 只清理由这个构建产生的旧文件，媒体库不在构建目录内。
for (const filename of await readdir(outdir)) {
  if (/^app-[A-Z0-9]+\.(css|js)(\.LEGAL\.txt)?$/.test(filename) && !assets.has(filename)) {
    await rm(join(outdir, filename));
  }
}
