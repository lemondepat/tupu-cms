// Run the actual Tupu practice overlay in a separate Vite server, with an in-memory
// mock for every API and no external network or active socket. --check tests the
// flow, --stage records a review copy in .local/toolbar-walk, --install replaces the film after review.
import { chromium } from '../../tupu/node_modules/playwright/index.mjs';
import { createServer } from '../../tupu/node_modules/vite/dist/node/index.js';
import { mockApi, workflow } from '../../tupu/scripts/test/layerSplitMenu.browser.mjs';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { narrator } from './record-lesson-narration.mjs';
import { existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';

const check = process.argv.includes('--check');
const install = process.argv.includes('--install');
if ([check, install, process.argv.includes('--stage')].filter(Boolean).length !== 1)
  throw Error('请指定 --check、--stage 或 --install。');
const dir = '.local/toolbar-walk/';
await mkdir(dir, { recursive: true });
const catalog = JSON.parse(await readFile('public/learn/catalog.json'));
const lesson = catalog.find((l) => l.id === 'whatsnew-toolbar-custom');
if (lesson?.steps.length !== 7 || lesson.steps.some((s) => !s.audio || !existsSync('public' + s.audio))) {
  throw Error('工具栏课程需要完整的 7 步本地素材。');
}
// A separate Vite instance and a clean profile ensure only the practice fixture can run.
const root = resolve('../tupu');
const server = await createServer({
  root,
  cacheDir: resolve(dir, check ? 'cache' : 'record-cache'),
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
  server: { host: '127.0.0.1', port: 19381, strictPort: true, hmr: false, watch: null },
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
    '--force-device-scale-factor=1.5',
    '--disable-background-networking',
    '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1',
  ],
});
const context = await b.newContext({
  viewport: { width: 1280, height: 720 },
  deviceScaleFactor: 1.5,
  colorScheme: 'dark',
  serviceWorkers: 'block',
});
const page = await context.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.setDefaultTimeout(4600);
await page.route('**/*', (route) =>
  route.request().url().startsWith(origin) ? route.continue() : route.abort(),
);
const canvas = structuredClone(workflow);
const requests = [];
await mockApi(page, requests, { canvas });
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

// Placeholder model names for the visible menu. No model is run.
const models = [
  ['doubao-seedream-5-5-261028', 'Seedream 5.5', 0.39],
  ['doubao-seedream-5-0-flash-260915', 'Seedream 5.0 Flash', 0.25],
].map(([id, label, unit]) => ({
  id,
  label,
  provider: 'volcengine',
  output: 'image',
  inputs: ['text', 'image'],
  status: 'enabled',
  limits: { maxInputImages: 9 },
  pricing: { yuan: unit, yuanPerLayerImage: unit },
}));
await page.route('**/api/models*', (r) => r.fulfill({ json: { models } }));
const jobs = [];
const remote = [];
const routes = [];
// Only synthetic canvas state and browser event logs can reach the in-memory API stub.
const mockSaves = new Set([
  'POST /api/workflows',
  'POST /api/replay/events',
  'PUT /api/workflows/' + canvas.id,
]);
await page.route('**/api/auth/me', (r) =>
  r.request().method() === 'GET'
    ? r.fulfill({
        json: {
          user: {
            id: 43,
            username: 'practice',
            displayName: '本机演练',
            avatarUrl: null,
            balance: 0,
            email: 'practice@example.test',
            emailVerified: true,
            welcomeSeen: true,
            marketEnabled: true,
          },
          admin: false,
          adminRole: null,
          impersonating: null,
        },
      })
    : r.abort(),
);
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

assert.equal(new URL(origin).hostname, '127.0.0.1');

const talk = [
  [
    '一张台灯海报，七个工具',
    '在小屏上审台灯海报，只想改字和下载，怎么把工具栏变短？',
    '跟着这张样图，先收起去白底，再试试只留图片编辑。',
  ],
  [
    '选中图片，认清三段',
    '点下一步，样图自动选中，左边这排工具用来加工图片。',
    '右边有独立的下载按钮，再往右的三个点就是更多操作。',
  ],
  [
    '从更多打开自定义工具栏',
    '点三个点，找到菜单最下面的自定义工具栏，打开勾选面板。',
    '取消勾选去白底，顶栏立刻变短，跟练也会自动往下走。',
  ],
  [
    '找回去白底，核对保存范围',
    '点左上角的返回箭头，去白底就在更多菜单里，先别点它。',
    '当前浏览器记住了这次修改，换台设备后，请再核对一次。',
  ],
  [
    '海报、草图和小屏审稿',
    '回到勾选面板，做海报时，留一键高清、一键分层和图片编辑。',
    '画草图就把分层换成画板，小屏审稿只勾图片编辑，下载仍在。',
  ],
  [
    '样图下方没有指令栏怎么办',
    '上方处理现有图片，这张上传的样图，下方没有指令栏。',
    '点右侧加号，接一个图片节点，在新节点下方写指令，先不运行。',
  ],
  [
    '恢复一项，或恢复默认',
    '选回台灯，打开自定义工具栏，重新勾选去白底，就能单独放回。',
    '点恢复默认，七项全部回来，核对好再点完成。',
  ],
];
// These are film annotations. Keep the actual Tupu guide's counter, buttons,
// completion checks, canvas controls and menus live underneath them.
const notesByStep = [
  [
    ['小屏审稿', '先看整张台灯图，别急着点工具。'],
    ['今天的目标', '只勾选图片编辑，保留下载出口。'],
    ['操作范围', '本机演练。只改按钮位置，不运行生成或高清任务。'],
  ],
  [
    ['左边 · 创作工具', '图片编辑、调色、裁剪等。'],
    ['右边 · 下载', '独立按钮，不参加勾选。'],
    ['最右 · 更多操作', '点三个点，找到收起的工具。'],
  ],
  [
    ['点三个点', '先找底部的自定义工具栏。'],
    ['看清「顶栏显示的工具」', '只点勾选项。直接点一键高清可能启动付费任务。'],
    ['取消勾选「去白底」', '看顶栏变短，跟练自动前进。'],
  ],
  [
    ['回到更多菜单', '点面板左上角的返回箭头。'],
    ['找回「去白底」', '先确认它还在菜单里。这里的工具名可以直接执行操作。'],
    ['本机记忆', '偏好写在当前浏览器。换浏览器或设备，请再看一次顶栏。'],
  ],
  [
    ['电商海报', '一键高清、一键分层、图片编辑。'],
    ['概念草图', '一键高清、画板、图片编辑。'],
    ['小屏审稿', '只勾图片编辑。下载和更多操作一直保留。'],
  ],
  [
    ['上方 · 处理已有图片', '样图上方可以编辑和下载。'],
    ['右侧 · 接一张新图', '点样图右侧加号，选图片。'],
    ['下方 · 给新图写指令', '先看引用的台灯缩略图。演练只看入口，不点运行。'],
  ],
  [
    ['选回原图', '点样图，再点更多操作。'],
    ['只放回一项', '在自定义工具栏勾回去白底。'],
    ['恢复默认', '本例七项重新勾选。已有自选组合时，先记下原来的勾选项。'],
  ],
];
const style = `
#lesson-info {
  top:8px!important;padding:8px 17px!important;display:flex;align-items:center;gap:14px;
  white-space:pre!important;background:#14161bf5!important;line-height:24px!important;
}
#lesson-info:before{content:"灵感图谱   /   本机演练";padding-right:14px;border-right:1px solid #fff4;color:#f7d186;font-size:14px}
#lesson-info:empty:after{content:"01   一张台灯海报，七个工具"}
.tutorial-current-card,.tutorial-step-list{visibility:hidden!important}
.ui-toast-viewport{top:64px!important}
.ui-tooltip[role=tooltip]{pointer-events:none!important}
.mp-price,.format-total,.mp-trigger .brand-logo-fallback,.gen-cost,.run-btn-cost{visibility:hidden!important}
#film-notes, #film-scene, #film-focus{font-family:"PingFang SC",sans-serif;pointer-events:none;position:fixed;box-sizing:border-box;z-index:2147483500}
#film-notes{width:316px;right:35px;top:217px;color:#f4f5f7;}
#film-notes header{color:#f4ca80;font-size:15px;line-height:25px;margin:0 2px 14px;font-weight:560;letter-spacing:1.2px}
#film-notes section{padding:13px 15px;margin-bottom:9px;border-radius:14px;background:#ffffff05;border:1px solid #ffffff15;transition:background .2s}
#film-notes h3{display:flex;gap:10px;align-items:center;margin:0 0 6px;font-size:18px;line-height:25px;font-weight:600}
#film-notes h3 span{font-size:14px;font-variant-numeric:tabular-nums;color:#afb3ba;letter-spacing:1px}
#film-notes p{font-size:16px;line-height:24px;color:#cfd1d7;margin:0}
#film-notes .active{background:#f9cc7510;border-color:#efc375a8}
#film-notes .active h3,#film-notes .active span{color:#ffdc91}
#film-notes .active p{color:#fff9ee}
#film-focus{border:2px solid #ffd578;border-radius:11px;box-shadow:0 0 14px #ffd26c33}
#film-scene{inset:0;display:grid;place-items:center;background:radial-gradient(ellipse at 69% 47%,#302821 0%,#151516 44%,#0f1013 94%);color:#fff}
#film-scene[hidden],#film-focus[hidden],#film-notes[hidden]{display:none!important}
body:has(#film-scene:not([hidden])) #tutorial-point{opacity:0}
#film-scene article{display:flex;align-items:center;gap:72px;margin-bottom:75px}
#film-scene h1{font-size:65px;letter-spacing:-1px;line-height:1.22;margin:17px 0 26px;font-weight:610}
#film-scene b{color:#ffdc96;font-size:20px;letter-spacing:2px;font-weight:530}
#film-scene p{font-size:22px;letter-spacing:.5px;margin:0;color:#d9d6d0}
#film-scene img.lamp{width:511px;height:auto;border-radius:23px;box-shadow:0 26px 70px #0005;outline:1px solid #ffffff17}
#film-scene figure{margin:0 0 84px;text-align:center}
#film-scene figure img{display:block;margin:11px auto 33px;border-radius:17px}
#film-scene figcaption{color:#ffd790;font-size:20px;font-weight:600;letter-spacing:2px;}
#film-scene figcaption span{color:#e9e8e3;letter-spacing:.5px;margin-left:18px}
`;
async function decorate() {
  await page.evaluate(async () => {
    const create = (id) => {
      const div = document.createElement('div');
      div.id = id;
      div.hidden = true;
      document.body.append(div);
      return div;
    };
    create('film-notes');
    create('film-focus');
    const scene = create('film-scene');
    scene.innerHTML = `<article>
      <div>
        <b>台灯海报　 /　 小屏审稿</b>
        <h1>七个工具<br>只留一个</h1>
        <p>自定义图片节点工具栏</p>
      </div>
      <img class="lamp" src="/tutorial/lesson07-render.jpg">
    </article>`;
    await scene.querySelector('img').decode();
    scene.hidden = false;
  });
}
async function note(i, active = 0) {
  await page.evaluate(
    ({ i, notes, active }) => {
      const el = document.querySelector('#film-notes');
      el.innerHTML = '<header>录屏笔记　 /　 0' + i + '</header>';
      for (const [index, [title, caption]] of notes.entries()) {
        const row = document.createElement('section');
        row.innerHTML = '<h3><span>0' + (index + 1) + '</span>' + title + '</h3><p>' + caption + '</p>';
        row.classList.toggle('active', index + 1 === active);
        el.appendChild(row);
      }
      el.hidden = false;
    },
    { i, notes: notesByStep[i - 1], active },
  );
}
async function focus(loc) {
  const box = loc ? await loc.boundingBox() : null;
  await q('#film-focus').evaluate((el, r) => {
    el.hidden = !r;
    if (!r) return;
    el.style.left = r.x - 3 + 'px';
    el.style.top = r.y - 3 + 'px';
    el.style.width = r.width + 6 + 'px';
    el.style.height = r.height + 6 + 'px';
  }, box);
}
async function recap(full, tiny) {
  await page.evaluate(
    async ([full, tiny]) => {
      const scene = document.querySelector('#film-scene');
      scene.innerHTML = `<figure>
      <figcaption>恢复默认<span>这张图片的七个工具都在顶栏</span></figcaption>
      <img width="876" src="${full}">
      <figcaption>小屏审稿<span>只勾图片编辑，下载和更多仍在</span></figcaption>
      <img width="275" src="${tiny}">
    </figure>`;
      await Promise.all([...scene.querySelectorAll('img')].map((img) => img.decode()));
      scene.hidden = false;
    },
    [full, tiny],
  );
}
const q = (s) => page.locator(s);
const exact = (name, root = page) => root.getByRole('button', { name, exact: true });
const guide = q('.tutorial-panel'),
  next = q('.tutorial-foot button').last();
const counter = q('.tutorial-step-counter');
const step = (n) => counter.filter({ hasText: n + ' / 7' }).waitFor({ timeout: 6700 });
const sleep = (t) => page.waitForTimeout(t);
const notes = [];
async function snap(tag, full = false) {
  if (!check) return;
  await sleep(110);
  const txt = await q('body').innerText();
  const buttons = await q('button:visible').evaluateAll((bs) =>
    bs.map((e) => e.getAttribute('aria-label') || e.title || e.textContent).filter(Boolean),
  );
  await page.screenshot({ path: dir + 'check-' + tag + '.png', scale: 'css' });
  const info = await page.evaluate(() => ({
    counter: document.querySelector('.tutorial-step-counter')?.innerText,
    refs: [...document.querySelectorAll('.react-flow__node img')].map((e) => [
      e.src.slice(-60),
      e.naturalWidth,
      e.naturalHeight,
    ]),
    links: document.querySelectorAll('.react-flow__edge:not([data-probe])').length,
    controls: document.querySelector('[data-tutorial-target=model-controls]')?.innerText,
    card: document.querySelector('.tutorial-current-body')?.innerText,
  }));
  const note = { tag, txt, buttons, info };
  notes.push(note);
  console.log(tag, txt.slice(-133).replaceAll('\n', ' | '), full ? buttons.slice(-16) : '');
}
const output = (install ? 'public/learn/recordings/' : dir) + lesson.id;
const { start, close, line, point, finish, wait } = await narrator({
  page,
  talk,
  dir,
  check,
  output,
  posterAt: () => 1.5,
});
const remember = [];
const advance = async (n) => {
  await point(next);
  await step(n);
  await sleep(560);
  await snap('step' + n);
};

// Begin each chapter on the first frame of its own visible title. The capture
// stream trails the DOM clock slightly, especially when a window opens or closes.
async function calibrate(base) {
  const chapters = JSON.parse(await readFile(base + '.json', 'utf8'));
  const subtitles = (await readFile(base + '.zh-CN.vtt', 'utf8')).trim().split('\n\n');
  await writeFile(dir + 'clock.json', JSON.stringify(chapters, null, 2));
  assert.equal(chapters.length, 7);
  assert.equal(subtitles.length, 15);
  const path = resolve('.local/capture/node_modules/@ffmpeg-installer/darwin-arm64/ffmpeg');
  const ff = process.env.FFMPEG || (existsSync(path) ? path : 'ffmpeg');
  const result = spawnSync(
    ff,
    [
      '-v',
      'error',
      '-i',
      base + '.mp4',
      '-an',
      '-vf',
      'crop=640:40:640:14,scale=320:20,format=gray',
      '-f',
      'rawvideo',
      'pipe:1',
    ],
    { maxBuffer: 80e6 },
  );
  if (result.status !== 0) throw Error(result.stderr);
  const frames = result.stdout,
    area = 320 * 20;
  const change = (i) => {
    let delta = 0;
    for (let j = i * area; j < (i + 1) * area; j++) delta += Math.abs(frames[j] - frames[j - area]);
    return delta / area;
  };
  const shifts = new Map();
  for (const chapter of chapters) {
    if (chapter.step === 1) continue;
    const from = Math.floor(chapter.seconds * 24);
    let best = from;
    for (let i = from - 1; i <= from + 7; i++) if (change(i) > change(best)) best = i;
    assert.ok(change(best) > 4, '请核对第 ' + chapter.step + ' 章的起始画面');
    const seconds = Math.ceil(((best + 0.32) * 100) / 24) / 100;
    const lag = Math.round((seconds - chapter.seconds) * 1000);
    assert.ok(lag < 350, '本次录屏帧率不足，请重试');
    if (lag > 115) shifts.set(chapter.step * 2 - 1, lag - 80);
    chapter.seconds = seconds;
  }
  // An occasional slow frame can put a title behind its opening sentence.
  // Move only that sentence and cue into the following silence, leaving
  // all interaction frames intact and encoding from the original voice.
  if (shifts.size) {
    const ms = (t) => t.split(':').reduce((v, n) => 60 * v + Number(n), 0) * 1000;
    const stamp = (t) => new Date(Math.round(t)).toISOString().slice(11, 23);
    const pcm = Buffer.alloc((frames.length / area) * 4000);
    let last = 0;
    for (let i = 1; i < subtitles.length; i++) {
      const [range, text] = subtitles[i].split('\n');
      const [a, b] = range.split(' --> ').map((t) => ms(t) + (shifts.get(i) || 0));
      assert.ok(a > last + 200 && b < pcm.length / 96);
      last = b;
      const track = spawnSync(
        ff,
        [
          '-v',
          'error',
          '-i',
          dir + 'phrase-' + (i - 1) + '.aiff',
          '-af',
          'volume=1.6,alimiter=limit=0.95:level=0',
          '-ar',
          '48000',
          '-ac',
          '1',
          '-f',
          's16le',
          'pipe:1',
        ],
        { maxBuffer: 8e6 },
      );
      assert.equal(track.status, 0);
      assert.ok(Math.abs(track.stdout.length / 96 - (b - a)) < 1.1);
      track.stdout.copy(pcm, Math.round(a * 48) * 2);
      subtitles[i] = stamp(a) + ' --> ' + stamp(b) + '\n' + text;
    }
    const tmp = dir + 'aligned.mp4';
    const mux = spawnSync(
      ff,
      [
        '-v',
        'error',
        '-y',
        '-i',
        base + '.mp4',
        '-f',
        's16le',
        '-ar',
        '48000',
        '-ac',
        '1',
        '-i',
        'pipe:0',
        '-map',
        '0:v:0',
        '-map',
        '1:a:0',
        '-c:v',
        'copy',
        '-c:a',
        'aac',
        '-b:a',
        '112k',
        '-movflags',
        '+faststart',
        tmp,
      ],
      { input: pcm },
    );
    assert.equal(mux.status, 0, mux.stderr.toString());
    await writeFile(base + '.mp4', await readFile(tmp));
    console.log('讲解与字幕后移，句序与毫秒', Array.from(shifts));
  }
  // Keep the live controls and checks readable when captions are on.
  const vtt =
    subtitles
      .map((cue, i) => {
        if (!i) return cue;

        // The last More menu reaches the bottom of the pane. Use a single
        // line between the heading and toolbar until that menu closes.
        const high = i === 13;
        const settings = high
          ? 'line:9% position:50% size:94%'
          : 'line:75% position:' + (i === 1 ? '50% size:90%' : '35% size:68%');
        // Native Chinese captions can clip at the end of a long unbroken
        // line. Keep the spoken cue intact, with a break at a clause boundary.
        const [timing, text] = cue.split('\n');
        const width = high ? 32 : i === 1 ? 26 : 20;
        const lines = [];
        for (const part of text.match(/[^。，？]+[。，？]?/g)) {
          const last = lines.length - 1;
          if (last < 0 || lines[last].length + part.length > width) lines.push(part);
          else lines[last] += part;
        }
        const caption = lines.join('\n');
        assert.equal(lines.join(''), text);
        return timing + ' ' + settings + '\n' + caption;
      })
      .join('\n\n') + '\n';
  await writeFile(base + '.zh-CN.vtt', vtt);
  await writeFile(base + '.json', JSON.stringify(chapters, null, 2) + '\n');
}

const more = q('[data-tutorial=node-more-btn]');
const action = q('[data-tutorial=node-action-bar]');
const menu = q('.node-action-more-menu');
const customize = q('.node-action-customize-entry');
const reset = q('.node-toolbar-customize-reset');
const back = q('.node-toolbar-customize-back');
const box = (name) => menu.getByRole('menuitemcheckbox', { name, exact: true });
const showState = async (tag) => {
  const raw = await page.evaluate(() => localStorage.getItem('tupu.v1.imageToolbarTools'));
  const toolbar = await action
    .locator('button')
    .evaluateAll((bs) => bs.map((b) => b.getAttribute('aria-label') || b.innerText));
  const items = await menu.locator('[role=menuitem]').allTextContents();
  const boxes = await menu
    .getByRole('menuitemcheckbox')
    .evaluateAll((bs) => bs.map((b) => [b.innerText, b.ariaChecked]));
  remember.push({ tag, raw, toolbar, items, boxes });
  console.log(tag, raw, toolbar.join(','), items.join(','), boxes.map((b) => b.join(':')).join(','));
};
const original = q('.react-flow__node').first();
const plus = original.locator('.node-add-wrap.right .node-add-btn');
const add = q('.node-add-pick-item').filter({ hasText: '图片' }).first();
const input = q('[data-tutorial-target=prompt-input]').last();
const hover = (loc) => point(loc, false);
const top = (name) => exact(name, action);
const closeMenu = async () => {
  await focus();
  await page.keyboard.press('Escape');
  await menu.waitFor({ state: 'hidden' });
};
const move = (x, y) => page.mouse.move(x, y, { steps: check ? 3 : 18 });
const expected = ['一键高清', '去白底', '画板', '一键分层', '图片编辑', '调色', '裁剪'];
// This second tab is a local blank document, not another login. It can
// confirm shared browser storage, never cross-account or device syncing.
async function readInSiblingTab() {
  const peer = await page.context().newPage();
  try {
    const url = origin + 'read-local-preferences';
    await peer.routeWebSocket('**/*', (socket) => socket.close());
    await peer.route('**/*', (route) =>
      route.request().url() === url
        ? route.fulfill({ contentType: 'text/html', body: '<!DOCTYPE html><title>本机偏好检查</title>' })
        : route.abort(),
    );
    await peer.goto(url);
    return await peer.evaluate(() => localStorage.getItem('tupu.v1.imageToolbarTools'));
  } finally {
    await peer.close();
  }
}
async function inspect(tag, tools, keys) {
  await showState(tag);
  const s = remember.at(-1);
  assert.deepEqual(s.toolbar, [...tools, '下载', '更多操作']);
  assert.deepEqual(JSON.parse(s.raw), keys);
  if (check && ['checked', 'tiny', 'reset'].includes(tag)) {
    s.peer = await readInSiblingTab();
    assert.equal(s.peer, s.raw);
  }
  if (s.boxes.length) {
    assert.deepEqual(
      s.boxes.map(([name]) => name),
      expected,
    );
    assert.deepEqual(
      s.boxes.filter(([, yes]) => yes === 'true').map(([name]) => name),
      tools,
    );
  }
  await snap(tag);
}
async function toggle(name, checked) {
  const target = box(name);
  assert.equal(await target.getAttribute('aria-checked'), String(!checked));
  await point(target);
  await sleep(120);
  assert.equal(await target.getAttribute('aria-checked'), String(checked));
}
async function emphasize(loc, ms) {
  await hover(loc);
  await focus(loc);
  await wait(ms);
  await focus();
}
async function pan(distance) {
  const before = await original.boundingBox();
  await move(540, 565);
  await page.mouse.down({ button: 'middle' });
  await move(540 + distance, 565);
  await page.mouse.up({ button: 'middle' });
  await sleep(320);
  const after = await original.boundingBox();
  assert.ok(Math.abs(after.x - before.x - distance) < 3);
}
async function openTools() {
  await point(more);
  await customize.waitFor();
  await sleep(190);
  // A long menu can be 10px taller than its scroll box. Scrolling closes
  // the Tupu menu. Tap the visible label without Playwright auto-scrolling.
  const entry = await customize.boundingBox(),
    container = await menu.boundingBox();
  const x = entry.x + entry.width * 0.48,
    y = Math.min(entry.y + entry.height * 0.5, container.y + container.height - 8);
  assert.ok(
    await customize.evaluate((el, p) => el.contains(document.elementFromPoint(p.x, p.y)), { x, y }),
  );
  await move(x, y);
  await wait(350);
  await page.mouse.click(x, y);
  await box('去白底').waitFor();
  await sleep(230);
}
async function captureBar() {
  await focus();
  await move(200, 438);
  await sleep(280);
  const pixels = await action.screenshot({ type: 'png' });
  return 'data:image/png;base64,' + pixels.toString('base64');
}
async function intake(tag) {
  const data = await page.evaluate(async () => {
    const { useCanvasStore } = await import('/src/state/store.ts');
    const { nodes, edges } = useCanvasStore.getState();
    return {
      nodes: nodes.map((n) => ({
        id: n.id,
        type: n.type,
        source: n.data.content,
        origin: n.data.origin,
        prompt: n.data.prompt,
      })),
      edges: edges.map((e) => [e.source, e.target]),
    };
  });
  assert.equal(data.nodes[0].source, '/tutorial/lesson07-render.jpg');
  assert.equal(data.nodes[0].origin, 'uploaded');
  assert.equal(data.nodes[0].type, 'image');
  assert.equal(data.nodes.length, tag === 'lamp' ? 1 : 2);
  if (data.nodes.length === 2) {
    assert.deepEqual(data.edges, [[data.nodes[0].id, data.nodes[1].id]]);
    assert.equal(data.nodes[1].type, 'image');
    assert.ok(!data.nodes[1].source);
    assert.ok(!data.nodes[1].prompt);
  }
  remember.push({ tag, ...data });
}
let full, tiny;
try {
  await page.goto(origin.slice(0, -1) + lesson.path);
  await guide.waitFor();
  await step(1);
  await sleep(680);
  await intake('lamp');
  await decorate();
  await note(1, 1);
  await start({ labelStyle: style });
  await line(0, 1, async () => {
    await snap('intro');
    await wait(4500);
  });
  await line(0, 2, async () => {
    await q('#film-scene').evaluate((el) => (el.hidden = true));
    await hover(original);
    await note(1, 2);
    await snap('lamp');
    await wait(2600);
    await note(1, 3);
    await wait(1400);
    await hover(next);
    await wait(650);
  });
  await line(1, 1, async () => {
    await advance(2);
    await note(2, 1);
    await sleep(610);
    await inspect('full', expected, null);
    assert.equal(await input.count(), 0);
    await emphasize(top('图片编辑'), 1280);
    await emphasize(top('调色'), 1050);
    await emphasize(top('裁剪'), 980);
  });
  await line(1, 2, async () => {
    await note(2, 2);
    await emphasize(top('下载'), 2400);
    await note(2, 3);
    await emphasize(more, 1960);
    await snap('right');
    await advance(3);
  });
  await line(2, 1, async () => {
    await note(3, 1);
    await point(more);
    await sleep(230);
    await showState('open');
    assert.equal(remember.at(-1).items.at(-1), '自定义工具栏');
    await wait(580);
    await emphasize(customize, 1480);
    await snap('more');
    await point(customize);
    await note(3, 2);
    await sleep(340);
    await inspect('panel', expected, null);
    assert.ok(await reset.isDisabled());
    await emphasize(box('去白底'), 950);
  });
  await line(2, 2, async () => {
    await note(3, 3);
    await wait(600);
    await toggle('去白底', false);
    await step(4);
    await sleep(250);
    await inspect(
      'checked',
      expected.filter((t) => t !== '去白底'),
      ['hdUpscale', 'board', 'layerSplit', 'poster', 'colorGrade', 'crop'],
    );
    await emphasize(box('去白底'), 880);
    await move(240, 225);
    await focus(action);
    await wait(1440);
    await focus();
  });
  await line(3, 1, async () => {
    await note(4, 1);
    await emphasize(back, 910);
    await point(back);
    await note(4, 2);
    await sleep(240);
    await showState('overflow');
    assert.equal(remember.at(-1).items[0], '去白底');
    const hidden = menu.getByRole('menuitem', { name: '去白底', exact: true });
    await hover(hidden);
    await focus(hidden);
    await snap('overflow');
    await wait(2950);
    await focus();
  });
  await line(3, 2, async () => {
    await closeMenu();
    await note(4, 3);
    await move(560, 420);
    await wait(960);
    await point(original);
    await sleep(400);
    await focus(action);
    await wait(1770);
    await snap('memory');
    await focus();
    await advance(5);
  });
  await line(4, 1, async () => {
    await note(5, 1);
    await openTools();
    for (const name of ['画板', '调色', '裁剪']) await toggle(name, false);
    await inspect('poster', ['一键高清', '一键分层', '图片编辑'], ['hdUpscale', 'layerSplit', 'poster']);
    await focus(action);
    await wait(1560);
    await focus();
  });
  await line(4, 2, async () => {
    await note(5, 2);
    await toggle('一键分层', false);
    await toggle('画板', true);
    await inspect('board', ['一键高清', '画板', '图片编辑'], ['hdUpscale', 'board', 'poster']);
    await focus(action);
    await wait(1360);
    await focus();
    await note(5, 3);
    await toggle('一键高清', false);
    await toggle('画板', false);
    await inspect('tiny', ['图片编辑'], ['poster']);
    await wait(640);
    await closeMenu();
    tiny = await captureBar();
    await emphasize(top('下载'), 980);
    await snap('compact');
    await advance(6);
  });
  await line(5, 1, async () => {
    await note(6, 1);
    await emphasize(top('图片编辑'), 1280);
    await hover(original);
    await wait(950);
    await move(478, 443);
    await wait(1100);
    await note(6, 2);
    await hover(original);
    await hover(plus);
    await snap('add');
  });
  await line(5, 2, async () => {
    await point(plus);
    await emphasize(add, 630);
    await point(add);
    await sleep(850);
    await pan(-180);
    await note(6, 3);
    await hover(input);
    await focus(input);
    await intake('downstream');
    const chip = q('.node-prompt-box').locator('img[src*="lesson07-render.jpg"]').first();
    await chip.waitFor();
    await snap('lower');
    await wait(1550);
    await focus();
    await hover(chip);
    await wait(950);
    await hover(input);
  });
  await line(6, 1, async () => {
    await note(7, 1);
    await point(original);
    await sleep(370);
    await pan(180);
    await advance(7);
    await note(7, 2);
    await openTools();
    await toggle('去白底', true);
    await inspect('single', ['去白底', '图片编辑'], ['cutWhite', 'poster']);
    await focus(action);
    await wait(1390);
    await focus();
  });
  await line(6, 2, async () => {
    await note(7, 3);
    await emphasize(reset, 410);
    await point(reset);
    await sleep(420);
    await inspect('reset', expected, null);
    assert.ok(await reset.isDisabled());
    await closeMenu();
    full = await captureBar();
    assert.equal((await next.innerText()).trim(), '完成');
    await point(next);
    await guide.waitFor({ state: 'hidden' });
    await q('#film-notes').evaluate((el) => (el.hidden = true));
    await sleep(840);
    await intake('finished');
    await snap('end');
    await recap(full, tiny);
    await snap('compare');
    await wait(3790);
  });
  assert.deepEqual(errors, []);
  assert.deepEqual(jobs, []);
  assert.deepEqual(remote, []);
  assert.deepEqual(requests, []);
  if (!check) {
    await finish();
    await calibrate(output);
  }
} catch (e) {
  await snap('failure', true);
  console.log('image status', await action.count(), 'jobs', jobs, 'errors', errors);
  throw e;
} finally {
  close();
  await writeFile(
    dir + (check ? 'check' : 'film') + '.json',
    JSON.stringify({ notes, jobs, errors, remote, requests, routes, remember, talk }, null, 2),
  );
  await b.close();
  await server.close();
}
