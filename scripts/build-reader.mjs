import { searchCues } from './search-captions.mjs';
import { prepareLamp } from './prepare-lamp.mjs';
import { build } from 'esbuild';
import { readFile, writeFile, readdir, stat } from 'node:fs/promises';

// Bind chapter metadata to matching local videos at build time. Do not load private drafts.
const dir = 'public/learn/recordings/';
const catalog = JSON.parse(await readFile('public/learn/catalog.json', 'utf8'));
const films = {};
const narration = {};
for (const name of ['selection-history', 'review-host', 'review-guest', 'coffee-handoff', 'studio-depth', 'citrus-type', 'tulip-board', 'facade-studio', 'cat-studio', 'toolbar-studio', 'welcome-studio', 'library-studio', 'recovery-studio']) {
  const src = '/learn/kits/' + name;
  const extra = src + '.zh-CN.vtt';
  const cues = searchCues(await readFile('public' + extra, 'utf8'), extra);
  const chapters = JSON.parse(await readFile('public' + src + '.json', 'utf8'));
  if (
    !Array.isArray(chapters) ||
    chapters.length === 0 ||
    chapters.some(
      (ch, i) =>
        ch.step !== i + 1 ||
        !ch.title ||
        !Number.isFinite(ch.seconds) ||
        (i === 0 ? ch.seconds !== 0 : ch.seconds <= chapters[i - 1].seconds) ||
        !cues.some(([ms]) => ms >= ch.seconds * 1000 && ms < (chapters[i + 1]?.seconds ?? Infinity) * 1000),
    ) ||
    !(await stat('public' + src + '.mp4')).size ||
    !(await stat('public' + src + '.jpg')).size
  )
    throw Error('请检查教学片和章节 ' + name);
  narration[extra] = cues;
}
for (const file of await readdir(dir)) {
  if (!/^[a-z0-9-]+\.json$/.test(file)) continue;
  const id = file.slice(0, -5);
  const lesson = catalog.find(l => l.id === id);
  const chapters = JSON.parse(await readFile(dir + file, 'utf8'));
  if (
    !lesson ||
    !(await stat(dir + id + '.mp4')).size ||
    !Array.isArray(chapters) ||
    !chapters.length ||
    chapters.some(
      (c, i) =>
        !Number.isFinite(c.seconds) ||
        c.seconds < 0 ||
        !c.title?.trim() ||
        (i > 0 && c.seconds <= chapters[i - 1].seconds) ||
        !Number.isInteger(c.step) ||
        !lesson.steps[c.step - 1],
    )
  )
    throw Error('请检查教学录屏及章节 ' + id);
  const poster = await stat(dir + id + '.jpg')
    .then(() => '/learn/recordings/' + id + '.jpg')
    .catch(error => {
      if (error.code !== 'ENOENT') throw error;
      return id === 'whatsnew-seedance-video-edit' ? '/learn/media/latte-after.jpg' : undefined;
    });
  const captionFile = id + '.zh-CN.vtt';
  const captions = await readFile(dir + captionFile, 'utf8')
    .then(text => {
      narration['/learn/recordings/' + captionFile] = searchCues(text, captionFile);
      return '/learn/recordings/' + captionFile;
    })
    .catch(error => {
      if (error.code !== 'ENOENT') throw error;
    });
  films[id] = { path: lesson.path, url: '/learn/recordings/' + id + '.mp4', poster, captions, chapters };
}
const indexPath = 'public/learn/recordings-index.json';
const inventory = JSON.stringify(Object.values(films), null, 2) + '\n';
if ((await readFile(indexPath, 'utf8').catch(() => '')) !== inventory) await writeFile(indexPath, inventory);

await prepareLamp();
const result = await build({
  entryPoints: ['reader/main.tsx'],
  bundle: true,
  platform: 'browser',
  target: 'es2022',
  format: 'esm',
  splitting: true,
  chunkNames: 'chunks/[name]-[hash]',
  jsx: 'automatic',
  define: { __LECTURES__: JSON.stringify(films), __NARRATION__: JSON.stringify(narration) },
  metafile: true,
  outdir: 'public/reader',
  entryNames: 'app-[hash]',
  minify: true,
  legalComments: 'linked',
  logLevel: 'info',
});
const assets = Object.keys(result.metafile.outputs);
const html = (await readFile('reader/index.html', 'utf8')).replace(/app\.(js|css)/g, (_, ext) => {
  const path = assets.find(file => file.startsWith('public/reader/app-') && file.endsWith('.' + ext));
  if (!path) throw Error('Missing reader asset ' + ext);
  return path.slice('public/reader/'.length);
});
await writeFile('public/reader/index.html', html);
