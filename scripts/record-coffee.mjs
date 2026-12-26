// Run from tupu-cms with ../tupu installed and Chrome available:
// FFMPEG=/path/to/ffmpeg node scripts/record-coffee.mjs
// Use --check for a quick, silent walkthrough with local screenshots only.
import { chromium } from '../../tupu/node_modules/playwright/index.mjs';
import { createServer } from '../../tupu/node_modules/vite/dist/node/index.js';
import { mockApi, workflow } from '../../tupu/scripts/test/layerSplitMenu.browser.mjs';
import { resolve } from 'node:path';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { spawn, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { once } from 'node:events';

const check = process.argv.includes('--check');
const installed = resolve('.local/capture/node_modules/@ffmpeg-installer/darwin-arm64/ffmpeg');
const ffmpeg = process.env.FFMPEG || (existsSync(installed) ? installed : 'ffmpeg');
const latteFiles = ['public/learn/media/latte-before.mp4', 'public/learn/media/latte-after.mp4'];
const latte = latteFiles.every(existsSync);
if ((!check || latte) && spawnSync(ffmpeg, ['-version']).status !== 0) {
  throw Error('请在 FFMPEG 环境变量中指定带 libx264 的 ffmpeg。');
}
await mkdir('.local', { recursive: true });
const catalog = JSON.parse(await readFile('public/learn/catalog.json'));
const lesson = catalog.find(l => l.id === 'whatsnew-seedance-video-edit');
if (lesson?.steps.length !== 9 || lesson.steps.some(s => !s.audio || !existsSync('public' + s.audio))) {
  throw Error('视频编辑跟练需要与步骤对应的 9 段本地讲解。');
}
// A separate Vite instance and a clean profile ensure only the practice fixture can run.
const root = resolve('../tupu');
const server = await createServer({
  root,
  cacheDir: resolve('.local/record-cache'),
  configFile: false,
  envFile: false,
  esbuild: { jsx: 'automatic' },
  server: { host: '127.0.0.1', port: 0, hmr: false, watch: null },
  logLevel: 'error',
  plugins: [
    {
      name: 'offline',
      configureServer(v) {
        v.middlewares.use('/api', (_req, res) => res.writeHead(404).end());
      },
    },
  ],
});
await server.listen();
const origin = server.resolvedUrls.local[0];
const b = await chromium.launch({ channel: 'chrome' });
const page = await b.newPage({
  viewport: { width: 1440, height: 810 },
  colorScheme: 'dark',
  serviceWorkers: 'block',
});
page.on('pageerror', e => console.log(e.message.slice(0, 135)));
page.setDefaultTimeout(4500);
await page.route('**/*', route =>
  route.request().url().startsWith(origin) ? route.continue() : route.abort(),
);
const canvas = structuredClone(workflow);
await mockApi(page, [], { canvas });
// The standard layer-split fixture only contains image models. Expose one video
// option so the tutorial's pre-generated drill can be used without any AI requests.
const model = {
  id: 'doubao-seedance-2-5-260628',
  maker: '字节跳动',
  provider: 'volcengine',
  output: 'video',
  inputs: ['text', 'image', 'video', 'audio'],
  label: 'Seedance 2.5',
  featured: true,
  status: 'enabled',
  limits: {
    durations: [5, 10, 15, 30],
    durationRange: { min: 4, max: 30 },
    resolutions: ['480p', '720p', '1080p', '4k'],
    ratios: ['16:9', '9:16', '1:1', '4:3', '3:4', '21:9'],
    maxInputImages: 30,
    maxInputVideos: 10,
    maxRefVideoSeconds: 30,
    maxInputAudios: 10,
    videoEdit: true,
    frameImages: true,
  },
  pricing: { yuanPerSecond: 0 },
};
await page.route('**/api/models*', r => r.fulfill({ json: { models: [model] } }));
await page.route('**/api/workspaces', r =>
  r.fulfill({
    json: {
      workspaces: [
        {
          id: 'personal',
          name: '我的空间',
          role: 'admin',
          isPersonal: true,
          isOwnPersonal: true,
          companyId: null,
        },
      ],
    },
  }),
);
await page.route('**/api/workflows', r => {
  if (r.request().method() !== 'POST') return r.fallback();
  const { title, data } = r.request().postDataJSON();
  Object.assign(canvas, { data, title, workspaceId: 'personal' });
  return r.fulfill({ json: { id: canvas.id, updatedAt: canvas.updatedAt } });
});
await page.route('**/api/workflows/' + canvas.id, r =>
  r.request().method() === 'PUT'
    ? r.fulfill({ json: { id: canvas.id, updatedAt: ++canvas.updatedAt } })
    : r.fallback(),
);
await page.route('**/api/rollouts*', r => r.fulfill({ json: { userId: 43, keys: ['canvasTutorial'] } }));
await page.addInitScript(() =>
  localStorage.setItem(
    'tupu.v1.tutorial.voice',
    JSON.stringify({ enabled: false, voiceKey: 'tuanzi', rate: 1 }),
  ),
);
const output = 'public/learn/recordings/' + lesson.id;
const staging = '.local/record-coffee-' + process.pid;
const wait = t => new Promise(done => setTimeout(done, Math.max(t, 0)));
const titles = [
  '先看原片和运镜',
  '区分改视频和参考生成',
  '选择合适的参考素材',
  '从原片接出视频节点',
  '把修改要求分成三段',
  '填入示例提示词',
  '检查模式并生成',
  '对比原片和成片',
  '回顾操作要点',
];
const audio = lesson.steps.map(s => 'public' + s.audio);
const chapters = [];
const frameRate = 24;
let clock,
  start,
  encoder,
  ready,
  timer,
  frame = 0,
  current,
  latest;
const now = () => performance.now();
async function record() {
  const cdp = await page.context().newCDPSession(page);
  encoder = spawn(
    ffmpeg,
    [
      '-hide_banner',
      '-loglevel',
      'error',
      '-y',
      '-f',
      'image2pipe',
      '-framerate',
      String(frameRate),
      '-c:v',
      'mjpeg',
      '-i',
      'pipe:0',
      '-an',
      '-c:v',
      'libx264',
      '-pix_fmt',
      'yuv420p',
      '-crf',
      '17',
      '-threads',
      '5',
      '-preset',
      'veryfast',
      staging + '.mp4',
    ],
    { stdio: ['pipe', 'inherit', 'inherit'] },
  );
  ready = once(encoder, 'close');
  encoder.stdin.on('error', e => console.error(e.message));
  cdp.on('Page.screencastFrame', ({ data, sessionId }) => {
    latest = Buffer.from(data, 'base64');
    cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
  });
  await cdp.send('Page.startScreencast', {
    format: 'jpeg',
    quality: 96,
    maxWidth: 1440,
    maxHeight: 810,
    everyNthFrame: 1,
  });
  latest = latest || (await page.screenshot({ type: 'jpeg', quality: 96 }));
  clock = now();
  timer = setInterval(() => {
    while (frame <= ((now() - clock) * frameRate) / 1000) {
      encoder.stdin.write(latest);
      frame++;
    }
  }, 18);
}
async function mux() {
  clearInterval(timer);
  encoder.stdin.end();
  if ((await ready)[0]) throw Error('录屏编码失败');
  // Each segment follows the actual UI transition, including time spent waiting for node focus.
  const streams = chapters.map(
    ({ seconds }, i) => '[' + (i + 1) + ':a]adelay=' + Math.round(1000 * seconds + 360) + '[s' + i + ']',
  );
  const mix =
    streams.join(';') +
    ';' +
    chapters.map((_, i) => '[s' + i + ']').join('') +
    'amix=inputs=' +
    chapters.length +
    ':duration=longest:normalize=0,volume=1.12,alimiter=limit=0.94:level=0,apad[voice]';
  const result = spawnSync(
    ffmpeg,
    [
      '-hide_banner',
      '-loglevel',
      'error',
      '-y',
      '-i',
      staging + '.mp4',
      ...audio.flatMap(file => ['-i', file]),
      '-filter_complex',
      mix,
      '-map',
      '0:v',
      '-map',
      '[voice]',
      '-c:v',
      'copy',
      '-c:a',
      'aac',
      '-b:a',
      '128k',
      '-movflags',
      '+faststart',
      '-shortest',
      staging + '-final.mp4',
    ],
    { stdio: 'inherit' },
  );
  if (result.status !== 0) throw Error('配音合成失败');
  await mkdir('public/learn/recordings', { recursive: true });
  await writeFile(staging + '.json', JSON.stringify(chapters, null, 2) + '\n');
  await rename(staging + '-final.mp4', output + '.mp4');
  await rename(staging + '.json', output + '.json');
}
const next = page.locator('.tutorial-foot button');
let pos = { x: 785, y: 495 };
async function move(x, y, duration = 650) {
  const then = now(),
    d = check ? 80 : duration;
  const from = { ...pos };
  while (now() - then < d) {
    const p = (now() - then) / d,
      e = p * p * (3 - 2 * p);
    await page.mouse.move(from.x + (x - from.x) * e, from.y + (y - from.y) * e - 12 * Math.sin(p * Math.PI));
    await wait(14);
  }
  await page.mouse.move(x, y);
  pos = { x, y };
}
async function point(loc, click = false, duration) {
  const box = await loc.boundingBox();
  if (!box) throw Error('目标未显示 ' + loc);
  await move(box.x + box.width / 2, box.y + box.height / 2, duration);
  if (click) {
    await wait(check ? 65 : 260);
    await page.mouse.down();
    await wait(95);
    await page.mouse.up();
  }
}
async function stage(n) {
  await page
    .locator('.tutorial-step-counter')
    .filter({ hasText: n + ' / 9' })
    .waitFor({ timeout: 5500 });
  start = now();
  current = n;
  if (n === 1) clock = start;
  const chapter = { seconds: Math.round((start - clock) / 10) / 100, title: titles[n - 1], step: n };
  chapters.push(chapter);
  console.log(chapter);
  await page
    .locator('#record-stage')
    .evaluate((el, text) => (el.textContent = text), '互动演练   /   0' + n + '    ' + titles[n - 1]);
  if (check) await page.screenshot({ path: '.local/record-check' + n + '.png' });
}
const at = sec => wait(check ? 170 : start + sec * 1000 - now());
async function advance(sec) {
  await at(sec);
  await point(next, true);
  await stage(current + 1);
}
try {
  if (latte) {
    for (const [i, file] of latteFiles.entries()) {
      const poster = staging + i + '.jpg';
      const preview = spawnSync(ffmpeg, [
        '-hide_banner',
        '-loglevel',
        'error',
        '-y',
        '-ss',
        '0.2',
        '-i',
        file,
        '-frames:v',
        '1',
        '-q:v',
        '2',
        poster,
      ]);
      if (preview.status) throw Error('无法读取素材 ' + file);
      await page.route('**/tutorial/' + ['lesson02-video.mp4', 'lesson05-video-edit.mp4'][i], r =>
        r.fulfill({ path: resolve(file) }),
      );
      await page.route(
        '**/tutorial/' + ['lesson02-frame-start.jpg', 'lesson05-video-edit-poster.jpg'][i],
        r => r.fulfill({ path: resolve(poster) }),
      );
    }
  }
  console.log(latte ? '使用本地拉花素材' : '使用主站内置演练素材');
  await page.goto(origin.slice(0, -1) + lesson.path);
  await page.locator('.tutorial-panel').waitFor();
  await page.addStyleTag({
    content: `
 .canvas-topbar-status,.presence-bar,.user-menu,.tutorial-voice-mute-btn,.tutorial-voice-rate-btn,.tutorial-replay-btn{display:none!important}
 #record-stage{position:fixed;z-index:999988;top:14px;left:50%;transform:translateX(-50%);border-radius:20px;color:white;background:#2b2d32;padding:8px 17px;border:1px solid #ffffff26;white-space:pre;font:500 15px -apple-system,"PingFang SC",sans-serif;pointer-events:none}
 #record-pointer{position:fixed;left:0;top:0;pointer-events:none;z-index:2147483646;width:28px;height:35px;filter:drop-shadow(0 1px 3px #0008)}
 #record-pointer:before{position:absolute;content:'';left:-21px;top:-21px;height:42px;width:42px;border-radius:50%;background:#f3c77329;box-shadow:inset 0 0 0 1px #ffda9777}
`,
  });
  await page.evaluate(() => {
    let el = document.createElement('div');
    el.id = 'record-stage';
    document.body.append(el);
    const pointer = document.createElement('div');
    pointer.id = 'record-pointer';
    pointer.innerHTML =
      '<svg viewBox="0 0 29 34"><path d="M2 2L24 19L14 20L21 30L15 33L9 22L2 28Z" fill="#fff" stroke="#141518" stroke-width="1.6" stroke-linejoin="round"/></svg>';
    document.body.append(pointer);
    addEventListener(
      'pointermove',
      event => (pointer.style.transform = 'translate(' + event.clientX + 'px,' + event.clientY + 'px)'),
      true,
    );
    addEventListener(
      'pointerdown',
      () => {
        const ripple = document.createElement('div');
        ripple.style.cssText =
          'position:absolute;left:-30px;top:-30px;width:60px;height:60px;border-radius:50%;box-shadow:0 0 0 3px #ffce76;background:#ffce7655';
        pointer.append(ripple);
        ripple
          .animate(
            [
              { transform: 'scale(.25)', opacity: 1 },
              { transform: 'scale(1.4)', opacity: 0 },
            ],
            450,
          )
          .finished.then(() => ripple.remove());
      },
      true,
    );
  });
  await page.mouse.move(pos.x, pos.y);
  await wait(1200);
  if (!check) await record();
  await stage(1);
  const videos = page.locator('.react-flow__node video');
  async function playback(i) {
    const clip = videos.nth(i);
    await point(clip, true);
    await clip.evaluate(v => {
      v.muted = true;
      if (v.paused) v.play().catch(() => {});
    });
  }
  await at(1.2);
  await playback(0);
  await move(810, 490);
  await advance(14);
  await at(1.4);
  await point(page.locator('.tutorial-concept-item').first());
  await at(5.7);
  await point(page.locator('.tutorial-concept-item').last());
  await advance(10.2);
  await at(3);
  await move(880, 392);
  await at(8.4);
  await playback(0);
  await move(840, 491);
  await advance(16.7);
  await at(1.6);
  await point(videos.first());
  await at(3.9);
  await point(page.locator('[data-tutorial-target=add-right]').first(), true, 470);
  await page.locator('.node-add-picker').waitFor();
  await at(6.45);
  await point(page.locator('.node-add-pick-item').filter({ hasText: '视频' }).first(), true, 420);
  await stage(5);
  await wait(680);
  await at(1);
  await point(page.locator('.tutorial-concept-item').first());
  await at(3.35);
  await point(page.locator('.tutorial-concept-item').nth(1));
  await at(5.3);
  await point(page.locator('.tutorial-concept-item').last());
  await advance(7.4);
  await wait(800);
  await at(1.2);
  await point(page.locator('[data-tutorial-target=prompt-input]').last());
  await at(4.4);
  await point(page.getByRole('button', { name: '一键填入示例提示词' }), true);
  await stage(7);
  await wait(900);
  await at(1.1);
  await point(page.locator('[data-tutorial-target=model-controls]').last());
  await at(3.3);
  await point(page.locator('[data-tutorial-target=run-btn]').last(), true);
  await stage(8);
  await wait(700);
  await move(885, 200, 420);
  await page.mouse.click(885, 200);
  await wait(450);
  await at(1.3);
  await playback(0);
  await playback(1);
  await move(819, 500);
  await at(9.45);
  await playback(1);
  await move(865, 477);
  await advance(16.35);
  await at(1.5);
  await move(900, 382);
  await at(11.7);
  if (!check) await mux();
} catch (e) {
  await page.screenshot({ path: staging + '-failure.png' }).catch(() => {});
  throw e;
} finally {
  clearInterval(timer);
  if (encoder && !encoder.stdin.writableEnded) encoder.stdin.end();
  await b.close();
  await server.close();
}
