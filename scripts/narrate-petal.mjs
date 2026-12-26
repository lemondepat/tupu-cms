// The classroom text differs from the recorded UI. Read it locally, one step at a time.
import { build } from 'esbuild';
import { mkdir, readFile, copyFile, stat } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const toolbar = process.argv.includes('--toolbar');
const cat = process.argv.includes('--cat');
const facade = process.argv.includes('--facade');
const tulip = process.argv.includes('--tulip');
const citrus = process.argv.includes('--citrus');
const depth = process.argv.includes('--depth');
const videoFrames = process.argv.includes('--frames');
const sketch = process.argv.includes('--sketch');
const out = toolbar ? '.local/toolbar/audio' : cat
  ? '.local/cat/audio'
  : facade
    ? '.local/facade/audio'
    : tulip
      ? '.local/tulip/audio'
      : citrus
        ? '.local/citrus/audio'
        : depth
          ? '.local/depth/audio'
          : videoFrames
            ? '.local/frames/audio'
            : sketch
              ? '.local/sketch/audio'
              : '.local/petal/audio';
await mkdir(out, { recursive: true });
const ff = '.local/capture/node_modules/@ffmpeg-installer/darwin-arm64/ffmpeg';
const ffmpeg = process.env.FFMPEG || (existsSync(ff) ? ff : 'ffmpeg');
await build({
  entryPoints: [
    toolbar ? 'reader/toolbar-model.ts' : cat
      ? 'reader/cat-model.ts'
      : facade
        ? 'reader/facade-model.ts'
        : tulip
          ? 'reader/tulip.ts'
          : citrus
            ? 'reader/citrus-guide.ts'
            : depth
              ? 'reader/depth-guide.ts'
              : videoFrames
                ? 'reader/frames.ts'
                : sketch
                  ? 'reader/sketch.ts'
                  : 'reader/petal-guide.ts',
  ],
  outfile: out + '/guide.mjs',
  bundle: true,
  format: 'esm',
  platform: 'node',
});
const guides = await import(pathToFileURL(resolve(out + '/guide.mjs')).href);
function run(bin, params) {
  const r = spawnSync(bin, params);
  if (r.status !== 0) throw Error(bin + ' ' + (r.error?.message || r.stderr.toString().slice(-280)));
}
const files = [];
for (const lesson of JSON.parse(await readFile('public/learn/catalog.json', 'utf8'))) {
  if (
    toolbar ? lesson.id !== guides.toolbarId : cat
      ? lesson.id !== 'basics-image-i2i'
      : facade
        ? lesson.id !== 'design-color-hd'
        : tulip
          ? lesson.id !== 'design-inpaint-refine'
          : citrus
            ? lesson.id !== 'design-poster-layout'
            : depth
              ? lesson.id !== 'design-image-layers'
              : videoFrames
                ? lesson.id !== 'basics-video-frames'
                : sketch
                  ? lesson.id !== 'design-sketch-board'
                  : !['whatsnew-layer-split', 'whatsnew-transparent-png'].includes(lesson.id)
  )
    continue;
  for (const item of (toolbar ? guides.toolbarGuide : cat
    ? guides.catGuide
    : facade
      ? guides.facadeGuide
      : tulip
        ? guides.tulipGuide
        : citrus
          ? guides.citrusGuide
          : depth
            ? guides.depthGuide
            : videoFrames
              ? guides.frameGuide
              : sketch
                ? guides.sketchGuide
                : guides.petalGuide)(lesson).steps) {
    if (toolbar ? !/^\/learn\/audio\/whatsnew-toolbar-custom\/wn7-[a-z-]+\.mp3$/.test(item.audio) : !/^\/learn\/kits\/(?:whatsnew|design|basics)-[a-z0-9-]+-step-\d+\.mp3$/.test(item.audio))
      throw Error('请检查章节配音路径');
    const stem = out + '/' + item.audio.split('/').at(-1).slice(0, -4);
    const body = item.body
      .replaceAll('Shift', 'shift 键')
      .replaceAll('Esc', '退出键')
      .replaceAll('JPG', 'J P G')
      .replaceAll('PNG', 'P N G')
      .replaceAll('Seedance', 'See Dance')
      .replaceAll('Seedream', 'See Dream')
      .replaceAll('2.6 Flare', '二点六 Flare');
    run('say', ['-v', 'Tingting', '-r', '207', '-o', stem + '.aiff', body]);
    run(ffmpeg, [
      '-v',
      'error',
      '-y',
      '-i',
      stem + '.aiff',
      '-map_metadata',
      '-1',
      '-ar',
      '44100',
      '-c:a',
      'libmp3lame',
      '-b:a',
      '80k',
      stem + '.mp3',
    ]);
    run(ffmpeg, ['-v', 'error', '-i', stem + '.mp3', '-f', 'null', '-']);
    const n = (await stat(stem + '.mp3')).size;
    if (n < 24000) throw Error(item.title + ' 配音过短');
    files.push([stem + '.mp3', 'public' + item.audio]);
    console.log(item.title, n);
  }
}
if (
  files.length !==
  (toolbar ? 7 : cat ? 18 : facade || tulip ? 14 : citrus ? 16 : depth ? 13 : sketch || videoFrames ? 15 : 19)
)
  throw Error('请核对课程步骤');
if (process.argv.includes('--install')) for (const [from, to] of files) await copyFile(from, to);
