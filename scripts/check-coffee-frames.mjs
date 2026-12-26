// Check the deployed five stills against their corresponding presentation times.
// Keep replacement JPEGs private until an editor has checked the rim coordinates.
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import sharp from 'sharp';

const fallback = '.local/capture/node_modules/@ffmpeg-installer/darwin-arm64/ffmpeg';
const ff = process.env.FFMPEG || (existsSync(fallback) ? fallback : 'ffmpeg');
const target = '.local/frames/resampled/';
const sample = 'public/learn/media/lesson02-video.mp4';
const raw = { width: 1280, height: 720, channels: 3 };
const bytes = raw.width * raw.height * raw.channels;
const result = spawnSync(
  ff,
  [
    '-hide_banner',
    '-loglevel',
    'info',
    '-i',
    sample,
    '-an',
    '-vf',
    'showinfo,select=not(mod(n\\,30)),format=rgb24',
    '-vsync',
    '0',
    '-f',
    'rawvideo',
    'pipe:1',
  ],
  { maxBuffer: bytes * 6 },
);
if (result.error) throw result.error;
const log = result.stderr.toString('utf8');
assert.equal(result.status, 0, log.slice(-400));
assert.doesNotMatch(log, /Stream #0:\d+.*Audio:/);
const times = [...log.matchAll(/\bn:\s*(\d+)\s+pts:\s*(-?\d+)\s+pts_time:\s*([-\d.]+)/g)];
assert.equal(times.length, 121, '课程样片帧数有变，请复核运镜标尺和讲解');
times.forEach((m, i) =>
  assert.ok(Number(m[1]) === i && Math.abs(Number(m[3]) - i / 24) < 0.0001, '检查第 ' + (i + 1) + ' 帧时间'),
);
assert.equal(result.stdout.length, bytes * 5, '检查解码输出和样片尺寸');
await mkdir(target, { recursive: true });
for (let i = 0; i < 5; i++) {
  const file = 'coffee-frame-' + i + '.jpg';
  const image = await sharp(result.stdout.subarray(i * bytes, (i + 1) * bytes), { raw })
    .jpeg({ quality: 94, chromaSubsampling: '4:4:4' })
    .toBuffer();
  await writeFile(target + file, image);
  const decode = (path) => sharp(path).removeAlpha().raw().toBuffer();
  const [now, old] = await Promise.all([decode(image), decode('public/learn/kits/' + file)]);
  assert.equal(old.length, bytes);
  const delta = old.reduce((sum, value, j) => sum + Math.abs(value - now[j]), 0) / bytes;
  console.log(file, 1 + 30 * i, i * 1.25, delta.toFixed(4));
  assert.ok(delta < 1, '第 ' + (i * 30 + 1) + ' 帧与上线前的审片图不同，请重新核对');
}
