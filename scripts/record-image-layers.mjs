// Run the actual Tupu practice overlay in a separate Vite server, with an in-memory
// mock for every API and no external network or active socket. --check tests the
// flow, --stage records a review copy in .local/layers-film, no flag replaces the film.
import { chromium } from '../../tupu/node_modules/playwright/index.mjs';
import { createServer } from '../../tupu/node_modules/vite/dist/node/index.js';
import { mockApi, workflow } from '../../tupu/scripts/test/layerSplitMenu.browser.mjs';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { narrator } from './record-lesson-narration.mjs';
import { existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';

import { assets, depthPoster } from '../reader/depth-model.ts';
const check = process.argv.includes('--check');

await mkdir('.local/layers-film', { recursive: true });
const catalog = JSON.parse(await readFile('public/learn/catalog.json'));
const lesson = catalog.find((l) => l.id === 'design-image-layers');
if (lesson?.steps.length !== 13 || lesson.steps.some((s) => !s.audio || !existsSync('public' + s.audio))) {
  throw Error('音箱分层课程需要完整的 13 步本地素材。');
}
// A separate Vite instance and a clean profile ensure only the practice fixture can run.
const root = resolve('../tupu');
const server = await createServer({
  root,
  cacheDir: resolve('.local/layers-film/cache'),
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

// Fixture models mirror the menu choices; all downstream tasks in this lesson
// must resolve locally to the bundled studio image.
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
const dir = '.local/layers-film/';

// The course still uses its old split choices in the text. Keep the live buttons
// and replace the superseded paragraphs with clearly marked recording notes.
const talk = [
  [
    '给音箱换个舞台',
    '客厅里的这台音箱，要做一张新品海报。先让它从沙发前走上影棚展台。',
    '第二个要求，大字藏在音箱后面，银色顶盖要完整露出来。',
  ],
  [
    '换场景和拆图层',
    '换背景这一步，会得到一张新的平面图。还不能把字放在产品身后。',
    '要让音箱挡住字，需要能独立摆放的主体。这里用手工准备的练习素材。',
  ],
  [
    '分层菜单，先看拆分方式',
    '如果看到旧教程里说的两层、四层，先看你自己的菜单。',
    '自动拆分由模型判断。想单独拆出音箱，可以用自定义拆分来框选。',
  ],
  [
    '认准待分层主图',
    '在客厅图里找到音箱。记住银色顶盖、绿色机身，还有正面的网孔。',
    '点选这张图，看上方工具栏。如果没看见一键分层，也可以找找更多操作。',
  ],
  [
    '打开一键分层，先不拆',
    '点一键分层。这里能选自动、快速和自定义。切换选项不会立即开始。',
    '先点取消。演练里直接开始拆分，可能会出现预设的花展稿。',
  ],
  [
    '从客厅图接出图片',
    '这次先做换背景。移到客厅图的右侧，点加号，选择图片。',
    '看输入框上方的缩略图，确认接进来的是客厅音箱。',
  ],
  [
    '把保留项写在前面',
    '点一键填入示例提示词。开头写清楚，想保留音箱的外观、比例和角度。',
    '再说换成深灰展台，光从侧后方打来。别忘了给标题留位置。',
  ],
  [
    '生成演练样片',
    '确认右边选的是演练，再点下方的生成。这一步会回放固定样片。',
    '右边多了一张影棚图。只有一条连线，音箱和背景还在同一张图上。',
  ],
  [
    '让大字退到音箱身后',
    '来看学院的手工分层练习稿。左图的背景大字压住了顶盖。',
    '把背景大字下移一层，让音箱挡住部分字母。再看右图，顶盖露出来了。',
  ],
  [
    '给投影留一层',
    '从下往上看，先放影棚底图，再加接触投影。',
    '把音箱放回去，检查底边是否贴着投影。要移动音箱，也要照看影子。',
  ],
  [
    '框选音箱，写明要求',
    '回到画布，先收起跟练。点一键分层，选自定义拆分，再点下一步。',
    '打开框选内容，拖框圈住音箱。保留区域标记，补上要求。这次只演示，点取消。',
  ],
  [
    '先验图，再决定是否拆分',
    '放大两张图看顶盖和网孔。换完背景，也要复查产品本身。',
    '影棚图里，顶盖上方只有不到两成画高。先把标题摆上去试试，再决定是否需要分层。',
  ],
  [
    '在学院完成排版',
    '点完成，画布上留下两张平面图。实战拆分前，请先确认费用。',
    '接下来，用学院练习稿把标题改成听见层次，再锁定音箱主体。',
  ],
];
const memos = [
  ['设计任务', '从客厅移到深灰展台。', '让背景大字退到音箱身后，保留完整的金属顶盖。'],
  ['换背景　→　找光线和构图', '拆图层　→　让主体可以独立移动', '本片的分层演示使用学院手工制作的练习素材。'],
  [
    '以眼前的菜单为准。',
    '自动拆分由模型判断。快速拆分更粗，部分环境不显示。',
    '要指定主体或框选位置，可用自定义拆分。',
  ],
  ['客厅素材\n待分层主图 · 客厅蓝牙音箱', '核对银色顶盖、网孔和机身比例。'],
  [
    '先看菜单，再取消。',
    '演练点「开始拆分」可能载入花展演示稿。',
    '普通画布分层会另建编辑稿，实际生成前先核对费用。',
  ],
  ['客厅音箱右侧 ＋ → 图片', '新图与客厅图之间有一条连线，输入框上方还有缩略图。'],
  ['保留　音箱外观与角度', '替换　深灰微水泥展台', '补充　侧逆光、上方留白'],
  ['先确认「演练」。', '这里回放预置影棚图，修改提示词不会改变结果。', '成图是平面样片，尚未拆层。'],
  ['试排用的是学院练习稿。', '背景大字放在音箱主体下面、接触投影上面。', '检查边缘和字母轮廓。'],
  ['影棚底图\n接触投影\n音箱主体', '分开准备投影，可以单独调整它的位置与浓淡。'],
  ['一键分层 → 自定义拆分', '点「框选内容」后再拖动。保留区域标记，补充描述。', '这次只练选择区域，最后取消。'],
  ['检查顶盖与网孔。', '先确认产品细节，再看文字有没有遮挡。', '实战建议先选稿、确认费用，再按需要拆分。'],
  ['学院练习', '背景大字下移一层。', '把「声音提案」改成「听见层次」。', '锁定音箱主体，避免误移。'],
];
const style =
  `
#lesson-info {
 top:9px!important;padding:9px 21px!important;font-size:18px!important;
 display:flex;align-items:center;gap:15px;letter-spacing:.2px;
 background:#101216fa!important;white-space:pre!important;line-height:24px!important
}
#lesson-info::before{
 content:"灵感图谱    /    本机演练";font-size:14px;line-height:20px;
 color:#ffdb76;padding-right:16px;border-right:1px solid #fff5
}
#lesson-info:empty::after{content:"01   给音箱换个舞台"}
.board-cost,.mp-price {visibility:hidden!important}
.ui-toast-viewport{top:62px!important}
.tutorial-step-list > * {display:none!important}
.tutorial-step-list {overflow:clip!important;padding:0!important}
.tutorial-step-list::before {
 content:"录屏笔记";flex:none;font-weight:650;letter-spacing:1px;color:#f9d46f;
 font-size:15px;line-height:23px;margin:24px 22px 0
}
.tutorial-step-list::after {
 content:var(--lesson-notes);order:-1;position:absolute;left:0;right:0;
 color:#eceff4;font-size:17px;line-height:1.64;white-space:pre-line;pointer-events:none;
 margin:58px 22px 0;letter-spacing:.1px;
}
.tutorial-panel:has(.tutorial-step-counter) .tutorial-step-list {position:relative;}
.tutorial-panel:has(.tutorial-step-counter) .tutorial-step-list::after{top:0}
` +
  memos
    .map((memo, i) => {
      const current = '.tutorial-panel:has(.tutorial-step-row:nth-child(' + (i + 2) + ').is-current)';
      // Use a pseudo-element, independent of React's lesson text and step checks.
      return (
        current +
        '{--lesson-notes:' +
        JSON.stringify(memo.join('\n\n')).replaceAll('\\n', '\\A ') +
        ';}' +
        current +
        ' .tutorial-current-card > :not(.tutorial-current-meta,.tutorial-example-box){display:none!important}'
      );
    })
    .join('\n') +
  `
#study-sheet{box-sizing:border-box;position:fixed;display:none;left:85px;top:106px;
 width:1016px;padding:24px 30px 25px;border-radius:26px;border:1px solid #ffffff24;
 background:#1c2025;box-shadow:0 20px 80px #0006;pointer-events:none;
 z-index:2147483600;font:500 18px/1.5 "PingFang SC",sans-serif;color:#f0f2f4;}
#study-sheet[data-phase]{display:block}
body:has(#study-sheet[data-phase]) :is(.react-flow__viewport,.react-flow canvas,.node-prompt-box,.tutorial-spotlight-layer){opacity:0!important}
#study-sheet .bar{display:flex;align-items:center;justify-content:space-between;height:43px;gap:30px;margin-bottom:18px}
#study-sheet .bar b{font-size:29px;letter-spacing:-.5px;font-weight:640}
#study-sheet .bar span{font-size:16px;color:#c9d0d7}
#study-sheet .duo{display:grid;grid-template-columns:1fr 1fr;gap:18px;}
#study-sheet figure{margin:0;min-width:0}
#study-sheet .tile {position:relative;border-radius:14px;overflow:hidden;
 background-color:#363b42;
 background-image:conic-gradient(#494e55 25%,transparent 25%,transparent 50%,#494e55 50%,#494e55 75%,transparent 75%);background-size:24px 24px}
#study-sheet .tile canvas{display:block;width:100%;height:auto}
#study-sheet figcaption{font-size:18px;display:flex;justify-content:space-between;align-items:center;margin-top:13px;color:#e5e9ee}
#study-sheet figcaption span{font-size:15px;color:#b5bfc7}
#study-sheet .tag {display:none;position:absolute;inset:0;pointer-events:none}
#study-sheet[data-phase=choose] .last .tag{display:block;inset:15% 32.6% 16% 32.6%;border:2px solid #d4f48d;box-shadow:0 0 0 600px #10131465}
#study-sheet[data-phase=top] .tag{display:block;height:18.8%;border-bottom:2px dashed #d4f48d;background:#d4f48d12}
#study-sheet[data-phase=top] .first .tag{height:55.1%}
#study-sheet[data-phase=final]{left:260px;top:143px}
#study-sheet figure{transition:opacity .22s}
#study-sheet[data-take=first] .last,#study-sheet[data-take=last] .first{opacity:.36}
#study-sheet[data-phase=order] .first .tag,#study-sheet[data-phase=order] .last .tag{
 display:block;inset:17.5% 36% 68% 36%;border:2px solid #ffd778;border-radius:50%}
#tutorial-point{opacity:1}
body:has(#study-sheet[data-phase]) #tutorial-point{opacity:0}
.layer-split-side .layer-count-grid+.layer-count-hint{font-size:0!important}
.layer-split-side .layer-count-grid+.layer-count-hint::after{content:"录屏笔记   /   报价为演练占位，实战拆分请先核对费用。";font-size:13px;color:#ffdb76}
`;

// Draw the supplied teaching assets into illustrative comparison cards.
// No editing operations are injected into the application or the lesson engine.
async function visuals() {
  for (const path of Object.values(assets)) {
    assert.ok(/^\/learn\/(kits|media)\/[A-Za-z0-9.-]+$/.test(path));
    await page.route(origin.slice(0, -1) + path, (r) => r.fulfill({ path: resolve('public' + path) }));
  }
  await page.evaluate(
    async ({ assets, plain, done }) => {
      const records = {};
      for (const [key, src] of Object.entries(assets)) {
        const img = new Image();
        img.src = src;
        await img.decode();
        if (img.naturalWidth !== 1280 || img.naturalHeight !== 960) throw Error('请复核尺寸 ' + key);
        records[key] = img;
      }
      const wrap = document.createElement('section');
      wrap.id = 'study-sheet';
      const frame = (tag) =>
        '<figure class="' +
        tag +
        '"><div class="tile"><canvas width="1280" height="960"></canvas><i class="tag"></i></div><figcaption></figcaption></figure>';
      wrap.innerHTML =
        '<div class="bar"><b></b><span></span></div><div class="duo">' +
        frame('first') +
        frame('last') +
        '</div>';
      document.body.append(wrap);
      function draw(box, [image, label, aside]) {
        const ctx = box.querySelector('canvas').getContext('2d');
        const info = box.querySelector('figcaption'),
          note = document.createElement('span');
        note.textContent = aside;
        info.replaceChildren(label, note);
        ctx.clearRect(0, 0, 1280, 960);
        const render = (k) => ctx.drawImage(records[k], 0, 0);
        if (records[image]) return render(image);
        if (image === 'leftDetail') return ctx.drawImage(records.room, 502, 503, 236, 177, 0, 0, 1280, 960);
        if (image === 'rightDetail') return ctx.drawImage(records.studio, 327, 110, 639, 479, 0, 0, 1280, 960);
        if (image === 'cast') {
          render('back');
          render('shadow');
          return;
        }
        if (image === 'product') {
          render('back');
          render('shadow');
          render('speaker');
          return;
        }
        render('back');
        const doc = image === 'bad' ? plain : done;
        for (const layer of doc.layers) {
          if (layer.kind === 'image') {
            render(layer.id);
            continue;
          }
          ctx.save();
          ctx.font =
            layer.weight +
            ' ' +
            layer.size +
            'px ' +
            (layer.id === 'echo' ? 'Arial, ' : '') +
            '"PingFang SC",sans-serif';
          ctx.textAlign = layer.align;
          ctx.fillStyle = layer.fill;
          ctx.textBaseline = 'middle';
          ctx.letterSpacing = (layer.letterSpacing || 0) + 'px';
          ctx.fillText(
            layer.id === 'headline' && image !== 'ready' ? '声音提案' : layer.text,
            layer.align === 'center'
              ? layer.x + layer.w / 2
              : layer.align === 'right'
                ? layer.x + layer.w
                : layer.x,
            layer.y + layer.h / 2,
            layer.w,
          );
          ctx.restore();
        }
      }
      wrap.render = ([phase, title, subtitle, left, right]) => {
        if (!phase) {
          delete wrap.dataset.phase;
          return;
        }
        wrap.dataset.phase = phase;
        wrap.dataset.take = '';
        wrap.querySelector('b').textContent = title;
        wrap.querySelector('.bar span').textContent = subtitle;
        draw(wrap.querySelector('.first'), left);
        draw(wrap.querySelector('.last'), right);
      };
    },
    { assets, plain: depthPoster(), done: depthPoster(undefined, true) },
  );
}
const cards = {
  choose: [
    'choose',
    '想拆出哪一部分？',
    '拆分方式　 /　框选示意',
    ['studio', '自动拆分', '由模型判断'],
    ['studio', '自定义拆分', '指定音箱'],
  ],
  room: [
    'pair',
    '从客厅到影棚',
    '课程图片　 /　1280 × 960',
    ['room', '01　原始主图', '客厅'],
    ['studio', '02　重组样片', '微水泥展台'],
  ],
  final: [
    'final',
    '交给你，完成一张新品海报',
    '学院练习稿　 /　手工分层',
    ['studio', '影棚样片', '平面图'],
    ['ready', '听见层次', '排版示意'],
  ],
  lead: [
    'pair',
    '大字放在音箱身后',
    '学院练习稿　 /　手工分层',
    ['studio', '平面图', '金属顶盖'],
    ['ready', '排版示意', '留意大字与顶盖'],
  ],
  split: [
    'pair',
    '把音箱和背景分开使用',
    '学院练习稿　 /　手工分层',
    ['speaker', '音箱主体', '透明区域用方格表示'],
    ['back', '影棚底图', '无音箱与接触投影'],
  ],
  front: [
    'order',
    '看看字遮住了什么',
    '学院练习稿　 /　叠放顺序示意',
    ['bad', '背景大字在上', '挡住顶盖'],
    ['good', '音箱主体在上', '顶盖完整'],
  ],
  floor: [
    'pair',
    '检查桌面上的影子',
    '学院练习稿　 /　手工分层',
    ['back', '01　影棚底图', '只有展台'],
    ['cast', '02　叠入接触投影', '看展台上表面'],
  ],
  shadow: [
    'pair',
    '让底边贴住投影',
    '学院练习稿　 /　手工分层',
    ['cast', '02　加入投影', '尚未摆放音箱'],
    ['product', '03　放入音箱主体', '核对接触位置'],
  ],
  detail: [
    'pair',
    '看顶盖的厚度和网孔的边缘',
    '两张课程图　 /　局部放大',
    ['leftDetail', '客厅图', '原物较小，放大略模糊'],
    ['rightDetail', '影棚样片', '网孔与反光更清楚'],
  ],
  top: [
    'top',
    '上方到底还剩多少空间？',
    '顶盖最高点到上边缘　 /　相对画高',
    ['room', '客厅图', '约 55%'],
    ['studio', '影棚样片', '约 19%'],
  ],
};
const sheet = (key) => q('#study-sheet').evaluate((el, card) => el.render(card), cards[key] || []);
const focus = (take) => q('#study-sheet').evaluate((el, t) => (el.dataset.take = t), take);
const q = (s) => page.locator(s);
const exact = (name, root = page) => root.getByRole('button', { name, exact: true });
const guide = q('.tutorial-panel'),
  next = q('.tutorial-foot button').last();
const counter = q('.tutorial-step-counter');
const step = (n) => counter.filter({ hasText: n + ' / 13' }).waitFor({ timeout: 6700 });
const sleep = (t) => page.waitForTimeout(t);
const notes = [];
const collapse = async () => {
  await point(exact('收起跟练面板'));
  await guide.waitFor({ state: 'hidden' });
  await sleep(250);
};
const resume = async () => {
  await point(q('.tutorial-resume-pill'));
  await guide.waitFor();
  await sleep(280);
};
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
    card: document.querySelector('.tutorial-step-body')?.innerText,
  }));
  const note = { tag, txt, buttons, info };
  notes.push(note);
  console.log(tag, txt.slice(-133).replaceAll('\n', ' | '), full ? buttons.slice(-16) : '');
}
const output = (process.argv.includes('--stage') ? dir : 'public/learn/recordings/') + lesson.id;
const { start, close, line, point, finish, wait } = await narrator({
  page,
  talk,
  dir,
  check,
  output,
  posterAt: (cs) => cs[1].seconds - 2.4,
});
const original = q('.react-flow__node')
  .filter({ has: q('img[src*=lesson03-result]') })
  .first();
const nodes = q('.react-flow__node'),
  downstream = nodes.last();
const newImage = () => q('.node-add-pick-item').filter({ hasText: '图片' }).first();
const run = q('[data-tutorial-target=run-btn]').last();
const input = q('[data-tutorial-target=prompt-input]').last();
const plus = (node) => node.locator('.node-add-wrap.right .node-add-btn');
const playerState = () =>
  page.evaluate(async () => {
    const store = await import('/src/state/store.ts');
    const { nodes, edges } = store.useCanvasStore.getState();
    return {
      nodes: nodes.map((n) => ({
        id: n.id,
        type: n.type,
        name: n.data.name,
        prompt: n.data.prompt,
        source: n.data.content?.slice(0, 56),
        w: n.data.posterDoc?.base?.w,
        layers: n.data.posterDoc?.layers?.map((m) => m.name),
        origin: n.data.origin,
        selected: n.selected,
        level: n.data.tutorialSlot,
      })),
      edges: edges.map((e) => [e.source, e.target]),
    };
  });
const remember = [];
const advance = async (n) => {
  await point(next);
  await step(n);
  await sleep(n === 4 || n === 6 ? 720 : 240);
  await snap('step' + n);
};
const mode = exact('一键分层');
const menu = q('.layer-split-menu');
// Begin each chapter on the first frame of its own visible title. The capture
// stream trails the DOM clock slightly, especially when a window opens or closes.
async function calibrate(base) {
  const chapters = JSON.parse(await readFile(base + '.json', 'utf8'));
  const subtitles = (await readFile(base + '.zh-CN.vtt', 'utf8')).trim().split('\n\n');
  await writeFile(dir + 'clock.json', JSON.stringify(chapters, null, 2));
  assert.equal(chapters.length, 13);
  assert.equal(subtitles.length, 27);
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
  for (const chapter of chapters) {
    if (chapter.step === 1) continue;
    const from = Math.floor(chapter.seconds * 24);
    let best = from;
    for (let i = from - 1; i <= from + 7; i++) if (change(i) > change(best)) best = i;
    assert.ok(change(best) > 4, '请核对第 ' + chapter.step + ' 章的起始画面');
    const seconds = Math.ceil(((best + 0.32) * 100) / 24) / 100;
    assert.ok(seconds < chapter.seconds + 0.22, '本次录屏帧率不足，章标晚于讲解开始，请重试');
    chapter.seconds = seconds;
  }
  // Place each subtitle away from the controls being demonstrated. The
  // source toolbar and region dialog sit closer to the top edge than usual.
  const vtt =
    subtitles
      .map((cue, i) => {
        if (!i) return cue;
        const n = Math.ceil(i / 2);
        const settings =
          n === 11
            ? 'line:' + (i === 21 ? 13 : 7.5) + '% position:50% size:94%'
            : [5, 6, 7, 8].includes(n) || i === 8 || i === 25
              ? 'line:' + (i === 11 ? 7.5 : 12) + '% position:38% size:73%'
              : n === 13
                ? 'line:79% position:50% size:94%'
                : 'line:75% position:38% size:73%';
        // Native Chinese captions can clip at the end of a long unbroken
        // line. Keep the spoken cue intact, with a break at a clause boundary.
        const [timing, text] = cue.split('\n');
        const wide = n === 11 || i === 26;
        const width = wide ? 30 : 23;
        const center = text.length / 2;
        const boundary = Array.from(text.matchAll(/[。，？]/g), (m) => m.index + 1)
          .slice(0, -1)
          .sort((a, b) => Math.abs(a - center) - Math.abs(b - center))[0];
        const caption =
          text.length > width && boundary ? text.slice(0, boundary) + '\n' + text.slice(boundary) : text;
        return timing + ' ' + settings + '\n' + caption;
      })
      .join('\n\n') + '\n';
  await writeFile(base + '.zh-CN.vtt', vtt);
  await writeFile(base + '.json', JSON.stringify(chapters, null, 2) + '\n');
}

const hover = (loc) => point(loc, false);
const stage = async (n) => {
  await advance(n);
  await wait(150);
};
const fill = guide.locator('button').filter({ hasText: '一键填入示例' });
const region = page.getByRole('dialog', { name: '自定义拆分' });
const frame = region.locator('.layer-split-frame');
const prompt = region.getByRole('textbox', { name: '拆分提示词' });
const toMenu = async (label, send = true) => {
  await point(exact(label, menu), send);
  await sleep(310);
};
const assertCounts = async () => {
  const s = await playerState();
  remember.push(s);
  assert.equal(s.nodes.length, 2);
  assert.equal(s.nodes[0].source, '/tutorial/lesson03-result.jpg');
  assert.deepEqual(s.edges, [[s.nodes[0].id, s.nodes[1].id]]);
  assert.ok(s.nodes.every((n) => n.type === 'image' && !n.layers));
  return s;
};
const summary = async () => {
  const s = await assertCounts();
  assert.equal(s.nodes[1].prompt, lesson.steps[6].prompt);
  assert.equal(s.nodes[1].source, '/tutorial/lesson10-recomp.jpg');
};
try {
  await page.goto(origin.slice(0, -1) + lesson.path);
  await guide.waitFor();
  await step(1);
  await visuals();
  await sheet('room');
  await start({ labelStyle: style });
  await line(0, 1, async () => {
    await snap('intro');
    await wait(1320);
    await focus('first');
    await wait(1770);
    await focus('');
  });
  await line(0, 2, async () => {
    await sheet('lead');
    await snap('lead');
    await wait(4740);
    await stage(2);
  });
  await line(1, 1, async () => {
    await sheet('room');
    await wait(1560);
    await focus('last');
    await snap('studio');
  });
  await line(1, 2, async () => {
    await sheet('split');
    await snap('split');
    await wait(5380);
    await stage(3);
  });
  await line(2, 1, async () => {
    await sheet('choose');
    await focus('first');
    await wait(1600);
    await focus('');
    await snap('modes');
  });
  await line(2, 2, async () => {
    await wait(2110);
    await focus('last');
    await wait(2900);
    await stage(4);
    await sheet();
  });
  await line(3, 1, async () => {
    await hover(original);
    await wait(1460);
    await sheet('detail');
    await focus('first');
    await snap('source');
    await wait(3370);
    await sheet();
  });
  await line(3, 2, async () => {
    await wait(450);
    await point(original);
    await sleep(560);
    assert.equal((await playerState()).nodes.length, 1);
    await hover(mode);
    await snap('tools');
    await wait(2350);
    await hover(exact('更多操作'));
    await wait(1030);
    await stage(5);
  });
  await line(4, 1, async () => {
    await point(mode);
    await menu.waitFor();
    await snap('menu');
    const text = await menu.innerText();
    remember.push({ text });
    assert.match(text, /自动拆分/);
    assert.match(text, /快速拆分/);
    assert.match(text, /自定义拆分/);
    await wait(1480);
    await toMenu('快速拆分');
    await snap('quick');
    await wait(1210);
    await toMenu('自定义拆分');
    await snap('custom');
    assert.equal((await playerState()).nodes.length, 1);
  });
  await line(4, 2, async () => {
    await toMenu('取消');
    await menu.waitFor({ state: 'hidden' });
    await snap('noSplit');
    await wait(4330);
    await stage(6);
  });
  await line(5, 1, async () => {
    await hover(original);
    await wait(1740);
    await point(plus(original));
    await wait(930);
    await hover(newImage());
    await snap('choice');
    await wait(580);
    await point(newImage());
    await step(7);
    await sleep(720);
    await snap('hook');
    await assertCounts();
  });
  await line(5, 2, async () => {
    const thumb = q('.node-prompt-box').locator('img[src*="lesson03-result"]').first();
    await hover(thumb);
    await snap('thumb');
    await wait(1450);
    await hover(input);
  });
  await line(6, 1, async () => {
    await hover(fill);
    await wait(1660);
    await point(fill);
    await step(8);
    await sleep(550);
    await snap('filled');
    assert.equal((await assertCounts()).nodes[1].prompt, lesson.steps[6].prompt);
    await hover(input);
  });
  await line(6, 2, async () => {
    await page.mouse.move(932, 485, { steps: 15 });
    await snap('notes');
  });
  await line(7, 1, async () => {
    await hover(guide.getByText('演练 · 0金币', { exact: true }));
    await wait(1050);
    await hover(run);
    await snap('before');
    await wait(650);
    await point(run);
    await step(9);
    await sleep(880);
    await snap('after');
    await summary();
  });
  await line(7, 2, async () => {
    await hover(downstream);
    await snap('product');
    const sizes = await nodes
      .locator('img')
      .evaluateAll((ims) => ims.map((i) => [i.naturalWidth, i.naturalHeight]));
    remember.push({ sizes });
    assert.deepEqual(sizes, [
      [1280, 960],
      [1280, 960],
    ]);
    await wait(2100);
    await hover(original);
    await wait(1500);
  });
  await line(8, 1, async () => {
    await sheet('front');
    await focus('first');
    await snap('backwards');
  });
  await line(8, 2, async () => {
    await focus('');
    await wait(1670);
    await snap('correct');
    await wait(1380);
    await focus('last');
    await wait(2150);
    await stage(10);
  });
  await line(9, 1, async () => {
    await sheet('floor');
    await snap('floor');
    await wait(1730);
    await focus('last');
  });
  await line(9, 2, async () => {
    await sheet('shadow');
    await wait(1410);
    await focus('last');
    await snap('shadow');
    await wait(2160);
    await focus('');
    await wait(1050);
    await stage(11);
    await sheet();
  });
  await line(10, 1, async () => {
    await wait(620);
    await collapse();
    await sleep(390);
    await point(mode);
    await menu.waitFor();
    await wait(1190);
    await toMenu('自定义拆分');
    await snap('chooseCustom');
    await wait(900);
    await toMenu('下一步');
    await region.waitFor();
    await sleep(420);
    await snap('customStart');
  });
  await line(10, 2, async () => {
    await point(exact('框选内容', region));
    await wait(580);
    const box = await frame.boundingBox();
    assert.ok(box);
    const dragTo = (x, y, n) => page.mouse.move(box.x + box.width * x, box.y + box.height * y, { steps: n });
    await dragTo(0.326, 0.155, 19);
    await wait(260);
    await page.mouse.down();
    await dragTo(0.673, 0.84, 43);
    await wait(240);
    await page.mouse.up();
    await sleep(350);
    await snap('region');
    assert.equal(await prompt.inputValue(), '【区域1】');
    await point(prompt);
    await prompt.press('End');
    await wait(380);
    await page.keyboard.insertText('单独提取音箱，保留银色顶盖和网孔。');
    await sleep(310);
    await snap('phrase');
    remember.push({ prompt: await prompt.inputValue(), menu: await region.innerText() });
    assert.match(await prompt.inputValue(), /区域1】单独提取音箱/);
    await wait(1400);
    await point(exact('取消', region));
    await region.waitFor({ state: 'hidden' });
    await sleep(400);
    await summary();
    await resume();
    await stage(12);
  });
  await line(11, 1, async () => {
    await sheet('detail');
    await snap('detail');
    await wait(1630);
    await focus('last');
    await wait(1850);
    await focus('');
  });
  await line(11, 2, async () => {
    await sheet('top');
    await snap('top');
    await wait(4970);
    await stage(13);
    await sheet();
  });
  await line(12, 1, async () => {
    await wait(530);
    await point(next);
    await guide.waitFor({ state: 'hidden' });
    await sleep(600);
    await page.mouse.move(1170, 585, { steps: 18 });
    await snap('end');
    await summary();
  });
  await line(12, 2, async () => {
    await sheet('final');
    await snap('deliver');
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
  console.log('image status', await downstream.count(), 'jobs', jobs, 'errors', errors);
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
