// Record the real Tupu tutorial with its built-in local drill; no API or socket traffic leaves the test browser.
// Run from tupu-cms beside ../tupu. --check performs the UI assertions, --stage writes private review copies.
// Use --check --alternate to exercise a different model choice and an attempted format mismatch.
// FFMPEG=/path/to/ffmpeg node scripts/record-perfume.mjs
import { chromium } from '../../tupu/node_modules/playwright/index.mjs';
import { createServer } from '../../tupu/node_modules/vite/dist/node/index.js';
import { mockApi, workflow } from '../../tupu/scripts/test/layerSplitMenu.browser.mjs';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { spawn, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { once } from 'node:events';

const check = process.argv.includes('--check');
const alternate = check && process.argv.includes('--alternate');
const installed = resolve('.local/capture/node_modules/@ffmpeg-installer/darwin-arm64/ffmpeg');
const ffmpeg = process.env.FFMPEG || (existsSync(installed) ? installed : 'ffmpeg');
if (!check && spawnSync(ffmpeg, ['-version']).status !== 0) {
  throw Error('请在 FFMPEG 环境变量中指定带 libx264 的 ffmpeg。');
}
await mkdir('.local/perfume-film', { recursive: true });
const catalog = JSON.parse(await readFile('public/learn/catalog.json'));
const lesson = catalog.find(l => l.id === 'basics-prompt-models');
if (lesson?.steps.length !== 10 || lesson.steps.some(s => !s.audio || !existsSync('public' + s.audio))) {
  throw Error('香水选稿练习需要 10 段本地讲解。');
}
// A separate Vite instance and a clean profile ensure only the practice fixture can run.
const root = resolve('../tupu');
const server = await createServer({
  root,
  cacheDir: resolve('.local/perfume-film/cache'),
  configFile: false,
  envFile: false,
  // Include lazy modules from the node picker up front to avoid a late optimizer reload.
  optimizeDeps: {
    include: [
      'react',
      'react/jsx-dev-runtime',
      'react-dom/client',
      'zustand/react/shallow',
      'zustand/shallow',
      'zustand/vanilla',
      'rrweb',
      'fabric',
      '@google/model-viewer',
      'elkjs/lib/elk-api',
      'elkjs/lib/elk.bundled.js',
    ],
  },
  resolve: { dedupe: ['react', 'react-dom'] },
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
// Chrome's screencast uses the desktop scale, independently of Playwright screenshots.
const b = await chromium.launch({ channel: 'chrome', args: ['--force-device-scale-factor=1.25'] });
const page = await b.newPage({
  viewport: { width: 1536, height: 864 },
  deviceScaleFactor: 1.25,
  colorScheme: 'dark',
  serviceWorkers: 'block',
});
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.setDefaultTimeout(4600);
await page.route('**/*', route =>
  route.request().url().startsWith(origin) ? route.continue() : route.abort(),
);
const canvas = structuredClone(workflow);
const requests = [];
await mockApi(page, requests, { canvas });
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

// Only expose the three model configurations needed to exercise this lesson.
// This is a local UI fixture. There is no generator, pricing service or production user.
const flash = 'Seedream 5.0 Flash',
  still = 'Seedream 5.5',
  vector = 'Tupu Image 2.6 Flare';
const fixture = {
  status: 'enabled',
  output: 'image',
  inputs: ['text', 'image'],
  featured: false,
  pricing: {},
  provider: 'volcengine',
  maker: '字节跳动',
  limits: { maxInputImages: 10 },
};
await page.route('**/api/models*', r =>
  r.fulfill({
    json: {
      models: [
        { ...fixture, id: 'doubao-seedream-5-0-flash-260915', label: flash },
        { ...fixture, id: 'doubao-seedream-5-5-261028', label: still, featured: true, transparentPng: true },
        {
          ...fixture,
          id: 'gpt-image-2.6-flare',
          maker: 'Tupu Image',
          provider: 'openai',
          label: vector,
          limits: { maxInputImages: 16 },
          renderQualityLevels: ['low', 'medium', 'high', 'xhigh', 'max'],
          rasterFormats: ['jpeg', 'webp'],
          transparentPng: true,
          outputFormats: ['svg', 'gif'],
        },
      ],
    },
  }),
);
const jobs = [];
const remote = [];
const routes = [];
// Only synthetic canvas state and browser event logs can reach the in-memory API stub.
const mockSaves = new Set([
  'POST /api/workflows',
  'POST /api/replay/events',
  'PUT /api/workflows/' + canvas.id,
]);
await page.routeWebSocket('**/*', socket => socket.close());
await page.route('**/*', route => {
  const req = route.request(),
    url = new URL(req.url());
  if (!req.url().startsWith(origin)) {
    remote.push(url.origin);
    return route.abort();
  }
  if (url.pathname.startsWith('/api/')) {
    const operation = req.method() + ' ' + url.pathname;
    routes.push(operation);
    if (req.method() !== 'GET' && !mockSaves.has(operation)) {
      jobs.push(url.pathname);
      return route.abort();
    }
  }
  return route.fallback();
});
const output =
  (process.argv.includes('--stage') ? '.local/perfume-film/' : 'public/learn/recordings/') + lesson.id;
const staging = '.local/perfume-film/run-' + process.pid;
const wait = t => new Promise(done => setTimeout(done, Math.max(t, 0)));

const titles = [
  '为香水建立图片节点',
  '把材质和光线写进提示词',
  '用「多选」配好两款模型',
  '用同一段提示词对照两张图',
  '比较瓶盖和玻璃，设为主图',
  '回到单选，开启透明背景',
  '去掉台面和背景，试做透明 PNG',
  '选择 SVG，试做矢量图标',
  '设置 GIF，检查循环高光',
  '回看五版历史，保留画布',
];
const audio = lesson.steps.map(s => 'public' + s.audio);
const duration = file => {
  const pcm = spawnSync(ffmpeg, [
    '-loglevel',
    'error',
    '-i',
    file,
    '-vn',
    '-ac',
    '1',
    '-ar',
    '8000',
    '-f',
    's16le',
    'pipe:1',
  ]);
  if (pcm.status || !pcm.stdout?.length) throw Error('无法读取录音 ' + file);
  return pcm.stdout.length / 16000;
};
const speechLength = check ? [] : audio.map(duration);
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
    maxWidth: 1920,
    maxHeight: 1080,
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

// Timing follows the voiced phrases of the local course MP3s (not estimated from character counts).
const transcript = {
  'create-image-node': [
    [0, '同一瓶香水，哪个模型能拍出你想要的磨砂质感？'],
    [4.33, '双击画布空白处，选择「图片」。'],
    [7.58, '我们会在这个节点上比较两款模型，'],
    [10.42, '再试三种输出格式。'],
  ],
  'prompt-perfume': [
    [0, '先写主体和材质，'],
    [1.74, '再补充场景、光线和镜头。'],
    [4.33, '比如「磨砂玻璃、柔和顶光」'],
    [7.21, '能让人想象出瓶身的质感。'],
    [9.26, '试着自己写，或点「一键填入示例提示词」。'],
  ],
  'models-pair': [
    [0, '点提示词框下方的模型名，打开「多选」。'],
    [3.77, '建议只勾选 Seedream 5.0 Flash 和 Seedream 5.5，'],
    [8.17, '取消其他勾选，再点「确定」。'],
  ],
  'generate-pair': [
    [0, '保持提示词和画幅不变，点「生成」。'],
    [3.77, '每个模型各出一张，'],
    [5.39, '看看哪张更接近你写的磨砂瓶身和原木瓶盖。'],
  ],
  'pick-main': [
    [0, '点图片下方的两张缩略图，'],
    [2.63, '轮流看瓶身边缘的光和瓶盖上的木纹。'],
    [6.22, '选中更符合要求的一张，'],
    [8.34, '再点「设为主图」。'],
    [10.33, '另一张仍保存在历史里。'],
  ],
  'transparent-settings': [
    [0, '想把香水瓶放到不同底色的海报上，'],
    [3.01, '可以生成透明 PNG。'],
    [5.11, '点「已选 2 个模型」，'],
    [6.97, '再点一次「多选」关闭多选。'],
    [9.71, '选 Seedream 5.5，打开「透明背景」。'],
  ],
  'generate-png': [
    [0, '把提示词里的台面和背景去掉，'],
    [2.83, '只保留一只完整的香水瓶。'],
    [5.16, '点「一键填入示例提示词」，再点「生成」。'],
    [8.96, '看看瓶子周围是否留出了透明区域。'],
  ],
  'generate-svg': [
    [0, '换成 Tupu Image 2.6 Flare。'],
    [2.91, '点显示「PNG」的输出格式菜单，'],
    [5.92, '选「SVG」。'],
    [7.44, '填入下方示例，再点「生成」。'],
    [10.28, '用简洁的轮廓和色块画图标，'],
    [13.11, '放大后边缘依然清晰。'],
  ],
  'generate-gif': [
    [0, '把输出格式切换为「GIF」。'],
    [2.74, '填入下方示例，'],
    [4.22, '写清楚哪些地方保持不动、哪里需要动。'],
    [7.59, '用默认的 9 帧、每帧 200 毫秒，'],
    [10.29, '点「生成」，看一轮 1.8 秒的循环动画。'],
  ],
  finish: [
    [0, '你用同一段提示词比较了两款模型，'],
    [3.02, '还做出了三种素材。'],
    [4.94, '点图片上的历史张数，就能回看每一版。'],
    [8.55, '点「完成」保留这张画布。'],
  ],
};

function subtitles(segments, steps) {
  const format = ms => new Date(ms).toISOString().slice(11, 23);
  const vtt = ['WEBVTT'];
  let last = -1;
  for (const { file, start } of segments) {
    const step = steps.find(s => 'public' + s.audio === file);
    const cues = transcript[step?.id || 'demo'];
    assert.ok(cues, '请核对录音和字幕 ' + file);

    assert.equal(
      cues
        .map(([, line]) => line)
        .join('')
        .replace(/\s/g, ''),
      step.body.replace(/\s/g, ''),
      '请核对讲解词与字幕 ' + file,
    );
    const base = start;
    const length = duration(file);
    for (const [i, [offset, text]] of cues.entries()) {
      const from = Math.round((base + offset) * 1000);
      const to = Math.round((base + (cues[i + 1]?.[0] ?? length)) * 1000) - 10;
      assert.ok(from >= last && to > from, '请核对字幕时间 ' + text);
      // The native player draws captions over the format picker, GIF timing controls and history strip.
      const above =
        ['transparent-settings', 'generate-svg', 'generate-gif'].includes(step.id) ||
        (step.id === 'generate-png' && i >= 2) ||
        (step.id === 'finish' && i < cues.length - 1);
      const placement = above ? ' line:5% position:38% size:74%' : '';
      vtt.push(format(from) + ' --> ' + format(to) + placement + '\n' + text);
      last = to;
    }
  }
  return vtt.join('\n\n') + '\n';
}

async function mux() {
  clearInterval(timer);
  encoder.stdin.end();
  if ((await ready)[0]) throw Error('录屏编码失败');
  // Each segment follows the actual UI transition, including time spent waiting for node focus.

  const segments = chapters.map(({ seconds }, i) => ({ file: audio[i], start: seconds + 0.36 }));
  assert.equal(segments.length, 10);
  await writeFile(staging + '-timing.json', JSON.stringify(segments, null, 2));
  for (const [i, clip] of segments.entries()) {
    const end = clip.start + duration(clip.file);
    const next = segments[i + 1]?.start ?? frame / frameRate;
    assert.ok(end <= next, '配音时间重叠 ' + clip.file);
  }
  const streams = segments.map(
    ({ start }, i) =>
      '[' +
      (i + 1) +
      ':a]aformat=sample_rates=48000:channel_layouts=mono,adelay=' +
      Math.round(1000 * start) +
      ':all=1[s' +
      i +
      ']',
  );
  const mix =
    streams.join(';') +
    ';' +
    segments.map((_, i) => '[s' + i + ']').join('') +
    'amix=inputs=' +
    segments.length +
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
      ...segments.flatMap(({ file }) => ['-i', file]),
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
  const poster = spawnSync(
    ffmpeg,
    [
      '-loglevel',
      'error',
      '-y',
      '-ss',
      String(chapters[4].seconds + 3.0),
      '-i',
      staging + '-final.mp4',
      '-frames:v',
      '1',
      '-q:v',
      '2',
      staging + '.jpg',
    ],
    { stdio: 'inherit' },
  );
  if (poster.status !== 0 || !existsSync(staging + '.jpg')) throw Error('未能截取封面');
  if (!process.argv.includes('--stage')) await mkdir('public/learn/recordings', { recursive: true });
  await writeFile(staging + '.json', JSON.stringify(chapters, null, 2) + '\n');

  await writeFile(staging + '.zh-CN.vtt', subtitles(segments, lesson.steps));
  await rename(staging + '.zh-CN.vtt', output + '.zh-CN.vtt');
  await rename(staging + '.jpg', output + '.jpg');
  await rename(staging + '-final.mp4', output + '.mp4');
  await rename(staging + '.json', output + '.json');
}
const next = page.locator('.tutorial-foot button').filter({ hasText: '完成' });
let pos = { x: 785, y: 495 };
async function move(x, y, duration = 650, arc = 12) {
  const then = now(),
    d = check ? 80 : duration;
  const from = { ...pos };
  while (now() - then < d) {
    const p = (now() - then) / d,
      e = p * p * (3 - 2 * p);
    await page.mouse.move(from.x + (x - from.x) * e, from.y + (y - from.y) * e - arc * Math.sin(p * Math.PI));
    await wait(14);
  }
  await page.mouse.move(x, y);
  pos = { x, y };
}
async function point(loc, click = false, duration) {
  await loc.waitFor({ state: 'visible' });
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
const q = selector => page.locator(selector);

const step = n =>
  q('.tutorial-step-counter')
    .filter({ hasText: new RegExp('^' + n + ' / 10$') })
    .waitFor();
const at = (seconds, quick = 105) => wait(check ? quick : start + seconds * 1000 - now());
const snap = async name => {
  if (!check) return;
  await wait(180);
  await page.screenshot({ path: '.local/perfume-film/check-' + (alternate ? 'other-' : '') + name + '.png' });
};
const note = async title =>
  page.locator('#record-stage').evaluate(
    (el, { n, title }) => {
      const number = document.createElement('strong');
      number.textContent = '第 ' + String(n).padStart(2, '0') + ' 章';
      el.replaceChildren(number, document.createTextNode(title));
    },
    { n: current, title },
  );
async function stage(n) {
  // 主站演练会自动推进。等用户看完当步操作再切片中章节。
  await step(n);
  if (!check && n > 1) await at(speechLength[n - 2] + 0.79);
  current = n;
  await note(titles[n - 1]);
  start = now();
  if (n === 1) clock = start;
  // Chapter playback pauses 80 ms before this mark. Allow the new banner to be captured
  // without showing it on the final paused frame of the previous chapter.
  const chapter = {
    seconds: n === 1 ? 0 : Math.round((start - clock + 63) / 10) / 100,
    title: titles[n - 1],
    step: n,
  };
  chapters.push(chapter);
  console.log(chapter);
  await snap(n);
}

async function caption(text = '') {
  await page.evaluate(text => {
    document.querySelector('#record-caption')?.remove();
    if (!text) return;
    const el = document.createElement('div');
    el.id = 'record-caption';
    el.textContent = text;
    document.body.append(el);
  }, text);
}

const pause = ms => wait(check ? Math.min(360, ms) : ms);
const actor = selector => page.locator('.tutorial-panel ' + selector);

const count = q('[aria-label="单次生成数量"]');
const gallery = q('.hgal-thumb');
const outcomes = ['style-v1.jpg', 'seedream-55.png', 'perfume.png', 'perfume.svg', 'perfume.gif'].map(
  name => '/tutorial/lesson02-' + name,
);
const chooseOption = async (element, name) => {
  await point(element, true);
  await point(page.getByText(name, { exact: true }), true);
};
const verifyShot = async i => {
  await page.waitForFunction(
    src =>
      [...document.querySelectorAll('.image-frame img')].some(
        img => img.getAttribute('src') === src && img.complete && img.naturalWidth > 100,
      ),
    outcomes[i],
  );
  assert.equal(await q('.frame-count').textContent(), Math.max(2, i + 1) + '张');
};
const fill = actor('button').filter({ hasText: '一键填入示例提示词' });
const mp = q('.mp-trigger');
const maker = name => q('.mp-nav-name').filter({ hasText: name });
const multi = q('.mp-search button').filter({ hasText: '多选' });
const confirm = q('.mp-multi-actions button').filter({ hasText: '确定' });
const model = name => q('.mp-card-pick').filter({ hasText: name });
const run = q('[data-tutorial-target="run-btn"]');
const main = q('.image-frame img').first();
const candidate = q('.candidate-thumb');
const format = q('[aria-label="输出格式"]');
const transparent = q('.format-options [role="switch"]');
async function inspect(label) {
  await wait(250);
  await snap(label);
  const info = await page.evaluate(() => ({
    step: document.querySelector('.tutorial-step-counter')?.innerText,
    controls: document.querySelector('[data-tutorial-target=model-controls]')?.innerText,
    lesson: document.querySelector('.tutorial-panel')?.innerText,
    active: document.querySelector('.image-frame img')?.getAttribute('src'),
    thumbnails: Array.from(document.querySelectorAll('.candidate-thumb,.hgal-thumb'), e => [
      e.title,
      e.innerText,
      e.className,
      e.querySelector('img')?.getAttribute('src'),
    ]),
    picks: Array.from(document.querySelectorAll('.mp-card'), e => [
      e.innerText,
      e.querySelector('input')?.checked,
      e.querySelector('[role=checkbox]')?.ariaChecked,
    ]),
    toggle: document.querySelector('.format-options')?.outerHTML?.slice(0, 520),
    history: document.querySelector('.frame-count')?.innerText,
  }));
  await writeFile(staging + '-' + label + '.json', JSON.stringify(info, null, 2));
  console.log('Checked', label, info.step, info.active, info.history);
  return info;
}
try {
  await page.goto(origin.slice(0, -1) + lesson.path);
  await page.locator('.tutorial-panel').waitFor();
  await page.addStyleTag({
    content: `
 .canvas-topbar-status,.presence-bar,.user-menu,.tutorial-voice-mute-btn,.tutorial-voice-rate-btn,.tutorial-replay-btn{display:none!important}

 .user-trigger{display:none!important}
 #record-stage{position:fixed;z-index:2147483643;top:0;left:50%;transform:translateX(-50%);border-radius:0 0 14px 14px;
 display:flex;align-items:center;gap:14px;color:#fff;background:#17181d;box-shadow:0 5px 20px #10111735;line-height:1;
 padding:6px 19px 8px;border:1px solid #ffffff23;border-top:none;white-space:pre;font:500 16px -apple-system,"PingFang SC",sans-serif;pointer-events:none}
 #record-stage strong{font-size:15px;font-variant-numeric:tabular-nums;color:#ffdf9b;}
 .mp-price{visibility:hidden}
 #record-caption{position:fixed;left:570px;top:51px;transform:translateX(-50%);pointer-events:none;z-index:2147483641;
 font:500 20px/1.5 -apple-system,"PingFang SC",sans-serif;color:#ffe0ac;white-space:nowrap;
 padding:11px 20px;border-radius:14px;background:#1a1b20f0;border:1px solid #ffdb9b30;box-shadow:0 4px 15px #0f111522}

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

  if (!check) {
    current = 1;
    await note(titles[0]);
    await wait(140);
    await record();
  }
  await stage(1);
  assert.match(await q('.tutorial-panel').innerText(), /演练 · 0金币/);
  await at(0.4);
  await caption('本机演练用固定样图。先比较主图，再试三种输出格式。');
  await at(4.16);
  await move(550, 307);
  await page.mouse.dblclick(550, 307, { delay: 60 });
  await q('.node-picker').waitFor();
  await snap('types');
  await at(6.14);
  await point(q('.node-picker-item').filter({ hasText: '图片' }).first(), true);
  await at(9.35);
  await caption();
  await stage(2);
  await at(1.1, 920);
  await point(q('[data-tutorial-target="prompt-input"]').first());
  await at(4.2);
  await move(1250, 334);
  await caption('选稿时，重点看磨砂玻璃和木质瓶盖。');
  await at(10.6);
  await caption();
  await point(fill, true);
  await stage(3);
  if (alternate) {
    await wait(1010);
    await chooseOption(count, '×2');
    assert.equal(await count.innerText(), '×2');
  }
  await at(0.52, 680);
  await point(mp, true);
  await inspect('choose');
  assert.equal(await multi.isDisabled(), false);
  await at(2.32);
  await point(multi, true);
  await inspect('multi');
  await at(3.81);
  await caption('从「字节跳动」找到两款 Seedream。本课仅列三款模型。');
  await point(maker('字节跳动'), true);
  await at(5.06);
  await point(model(flash), true);
  await at(6.58);
  await point(model(still), alternate);
  if (alternate) {
    await q('.mp-search input').fill('fla');
    await point(model(vector), true);
  }
  const chosen = await inspect('pair');
  assert.deepEqual(
    chosen.picks.filter(p => p[1]).map(p => p[0]),
    [flash, alternate ? vector : still],
  );
  await at(9.11);
  await caption();
  await point(confirm, true);
  await stage(4);
  await at(2.32, 680);
  assert.equal(await count.isDisabled(), true);
  assert.equal(await count.innerText(), '×1');
  assert.equal(await format.count(), 0);
  await point(run, true);
  await pause(1550);
  await inspect('generated');
  await at(6);
  await caption('缩略图下方的模型名对应各自的演练样片。');
  await at(9.1);
  await caption();
  await stage(5);
  await at(0.55, 900);
  await verifyShot(0);
  assert.deepEqual(await candidate.allInnerTexts(), [flash, still]);
  await point(candidate.nth(1), true);
  await verifyShot(1);
  await inspect('preview-2');
  await at(3.56);
  await point(candidate.first(), true);
  await inspect('preview-1');
  await verifyShot(0);
  await step(5);
  await at(6.8);
  await point(candidate.nth(1), true);
  await verifyShot(1);
  await at(8.72);
  await point(q('.candidate-commit'), true);
  await inspect('committed');
  await stage(6);
  await at(5.5, 760);
  await verifyShot(1);
  assert.equal(await candidate.count(), 0);
  await point(mp, true);
  assert.equal(await multi.getAttribute('aria-pressed'), 'true');
  await at(7.08);
  await point(multi, true);
  await inspect('single');
  await at(9.86);
  await point(model(still), true);
  await inspect('transparent');
  await at(11.89);
  await point(transparent, true);
  await stage(7);
  await at(0.55);
  await caption('这一步用新提示词生成插画，两张照片都留在历史里。');
  await at(5.15, 520);
  await caption();
  await at(5.62);
  assert.equal(await transparent.getAttribute('aria-checked'), 'true');
  await point(fill, true);
  await at(8.12);
  await point(run, true);
  await pause(1050);
  await inspect('png');
  await stage(8);
  await at(0.52, 680);
  await verifyShot(2);
  await point(mp, true);
  await at(1.8);
  await point(maker('Tupu Image'), true);
  await at(2.94);
  await point(model(vector), true);
  await inspect('flare');
  assert.equal(await transparent.getAttribute('aria-checked'), 'true');
  if (alternate) {
    await chooseOption(format, 'WebP');
    assert.equal(await transparent.getAttribute('aria-checked'), 'true');
    await inspect('webp');
    await chooseOption(format, 'JPG');
    assert.equal(await transparent.count(), 0);
    await inspect('jpg');
    await point(run, true);
    await wait(700);
    await step(8);
    await verifyShot(2);
    await inspect('mismatch');
    await chooseOption(format, 'PNG');
    assert.equal(await transparent.getAttribute('aria-checked'), 'false');
  }
  await at(4.44);
  await point(format, true);
  await inspect('formats');
  await at(5.73);
  await point(page.getByText('SVG', { exact: true }), true);
  await at(6.95);
  await point(fill, true);
  await inspect('svg-prompt');
  await at(8.43);
  await point(run, true);
  await pause(1080);
  await inspect('svg');
  await at(11.8);
  await verifyShot(3);
  await point(main);
  await stage(9);
  await at(0.4, 660);
  await verifyShot(3);
  await point(format, true);
  await at(1.5);
  await point(page.getByText('GIF', { exact: true }), true);
  await inspect('gif-prompt');
  await at(2.81);
  await point(fill, true);
  const frames = q('[aria-label="GIF 帧数"]'),
    durationKey = q('[aria-label="GIF 每帧时长"]');
  assert.equal(await frames.innerText(), '9');
  assert.equal(await durationKey.innerText(), '200 ms');
  if (alternate) {
    await chooseOption(frames, '12');
    await chooseOption(durationKey, '300 ms');
    assert.match(await q('.format-total').innerText(), /3.6/);
    await inspect('custom-gif');
  }
  await at(7.05);
  await point(frames);
  await at(8.32);
  await point(durationKey);
  await at(10.12);
  await point(run, true);
  await pause(1250);
  await inspect('gif');
  await stage(10);
  await at(3.52, 790);
  await verifyShot(4);
  await point(q('.frame-btn--count'), true);
  const all = await inspect('history');
  assert.deepEqual(
    all.thumbnails.map(info => info[3]),
    outcomes,
  );
  assert.equal(await q('.hgal-set-main').isDisabled(), true);
  await at(5.41);
  await point(gallery.nth(1), true);
  assert.equal(await q('.hgal-set-main').isDisabled(), false);
  assert.equal(await q('.hgal-thumb.is-main img').getAttribute('src'), outcomes[4]);
  await inspect('history-preview');
  if (alternate) {
    await point(q('.hgal-set-main'), true);
    await q('.hgal-set-main').waitFor({ state: 'hidden' });
    await wait(450);
    const restored = await inspect('restored');
    assert.equal(restored.active, outcomes[1]);
    assert.equal(restored.history, '5张');
    assert.match(restored.controls, /GIF/);
  } else {
    await at(7.44);
    await page.keyboard.press('Escape');
    await wait(250);
    await verifyShot(4);
    await inspect('ready');
  }
  await at(9.2);
  await q('#record-stage').evaluate(el => (el.style.display = 'none'));
  await point(next, true);
  await q('.tutorial-panel').waitFor({ state: 'hidden' });
  await snap('complete');
  await at(13.6);
  console.log('Done', remote, jobs, errors);
  assert.deepEqual(jobs, []);
  assert.deepEqual(remote, []);
  assert.deepEqual(errors, []);
  assert.deepEqual(requests, []);
  if (!check) await mux();
} catch (e) {
  await page.screenshot({ path: staging + '-failure.png' }).catch(() => {});
  console.log(staging);
  console.log((await q('body').innerText()).slice(-960));
  throw e;
} finally {
  clearInterval(timer);
  await writeFile(
    staging + '-requests.json',
    JSON.stringify({ remote, jobs, errors, routes: [...new Set(routes)] }, null, 2),
  );
  if (encoder && !encoder.stdin.writableEnded) encoder.stdin.end();
  await b.close();
  await server.close();
}
