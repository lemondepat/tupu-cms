// Record the real Tupu tutorial with its built-in local drill; no API or socket traffic leaves the test browser.
// Run from tupu-cms beside ../tupu. --check performs the UI assertions, --stage writes private review copies.
// Use --check --direct to generate without changing resolution, or --check --alternate to leave the switch off.
// FFMPEG=/path/to/ffmpeg node scripts/record-transparent.mjs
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
const direct = alternate || (check && process.argv.includes('--direct'));
const installed = resolve('.local/capture/node_modules/@ffmpeg-installer/darwin-arm64/ffmpeg');
const ffmpeg = process.env.FFMPEG || (existsSync(installed) ? installed : 'ffmpeg');
if (!check && spawnSync(ffmpeg, ['-version']).status !== 0) {
  throw Error('请在 FFMPEG 环境变量中指定带 libx264 的 ffmpeg。');
}
await mkdir('.local/clear-film', { recursive: true });
const catalog = JSON.parse(await readFile('public/learn/catalog.json'));
const lesson = catalog.find((l) => l.id === 'whatsnew-transparent-png');
if (lesson?.steps.length !== 10 || lesson.steps.some((s) => !s.audio || !existsSync('public' + s.audio))) {
  throw Error('透明底花朵练习需要 10 段本地讲解。');
}
// A separate Vite instance and a clean profile ensure only the practice fixture can run.
const root = resolve('../tupu');
const server = await createServer({
  root,
  cacheDir: resolve('.local/clear-film/cache'),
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
const b = await chromium.launch({
  channel: 'chrome',
  args: [
    '--force-device-scale-factor=1.25',
    '--mute-audio',
    '--disable-background-networking',
    '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1',
  ],
});
const page = await b.newPage({
  viewport: { width: 1536, height: 864 },
  deviceScaleFactor: 1.25,
  colorScheme: 'dark',
  serviceWorkers: 'block',
});
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.setDefaultTimeout(4600);
await page.route('**/*', (route) =>
  route.request().url().startsWith(origin) ? route.continue() : route.abort(),
);
const canvas = structuredClone(workflow);
const requests = [];
await mockApi(page, requests, { canvas });
await page.route('**/api/auth/me', (r) =>
  r.fulfill({
    json: {
      user: {
        id: 43,
        username: 'layer-check',
        displayName: '本机演练',
        email: 'illustration@example.test',
        avatarUrl: null,
        balance: 0,
        emailVerified: true,
        welcomeSeen: true,
        marketEnabled: false,
      },
      admin: false,
      adminRole: null,
      impersonating: null,
    },
  }),
);
await page.route('**/api/workspaces', (r) =>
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
await page.route('**/api/workflows', (r) => {
  if (r.request().method() !== 'POST') return r.fallback();
  const { title, data } = r.request().postDataJSON();
  Object.assign(canvas, { data, title, workspaceId: 'personal' });
  return r.fulfill({ json: { id: canvas.id, updatedAt: canvas.updatedAt } });
});
await page.route('**/api/workflows/' + canvas.id, (r) =>
  r.request().method() === 'PUT'
    ? r.fulfill({ json: { id: canvas.id, updatedAt: ++canvas.updatedAt } })
    : r.fallback(),
);
await page.route('**/api/rollouts*', (r) => r.fulfill({ json: { userId: 43, keys: ['canvasTutorial'] } }));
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
await page.route('**/api/models*', (r) =>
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
await page.routeWebSocket('**/*', (socket) => socket.close());
await page.route('**/*', (route) => {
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
  } else if (req.method() !== 'GET') {
    jobs.push('static ' + url.pathname);
    return route.abort();
  }
  return route.fallback();
});
const output =
  (process.argv.includes('--stage') ? '.local/clear-film/' : 'public/learn/recordings/') + lesson.id;
const staging = '.local/clear-film/run-' + process.pid;
const wait = (t) => new Promise((done) => setTimeout(done, Math.max(t, 0)));

const titles = [
  '透明底花朵与露台广告',
  '先写单一主体，留出完整轮廓',
  '双击空白处，新建图片节点',
  '写清花色、位置和边缘',
  '核对模型，开启透明背景',
  '生成透明 PNG，下载原件',
  '换底检查，再接下游图片',
  '再为花朵补充场景',
  '把花朵放进清晨的露台',
  '核对两份文件，保留画布',
];
const audio = lesson.steps.map((s) => 'public' + s.audio);
const duration = (file) => {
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
const cutAt = { 'wn6-prompt-rules': 8.38, 'wn6-summary': 11.38 };
const lengthOf = (file) => cutAt[lesson.steps[audio.indexOf(file)].id] ?? duration(file);
const speechLength = check ? [] : audio.map(lengthOf);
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
  encoder.stdin.on('error', (e) => console.error(e.message));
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
  'wn6-intro': [
    [0, '做贴纸、电商单品图、海报装饰件时，'],
    [3.91, '不用再先出白底再抠图了。'],
    [6.45, '图片节点参数栏和画板「整张重画」'],
    [9.85, '（未画局部蒙版时）'],
    [11.55, '都支持直接勾选输出透明底 PNG！'],
  ],
  'wn6-prompt-rules': [
    [0, '开启透明底后，提示词如果还写'],
    [3.18, '「放在木桌上、室内虚化背景」，'],
    [5.95, '模型就会纠结该不该画背景。'],
  ],
  'wn6-create-node': [
    [0, '点击左侧工具栏「+」号'],
    [2.38, '（或双击画布空白处），'],
    [4.33, '新建一个「图片」节点。'],
  ],
  'wn6-write-prompt': [
    [0, '写一句主体居中、四周留白的提示词，'],
    [3.82, '或点下方「一键填入示例」。'],
  ],
  'wn6-check-params': [
    [0, '在下方参数栏选择支持透明底的模型，'],
    [3.36, '开启「透明背景」。'],
    [5.2, '可以试着调整画幅比例和清晰度，'],
    [7.98, '也可以直接点「生成」。'],
  ],
  'wn6-run-primary': [
    [0, '点击「生成」，'],
    [1.46, '立刻得到一张真正带透明背景的花朵 PNG 素材，'],
    [5.51, '直接就能拖进图片编辑器叠海报！'],
  ],
  'wn6-add-compose': [
    [0, '拿到透明底素材后，除了直接叠海报，'],
    [3.2, '也能连线进下游图片节点做场景融合。'],
    [6.9, '点击刚生成的节点右侧「+」号，'],
    [9.47, '新建一个下游图片节点！'],
  ],
  'wn6-compose-prompt': [
    [0, '描述想把这朵花放进什么商业场景，'],
    [3.06, '或直接点「一键填入示例」。'],
  ],
  'wn6-compose-run': [
    [0, '点击「生成」，'],
    [1.63, '完成「透明 PNG 素材 → 商业场景宣传图」'],
    [5.51, '二步连招！'],
  ],
  'wn6-summary': [
    [0, '恭喜完成！'],
    [1.33, '记住透明底 PNG 两大入口'],
    [4.61, '（图片节点参数栏 + 画板整张重画）'],
    [7.84, '和「单一主体居中、不写场景背景」的写词铁律。'],
  ],
};

// Drop the guarantee and the hard-coded recommendation for an unrelated next lesson.
// Both edits fall in the original recording's pauses. Do not modify the source narration.
const endings = {
  'wn6-prompt-rules': '按下面这张表写，张张纯净：',
  'wn6-summary': '最后一课带你 2 分钟定制专属节点工具栏！',
};

function subtitles(segments, steps) {
  const format = (ms) => new Date(ms).toISOString().slice(11, 23);
  const vtt = ['WEBVTT'];
  let last = -1;
  for (const { file, start } of segments) {
    const step = steps.find((s) => 'public' + s.audio === file);
    const cues = transcript[step?.id || 'demo'];
    assert.ok(cues, '请核对录音和字幕 ' + file);

    assert.equal(
      cues
        .map(([, line]) => line)
        .join('')
        .replace(/\s/g, ''),
      step.body.replace(endings[step.id] ?? '', '').replace(/\s/g, ''),
      '请核对讲解词与字幕 ' + file,
    );
    const base = start;
    const length = lengthOf(file);
    for (const [i, [offset, text]] of cues.entries()) {
      const from = Math.round((base + offset) * 1000);
      const to = Math.round((base + (cues[i + 1]?.[0] ?? length)) * 1000) - 10;
      assert.ok(from >= last && to > from, '请核对字幕时间 ' + text);
      vtt.push(format(from) + ' --> ' + format(to) + '\n' + text);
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
    const end = clip.start + lengthOf(clip.file);
    const next = segments[i + 1]?.start ?? frame / frameRate;
    assert.ok(end <= next, '配音时间重叠 ' + clip.file);
  }
  const streams = segments.map(
    ({ start }, i) =>
      '[' +
      (i + 1) +
      ':a]atrim=end=' +
      speechLength[i] +
      ',aformat=sample_rates=48000:channel_layouts=mono,adelay=' +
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
      String(chapters[6].seconds + 1.66),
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
const next = page.locator('.tutorial-foot button').last();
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
const q = (selector) => page.locator(selector);

const step = (n) =>
  q('.tutorial-step-counter')
    .filter({ hasText: new RegExp('^' + n + ' / 10$') })
    .waitFor();
const at = (seconds, quick = 105) => wait(check ? quick : start + seconds * 1000 - now());
const snap = async (name) => {
  if (!check) return;
  await wait(180);
  await page.screenshot({
    path: '.local/clear-film/check-' + (alternate ? 'other-' : direct ? 'direct-' : '') + name + '.png',
  });
};
const note = async (title) =>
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
  await page.evaluate((text) => {
    document.querySelector('#record-caption')?.remove();
    if (!text) return;
    const el = document.createElement('div');
    el.id = 'record-caption';
    el.textContent = text;
    document.body.append(el);
  }, text);
}

const pause = (ms) => wait(check ? Math.min(360, ms) : ms);
const actor = (selector) => page.locator('.tutorial-panel ' + selector);

const flowerPath = '/learn/image-editor/poppy.png';
const scenePath = '/tutorial/wn1-poppy-terrace.jpg';
const sourcePng = await readFile('public' + flowerPath);
const sourceJpg = await readFile('public/learn/media/wn1-poppy-terrace.jpg');
assert.ok(sourcePng.equals(await readFile(root + '/public' + flowerPath)));
assert.ok(sourceJpg.equals(await readFile(root + '/public' + scenePath)));
const bySource = (url) => q('.image-frame img[src="' + url + '"]');
const flower = bySource(flowerPath);
const fill = actor('button').filter({ hasText: '一键填入示例提示词' });
const run = q('[data-tutorial-target="run-btn"]').last();
const sizePanel = q('button[title="画质与比例"]').last();
const transparent = q('.format-options [role="switch"]').last();

async function inspect(label) {
  await snap(label);
  const info = await page.evaluate(() => ({
    step: document.querySelector('.tutorial-step-counter')?.innerText,
    controls: document.querySelector('[data-tutorial-target=model-controls]')?.innerText,
    state: document.querySelector('.format-options [role="switch"]')?.ariaChecked,
    images: [...document.querySelectorAll('.image-frame img')].map((img) => [
      img.getAttribute('src'),
      img.naturalWidth,
      img.naturalHeight,
    ]),
    links: [...document.querySelectorAll('.react-flow__edge[data-id]')].map((edge) => edge.dataset.id),
  }));
  await writeFile(staging + '-' + label + '.json', JSON.stringify(info, null, 2));
  console.log('Checked', label, info.step, info.controls, info.state, info.images);
  return info;
}

async function verifyDownload(expected) {
  const [dl] = await Promise.all([
    page.waitForEvent('download'),
    point(q('button[aria-label="下载"]').first(), true),
  ]);
  const file = await readFile(await dl.path());
  assert.ok(file.equals(expected), '下载内容不同于课程原件');
  console.log('下载核对', dl.suggestedFilename(), file.length);
}

async function clearCard() {
  await page.evaluate(() => {
    document.querySelector('#proof-card')?.remove();
    document.querySelector('#record-pointer').style.visibility = '';
  });
}

// Demonstration cards are confined to the lesson's left pane. They always use the actual course files.
async function sampleCard(mode) {
  await page.evaluate(
    async ({ png, jpg, mode }) => {
      const el = document.createElement('div');
      el.id = 'proof-card';
      const half = mode === 'split';
      el.className = mode;
      el.innerHTML = `
    <section>
      <small></small>
      <h2></h2>
      <p></p>
      <footer><b></b><span></span></footer>
    </section>
    <figure><img alt="透明花朵"><figcaption></figcaption></figure>
   `;
      const img = el.querySelector('img');
      const photo = mode === 'scene';
      img.src = photo ? jpg : png;
      await img.decode();
      const line = (s, t) => (el.querySelector(s).textContent = t);
      const [name, title, description, tag, sub, footer] = {
        intro: [
          '本机演练　/　固定样片',
          '一朵虞美人\n两种用途',
          '先做能叠在海报上的花，\n再用它做一张露台广告。',
          '透明底素材',
          'PNG　1122 × 1402',
          '浅底试放',
        ],
        split: [
          '本机演练　/　原件检查',
          '换个底色\n再看边缘',
          '看花瓣能否透出底色。\n留意花梗和画面四边。',
          '同一张 PNG',
          '背景只用于预览',
          '左侧浅底　 /　 右侧深底',
        ],
        scene: [
          '本机演练　/　固定样片',
          '有场景的成片',
          '下游保留花的参考，\n再交代花瓶、露台和光线。',
          '宣传图',
          'JPG　1152 × 864',
          '露台广告',
        ],
        words: [
          '写词示范　/　只保留主体',
          '一朵朱红色\n虞美人',
          '完整居中，四周留白。\n无背景，无阴影。',
          '这些词留给下一张',
          '玻璃花瓶　石材露台　清晨逆光',
          '深底试放',
        ],
        paths: [
          '透明底　/　两个入口',
          '图片节点\n画板整张重画',
          '先确认模型支持。\n画板需没有局部蒙版。',
          '先写主体',
          '要场景再接下游图片',
          '真实 PNG　 /　 深底试放',
        ],
      }[mode];
      line('small', name);
      line('h2', title);
      line('p', description);
      line('b', tag);
      line('span', sub);
      line('figcaption', footer);
      document.querySelector('#proof-card')?.remove();
      document.querySelector('#record-pointer').style.visibility = 'hidden';
      document.body.append(el);
    },
    { png: flowerPath, jpg: scenePath, mode },
  );
  await snap('card-' + mode);
}
try {
  await page.goto(origin.slice(0, -1) + lesson.path);
  await page.locator('.tutorial-panel').waitFor();
  await page.addStyleTag({
    content: `
 #proof-card{position:fixed;z-index:2147483642;left:0;top:54px;width:1140px;height:805px;padding-bottom:112px;display:flex;justify-content:center;align-items:center;gap:58px;background:#101116;pointer-events:none;box-sizing:border-box;color:#f8f8fa;font-family:-apple-system,"PingFang SC",sans-serif}
 #proof-card section{width:363px;flex-shrink:0}
 #proof-card small{font-size:19px;color:#ffda93}
 #proof-card h2{margin:29px 0 24px;font-size:46px;line-height:1.32;letter-spacing:.6px;font-weight:620;white-space:pre-wrap;color:#f8f8fa}
 #proof-card p{font-size:24px;line-height:1.68;margin:0;white-space:pre-wrap;color:#c8cbd2}
 #proof-card footer{display:grid;gap:12px;margin:39px 0 0;border-top:1px solid #ffffff36;padding-top:22px}
 #proof-card b{font-weight:510;font-size:20px;color:#f1f2f6}
 #proof-card span{font-size:19px;color:#abb0bc}
 #proof-card figure{position:relative;margin:0;width:462px;height:530px;display:grid;place-items:center;background:#f4ebde;border-radius:25px;box-shadow:0 12px 36px #0003;overflow:hidden;border:1px solid #ffffff26}
 #proof-card figure img{height:398px;transform:translateY(-12px)}
 #proof-card figcaption{position:absolute;left:20px;bottom:17px;background:#151721e8;color:#f6f6f8;padding:8px 16px;border-radius:24px;font-size:17px}
 #proof-card.scene figure{width:556px;height:417px}
 #proof-card.scene figure img{height:100%;width:100%;object-fit:cover;transform:none}
 #proof-card.split figure{background:linear-gradient(90deg,#f4ebde 0%,#f4ebde 50%,#162e30 50%,#162e30 100%)}
 #proof-card.paths figure,#proof-card.words figure{background:#162e30}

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
      (event) => (pointer.style.transform = 'translate(' + event.clientX + 'px,' + event.clientY + 'px)'),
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

  // Start with the real transparent reference. The cat checkerboard in the tutorial is a JPEG preview.
  if (!check) {
    current = 1;
    await note(titles[0]);
    await sampleCard('intro');
    await wait(175);
    await record();
  }
  await stage(1);
  if (check) await sampleCard('intro');
  assert.match(await q('.tutorial-panel').innerText(), /演练 · 0金币/);
  await at(4.21);
  await sampleCard('split');
  await at(6.63);
  await sampleCard('paths');
  await at(12.62);
  await clearCard();
  await caption('招财猫是 JPG 示意图。这次要做的是透明花朵。');
  await at(14.14);
  await point(next, true);
  await caption();
  await stage(2);
  await sampleCard('words');
  await at(5.39);
  await clearCard();
  await point(
    q('.tutorial-panel').getByText('室内场景、桌面倒影、渐变背景、环境光氛围拉满。', { exact: true }),
  );
  await at(7.91);
  await point(next, true);
  await stage(3);
  await at(0.47);
  await move(45, 323);
  await at(2.48);
  await move(867, 279);
  await page.mouse.dblclick(867, 279, { delay: 60 });
  await q('.node-picker').waitFor();
  await snap('types');
  await at(4.25);
  await point(q('.node-picker-item').filter({ hasText: '图片' }).first(), true);
  await stage(4);
  await at(0.68, 840);
  await point(q('[data-tutorial-target="prompt-input"]').first());
  await at(2.3);
  await point(fill);
  await at(4.65);
  await point(fill, true, 300);
  await stage(5);
  await at(0.48, 780);
  await point(q('.mp-trigger').last());
  const params = await inspect('params');
  assert.match(params.controls, /Seedream 5.5/);
  assert.equal(params.state, 'false');
  await at(2.75);
  if (!alternate) await point(transparent, true);
  await at(4.96, 1160);
  // Toggling the switch alone does not advance this step on this version.
  const after = await inspect('switch');
  assert.equal(after.step, '5 / 10');
  assert.equal(after.state, String(!alternate));
  if (!direct) {
    await caption('还在第 5 步？试改一次画质。本课使用固定尺寸样片。');
    await point(sizePanel, true);
    await snap('quality');
    await at(6.96);
    await point(page.getByText('1K', { exact: true }).first(), true);
    await pause(290);
    if (await q('.ratio-grid').isVisible()) await page.keyboard.press('Escape');
    await at(9.98);
    await caption();
    await stage(6);
    await at(0.18, 710);
    assert.match(await sizePanel.innerText(), /1K/);
  }
  await point(run, true);
  if (direct) await inspect('direct');
  await flower.waitFor();
  await flower.evaluate((img) => img.decode());
  await at(3.28, 1150);
  const alpha = await inspect('alpha');
  assert.deepEqual(alpha.images.at(-1), [flowerPath, 1122, 1402]);
  assert.equal(alpha.state, String(!alternate));
  await move(957, 266, 430);
  await caption('选中花朵，点「下载」保留透明原件。');
  await at(5.6);
  await verifyDownload(sourcePng);
  await at(8.39);
  await caption();
  await stage(7);
  await sampleCard('split');
  await at(3.47);
  await sampleCard('scene');
  await at(6.4);
  await clearCard();
  await point(flower);
  await point(
    q('.react-flow__node').filter({ has: flower }).locator('[data-tutorial-target=add-right]'),
    true,
  );
  await q('.node-add-picker').waitFor();
  await snap('pick');
  await at(9.51);
  await point(q('.node-add-pick-item').filter({ hasText: '图片' }).first(), true);
  await stage(8);
  await at(0.21, 895);
  const downstream = await inspect('compose');
  assert.equal(downstream.state, 'false');
  assert.equal(downstream.links.length, 1, '下游应保留花朵引用');
  await caption('核对输入框上方的花朵引用。下游要有场景，关掉透明背景。');
  await point(transparent);
  await at(2.41);
  await point(fill);
  await at(3.66);
  await point(fill, true, 280);
  await at(5.1);
  await caption();
  await stage(9);
  await at(0.18, 750);
  assert.equal(await transparent.getAttribute('aria-checked'), 'false');
  await point(run, true);
  const scene = bySource(scenePath);
  await scene.waitFor();
  await scene.evaluate((img) => img.decode());
  await at(3.05, 1250);
  await caption('再下载露台广告，透明原件仍留在上游。');
  await verifyDownload(sourceJpg);
  await at(4.73);
  await caption();
  await move(861, 312);
  await page.mouse.click(861, 312);
  await move(908, 562, 330);
  await at(6.12);
  const result = await inspect('result');
  assert.ok(result.images.some((row) => row[0] === flowerPath));
  assert.deepEqual(result.images.at(-1), [scenePath, 1152, 864]);
  assert.deepEqual(result.links, downstream.links);
  await stage(10);
  await at(0.42);
  await caption('左侧是透明 PNG，右侧是带场景的 JPG。两份请分别下载。');
  await point(flower);
  await at(2.39);
  await point(scene);
  await at(4.82);
  await caption();
  await sampleCard('paths');
  await at(9.64);
  await clearCard();
  await point(next, true);
  await q('.tutorial-panel').waitFor({ state: 'hidden' });
  await q('#record-stage').evaluate((el) => (el.style.display = 'none'));
  await move(983, 598, 515);
  await at(13.41);
  const complete = await inspect('complete');
  assert.deepEqual(complete.images, result.images);
  assert.deepEqual(complete.links, result.links);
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
