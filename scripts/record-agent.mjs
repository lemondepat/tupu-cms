// Record the real Tupu tutorial with its built-in local drill; no API or socket traffic leaves the test browser.
// Run from tupu-cms beside ../tupu. --check performs the UI assertions, --stage writes private review copies.
// --check --dinner tests 晚餐. --check --edge tests 餐厅 in both the brief and the plugin.
// FFMPEG=/path/to/ffmpeg node scripts/record-agent.mjs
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
const scene = process.argv.includes('--dinner') ? '晚餐' : process.argv.includes('--edge') ? '餐厅' : '阅读';
if (!check && scene !== '阅读') throw Error('录屏只使用阅读场景，与旁白一致。');
const installed = resolve('.local/capture/node_modules/@ffmpeg-installer/darwin-arm64/ffmpeg');
const ffmpeg = process.env.FFMPEG || (existsSync(installed) ? installed : 'ffmpeg');
if (!check && spawnSync(ffmpeg, ['-version']).status !== 0) {
  throw Error('请在 FFMPEG 环境变量中指定带 libx264 的 ffmpeg。');
}
await mkdir('.local/agent-film', { recursive: true });
const catalog = JSON.parse(await readFile('public/learn/catalog.json'));
const lesson = catalog.find(l => l.id === 'basics-inspire-agent');
if (lesson?.steps.length !== 9 || lesson.steps.some(s => !s.audio || !existsSync('public' + s.audio))) {
  throw Error('音箱提案演练需要 9 段本地讲解。');
}
// A separate Vite instance and a clean profile ensure only the practice fixture can run.
const root = resolve('../tupu');
const server = await createServer({
  root,
  cacheDir: resolve('.local/agent-film/cache'),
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
  viewport: { width: 1536, height: 864 },
  deviceScaleFactor: 1.25,
  colorScheme: 'dark',
  serviceWorkers: 'block',
});
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.setDefaultTimeout(7500);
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

// A local model option gives the prompt node its controls. No generator is installed.
await page.route('**/api/models*', r =>
  r.fulfill({
    json: {
      models: [
        {
          id: 'doubao-seedream-5-5-261028',
          provider: 'volcengine',
          output: 'image',
          inputs: ['text', 'image'],
          label: '图片演练',
          status: 'enabled',
          limits: {},
          pricing: {},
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
const mockHistory = new RegExp('^PUT /api/workflows/' + canvas.id + '/agent-sessions/[a-f0-9-]+$');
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
    if (req.method() !== 'GET' && !mockSaves.has(operation) && !mockHistory.test(operation)) {
      jobs.push(url.pathname);
      return route.abort();
    }
  }
  return route.fallback();
});
const output =
  (process.argv.includes('--stage') ? '.local/agent-film/' : 'public/learn/recordings/') + lesson.id;
const staging = '.local/agent-film/run-' + process.pid;
const wait = t => new Promise(done => setTimeout(done, Math.max(t, 0)));

const titles = [
  '认清单品、场景和主图',
  '一键整理三张素材',
  '填入文案需求，先看草稿',
  '发送需求，检查文本节点',
  '保存本标签页的布光插件',
  '套用插件，检查新节点',
  '在本机预演，移动和放大画布',
  '结束预演，恢复原视角',
  '核对图文，完成练习',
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

const transcript = {
  intro: [
    [0, '画布上有一台鼠尾草绿音箱、'],
    [2.84, '客厅照片和合成图。'],
    [5.1, '今天先让灵感 Agent 把文案写到画布上，'],
    [8.53, '再把常用操作做成插件，'],
    [10.72, '最后亲自演示这份提案。'],
  ],
  'tidy-canvas': [
    [0, '点底部的「一键整理」，'],
    [1.81, '把产品照、场景参考和主图排开，'],
    [5.01, '看看它们在画布上的位置。'],
  ],
  'launch-agent': [
    [0, '点「填入文案需求」，'],
    [1.8, '先看一遍对话框里的草稿。'],
    [4.0, '说清产品、使用场景和成稿格式，'],
    [7.39, '再告诉它把文案放在哪个节点里。'],
  ],
  'agent-write-copy': [
    [0, '保留「阅读」，或改成「晚餐」，'],
    [2.95, '再点灵感 Agent 右下角的「发送」。'],
    [6.97, '等画布上出现写好标题和正文的文本节点，'],
    [10.42, '就能继续了。'],
  ],
  'skills-and-plugins': [
    [0, '插件可以反复套用同一段提示词。'],
    [3.24, '给下面的插件起个名字，'],
    [5.34, '按音箱文案调整光线和场景，'],
    [8.29, '然后点「保存到本标签页」。'],
  ],
  'apply-plugin': [
    [0, '点「套用插件」，'],
    [1.64, '从音箱主图连出一个图片节点。'],
    [4.57, '打开新节点，'],
    [5.79, '看看刚才保存的布光提示词。'],
  ],
  'review-and-collab': [
    [0, '点「演示」带看音箱方案。'],
    [2.73, '试着拖动画布，'],
    [4.17, '用滚轮放大，'],
    [5.5, '看看阳光落在音箱上的细节。'],
  ],
  'stop-presentation': [
    [0, '试过移动和缩放后，'],
    [1.92, '点「演示中」交出演示权。'],
    [4.45, '如果你开启过客户分享，'],
    [6.47, '结束带看后链接依然有效，'],
    [8.94, '需要时可在「分享发布」里关闭客户演示。'],
  ],
  finish: [
    [0, '这次你整理了画布，'],
    [1.8, '让灵感 Agent 写商品文案，'],
    [4.45, '保存并套用了布光插件，'],
    [6.55, '还试了演示。'],
    [7.86, '点「完成」保留画布，'],
    [9.86, '之后可以继续修改方案。'],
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

    const base = start;
    const length = duration(file);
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
  assert.equal(segments.length, 9);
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
      String(chapters[7].seconds - 0.32),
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
const next = page.locator('.tutorial-foot button');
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
    .filter({ hasText: new RegExp('^' + n + ' / 9$') })
    .waitFor();
const at = (seconds, quick = 105) => wait(check ? quick : start + seconds * 1000 - now());
const snap = async name => {
  if (!check) return;
  await wait(180);
  await page.screenshot({ path: '.local/agent-film/check-' + scene + '-' + name + '.png' });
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
  const chapter = {
    seconds: n === 1 ? 0 : Math.round((start - clock + 150) / 10) / 100,
    title: titles[n - 1],
    step: n,
  };
  chapters.push(chapter);
  console.log(chapter);
  await snap(n);
}

const appButton = name => page.getByRole('button', { name, exact: true });

async function caption(text = '') {
  if (scene !== '阅读') return;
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
const nodes = q('.react-flow__node');
const getTransform = () => q('.react-flow__viewport').evaluate(el => el.style.transform);
const remember = async label => {
  const evidence = await page.evaluate(() => ({
    nodes: Array.from(document.querySelectorAll('.react-flow__node'), n => ({
      label: n.innerText.slice(0, 145),
      picture: n.querySelector('img')?.getAttribute('src'),
      position: n.style.transform,
    })),
    viewport: document.querySelector('.react-flow__viewport').style.transform,
    tutorial: document.querySelector('.tutorial-panel')?.innerText,
    plugin: Object.keys(sessionStorage)
      .filter(k => k.startsWith('tupu.v1.tutorial.plugin.'))
      .map(k => JSON.parse(sessionStorage[k])),
  }));
  await writeFile('.local/agent-film/' + scene + '-' + label + '.json', JSON.stringify(evidence, null, 2));
  return evidence;
};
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
 .format-total{visibility:hidden}
 #record-caption{position:fixed;left:589px;top:88px;transform:translateX(-50%);pointer-events:none;z-index:2147483641;
 font:500 20px/1.5 -apple-system,"PingFang SC",sans-serif;color:#ffe0ac;white-space:nowrap;
 padding:11px 20px;border-radius:14px;background:#1a1b20f0;border:1px solid #ffdb9b30;box-shadow:0 4px 15px #0f111522}
 body:has(.tutorial-panel.is-next-to-agent) #record-caption{left:788px;top:105px;font-size:18px}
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

  const photo = n => nodes.locator('img').nth(n);
  const selectPhrase = async (where, term) => {
    const ok = await where.evaluate((el, term) => {
      const idx = el.value.indexOf(term);
      if (idx < 0) return false;
      el.focus();
      el.setSelectionRange(idx, idx + term.length);
      return true;
    }, term);
    assert.ok(ok, term);
  };
  const type = async (s, delay = 118) => {
    for (const c of s) {
      await page.keyboard.insertText(c);
      await pause(check ? 9 : delay);
    }
  };
  const scale = t => Number(t.match(/scale\(([^)]+)\)/)?.[1]);
  await move(730, 173, 180);
  await page.waitForFunction(
    () =>
      Array.from(document.querySelectorAll('.react-flow__node img')).filter(im => im.naturalWidth > 50)
        .length === 3,
  );
  if (!check) await record();

  await stage(1);
  const startView = await remember('initial');
  assert.equal(await nodes.count(), 3);
  assert.match(startView.tutorial, /演练 · 0金币/);
  await caption('先看音箱，再看要放进哪间客厅。');
  await at(0.64);
  await point(photo(0));
  await at(2.37);
  await point(photo(1));
  await at(3.93);
  await point(photo(2));
  await at(5.77);
  await caption('演练使用预置文案和样图。先练习把要求说清楚。');
  await at(8.86);
  await move(1017, 212);
  await at(10.3);
  await caption('今天的提案　 /　 一段阅读文案，一张窗边音箱图');
  await at(12.46);
  await point(next, true);
  await caption();

  await stage(2);
  await at(0.56);
  await point(q('[data-tutorial-target=auto-layout-btn]'), true);
  await step(3);
  await wait(740);
  const tidy = await remember('tidy');
  assert.notDeepEqual(
    tidy.nodes.map(n => n.position),
    startView.nodes.map(n => n.position),
  );
  await caption('底部可以恢复原来的位置。满意后点「确定」。');
  await at(3.22);
  await point(photo(1), false, 430);
  await point(photo(2), false, 540);
  await at(5.46);
  await point(appButton('确定'), true);
  await at(7.75);
  await caption();

  await stage(3);
  await at(0.43);
  await point(appButton('填入文案需求'), true);
  await step(4);
  await wait(680);
  await snap('prompt');
  const draft = q('.inspire-input');
  assert.ok((await draft.inputValue()).includes('阅读'));
  assert.equal(await nodes.count(), 3);
  await at(2.68);
  await point(draft);
  await at(3.71);
  await caption('右侧只是草稿，先确认文字。');
  await at(5.03);
  await selectPhrase(draft, '鼠尾草绿音箱');
  await move(1021, 324, 500);
  await at(6.15);
  await selectPhrase(draft, '一句十字内的标题和一段四十字左右的正文');
  await at(7.86);
  await caption('写清楚把成稿放在哪个节点里。');
  await selectPhrase(draft, '请新建一个名为「音箱商品文案」的文本节点，把成稿写入节点正文');
  await snap('draft');
  await at(11.13);
  await caption();

  await stage(4);
  await at(0.48);
  await selectPhrase(draft, '阅读');
  if (scene !== '阅读') await page.keyboard.insertText(scene);
  await caption('本次保留「阅读」。想换场景，可以把这两个字改成「晚餐」。');
  await at(2.64);
  await move(1275, 737, 520);
  await pause(440);
  await at(4.22);
  await caption();
  await point(q('[data-tutorial=agent-send]'), true);
  await step(5);
  await wait(985);
  const copy = await remember('copy');
  const headline = scene === '晚餐' ? '给晚餐配一首歌' : '翻一页，听一曲';
  assert.equal(copy.nodes.length, 4);
  assert.ok(copy.nodes[3].label.includes(headline));
  console.log('文案', headline);
  await at(7.2);
  await caption('检查文本节点里的标题和正文。只有聊天回复还不够。');
  await point(nodes.last());
  await at(9.35);
  await move(1019, 484, 850);
  await at(12.41);
  await caption();

  await stage(5);
  const name = q('input[placeholder="例如 音箱布光"]');
  const content = actor('.plugin-form-content');
  await at(0.64);
  await point(name, true);
  await type('音箱 布光');
  assert.ok(await appButton('保存到本标签页').isDisabled());
  await caption('名字里不能有空格。可以用短横线隔开。');
  await snap('invalid');
  await at(3.58);
  await name.selectText();
  const pluginName = scene === '阅读' ? '音箱-窗边阅读' : '音箱-暖光晚餐';
  await type(pluginName);
  assert.equal(await name.inputValue(), pluginName);
  assert.ok(await appButton('保存到本标签页').isEnabled());
  await at(5.43);
  await point(content, true, 420);
  assert.equal((await content.inputValue()).includes('晚餐'), scene === '晚餐');
  await caption('提示词会跟着文案变化。检查主角、光线和道具。');
  if (scene === '餐厅') await content.fill('保留音箱外观，放到餐厅。');
  else await selectPhrase(content, scene === '晚餐' ? '用暖色吊灯照亮音箱' : '让午后阳光从窗边斜照进来');
  const text = await content.inputValue();
  await snap('edited');
  await at(8.46);
  await caption('练习插件只在当前标签页的这张画布里可用。');
  await point(appButton('保存到本标签页'), true);
  await step(6);
  const saved = await remember('saved');
  assert.deepEqual(saved.plugin, [{ name: pluginName, content: text }]);
  await at(11.9);
  await caption();

  await stage(6);
  await at(0.54);
  await point(appButton('套用插件'), true);
  await step(7);
  await wait(680);
  const applied = await remember('applied');
  const sample = scene === '阅读' ? 'reading' : 'dinner';
  assert.equal(applied.nodes.length, 5);
  assert.ok(applied.nodes[4].picture.endsWith('lesson06-' + sample + '.png'));
  console.log('样图', applied.nodes[4].picture);
  await caption('图片节点已接到客厅主图。先看连线，再核对提示词。');
  await move(230, 365, 450);
  await at(3.82);
  await point(nodes.last(), false, 470);
  await at(5.1);
  const branch = q('[data-tutorial-target=prompt-input] textarea').last();
  await point(branch, false, 390);
  const promptView = await branch.evaluate(el => el.value || el.innerText);
  assert.ok(promptView.includes(text), promptView);
  await snap('branch');
  await at(6.25);
  await caption('这里回放预置样图。实战套用只填入提示词，还需要另点生成。');
  await at(8.53);
  await move(878, 488);
  await page.mouse.click(878, 488);
  await pause(400);
  await caption();

  await stage(7);
  const local = actor('[title="开始本地预演"]');
  assert.equal(await local.count(), 1);
  assert.match(applied.tutorial, /本地预演只切换自己的视角/);
  const oldView = await getTransform();
  await at(0.28);
  await caption('本地预演只改变自己的视角。');
  await point(local, true, 518);
  await step(8);
  await wait(563);
  const home = await getTransform();
  assert.notEqual(home, oldView);
  await at(2.56);
  await caption('在空白处按住鼠标中键，拖动画布。');
  await move(914, 475, 467);
  await page.mouse.down({ button: 'middle' });
  await move(1005, 510, 763, 4);
  await page.mouse.up({ button: 'middle' });
  await pause(300);
  const pan = await getTransform();
  assert.notEqual(pan, home);
  assert.equal(scale(home), scale(pan));
  await at(4.45);
  await caption('按住 Ctrl 再滚动滚轮放大，也可以点底部的 ＋。');
  await move(643, 445, 490);
  await page.keyboard.down('Control');
  for (let i = 0; i < 4; i++) {
    await page.mouse.wheel(0, -8);
    await wait(103);
  }
  await page.keyboard.up('Control');
  await wait(355);
  const close = await getTransform();
  assert.ok(scale(close) > scale(home));
  await at(6.41);
  await point(appButton('放大'), true, 483);
  await wait(451);
  const magnified = await getTransform();
  assert.ok(scale(magnified) > scale(close));
  console.log('视角', oldView, home, pan, close, magnified);
  await snap('zoom');
  await at(7.5);
  await caption();
  await move(1098, 640, 515);
  await pause(563);

  await stage(8);
  await at(1.51);
  await point(actor('[title="结束本地预演"]'), true);
  await step(9);
  await wait(580);
  assert.equal(await getTransform(), oldView);
  await caption('回到预演前的视角。');
  await at(5.4);
  await caption('如果之前分享过客户演示，结束带看后，链接仍然有效。');
  await at(8.95);
  await caption('需要停止访问时，在「分享发布」里另行关闭客户演示。');
  await at(12.96);
  await caption();

  await stage(9);
  await at(0.55);
  await caption('对照文案和配图，阅读场景有没有体现出来？');
  await at(2.49);
  await point(nodes.nth(3));
  await at(4.63);
  await point(nodes.nth(4));
  await at(7.18);
  await caption();
  await q('#record-stage').evaluate(el => el.remove());
  await point(next, true);
  await q('.tutorial-panel').waitFor({ state: 'hidden' });
  await wait(859);
  await point(appButton('全局视图（Shift 1）'), true);
  await wait(620);
  await move(1127, 696, 516);
  await snap('overview');
  await at(10.1);
  await caption('现在，试试用「晚餐」再做一版配图和文案。');
  await pause(663);
  await snap('complete');
  const end = await remember('finish');
  assert.equal(end.nodes.length, 5);
  await at(14.3);
  console.log('Done', remote, jobs, errors);
  assert.deepEqual(jobs, []);
  assert.deepEqual(remote, []);
  assert.deepEqual(errors, []);
  assert.deepEqual(requests, []);
  if (!check) await mux();
} catch (e) {
  await page.screenshot({ path: staging + '-failure.png' }).catch(() => {});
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
