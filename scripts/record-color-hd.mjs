// Run the actual Tupu practice overlay in a separate Vite server, with an in-memory
// mock for every API and no external network or active socket. --check tests the
// flow, --stage records a review copy in .local/facade-walk, --install replaces the film after review.
import { chromium } from '../../tupu/node_modules/playwright/index.mjs';
import { createServer } from '../../tupu/node_modules/vite/dist/node/index.js';
import { mockApi, workflow } from '../../tupu/scripts/test/layerSplitMenu.browser.mjs';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { narrator } from './record-lesson-narration.mjs';
import JSZip from 'jszip';
import { createRequire } from 'node:module';
import { existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';

// Use the fixture's Sharp package too. Loading two libvips copies in one process can break macOS.
const sharp = createRequire(new URL('../../tupu/package.json', import.meta.url))('sharp');
const check = process.argv.includes('--check');
const alternate = process.argv.includes('--alternate');
if (alternate && !check) throw Error('--alternate 只能用于 --check');

const dir = alternate ? '.local/facade-walk/alternate/' : '.local/facade-walk/';
await mkdir(dir, { recursive: true });
const catalog = JSON.parse(await readFile('public/learn/catalog.json'));
const lesson = catalog.find((l) => l.id === 'design-color-hd');
if (lesson?.steps.length !== 14 || lesson.steps.some((s) => !s.audio || !existsSync('public' + s.audio))) {
  throw Error('建筑调色课程需要完整的 14 步本地素材。');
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
// must resolve locally to the bundled sunset image.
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
// Demonstrate a recovery choice without changing anything. A synthetic history
// item references only the one-node snapshot of this rehearsal.
let snapshot;
const revision = () => ({
  id: 1,
  source: 'edit',
  createdAt: new Date(Date.now() - 5 * 60000).toISOString(),
  actorName: '模拟版本',
  byteSize: JSON.stringify(snapshot || {}).length,
});
await page.route('**/api/workflows/' + canvas.id + '/revisions', (r) =>
  r.request().method() === 'GET' ? r.fulfill({ json: { revisions: [revision()] } }) : r.abort(),
);
await page.route('**/api/workflows/' + canvas.id + '/revisions/1', (r) =>
  r.request().method() === 'GET'
    ? r.fulfill({ json: { revision: { ...revision(), data: snapshot } } })
    : r.abort(),
);
await page.route('**/api/workflows/' + canvas.id + '/trash', (r) =>
  r.request().method() === 'GET' ? r.fulfill({ json: { items: [] } }) : r.abort(),
);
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
// Clip destined for an external app is kept only inside the isolated browser.
await page.addInitScript(() => {
  const capture = Object.freeze({
    localOnly: true,
    async write(items) {
      const file = await items[0].getType('image/png');
      const pixels = await createImageBitmap(file);
      window.localProof = [items.length, file.type, pixels.width, pixels.height];
      pixels.close();
    },
  });
  Object.defineProperty(navigator, 'clipboard', { value: capture });
});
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

const textToEnter = alternate ? '把建筑改成大雪覆盖的冬夜。' : lesson.steps[7].prompt;
const talk = [
  [
    '给美术馆交一张封面图',
    '美术馆想要一张傍晚的封面。先看左边的原片，玻璃幕墙和右边的两棵树都要保留。',
    '右边是演练样片。仔细看窗格里那道金光。只把画面调暖，就能得到这束光吗？',
  ],
  [
    '暖一些，还是换光线？',
    '如果想让灰墙带一点暖色，先调色温，看墙面和地面有没有一起发黄。',
    '如果想在窗上加一轮落日，就要单独处理光影。可以用图生图，之后再核对窗框和树。',
  ],
  [
    '调色先从哪一项开始',
    '先看整图。颜色偏冷，试色温。明暗太接近，试对比度。每次先动一项。',
    '看暗处的入口和亮处的墙。拉开反差后，两边的细节都要能看见。',
  ],
  [
    '找到原片上的调色入口',
    '原片出现了。单击图片，看上方的一排工具。找到半黑半白的调色图标。',
    '如果工具栏里没有调色，右键点图片，菜单里也有入口。',
  ],
  [
    '色温调到二十四，再按住对比',
    '点调色，选全部调色。把色温改到二十四。按住右上角的对比按钮，松手看暖色回来。',
    '下载一张试色图。我们想从原片继续，所以点取消，放弃这次试调。',
  ],
  [
    '从原片接出参考图',
    '回到原片右侧。点加号，选图片。确认两个节点之间出现连线。',
    '看输入框上面的参考图。传过来的是冷灰色原片，刚下载的暖色版没有接进来。',
  ],
  [
    '先看实际像素，再决定是否高清',
    '看左边的试色图。它和原片一样大。只改色温，不会增加像素。',
    '交给大屏前，先问清需要多少像素。要用一键高清，先核对报价，拿到文件再检查直线和纹理。',
  ],
  [
    '确认暖光和冷影',
    '点一键填入示例。看输入框，亮处要有金色反光，暗处要留一点冷色。',
    '这次接的是图片节点。你可以再写明，玻璃窗格的位置和两棵树都要保留。',
  ],
  [
    '演练样片有多大',
    '确认面板上是演练，再点生成。右边回放的是课件，窗上多了一道亮光。',
    '我把描述改成雪夜又试了一次，还是同一张夕阳图。两份课件的尺寸相同，这里没有执行高清放大。',
  ],
  [
    '让项目封面更好认',
    '右键点右边的夕阳图，选设为封面。看上方的提示，画布封面已经选好了。',
    '再右键点一次，原来的位置写着已是封面。选封面和下载交稿是两件事。',
  ],
  [
    '恢复旧版前，看清会不会覆盖',
    '误删图片节点，先看历史素材里的回收站。要找整张画布的旧稿，打开版本历史。',
    '展开模拟版本。恢复此版本会覆盖当前画布。先取消。要保留两份，看旁边的恢复到新画布。',
  ],
  [
    '快速给人看一张图',
    '想把样片贴进简报，右键点图片。选复制图片到剪贴板，注意和下面的复制区分开。',
    '这次用模拟剪贴板接收了一张图片。如果浏览器不支持这个选项，可以直接下载。',
  ],
  [
    '把两张对照图打包',
    '客户想看两张图。先选原片，按住命令键，再点样片。看上面的批量下载，数量是二。',
    '点批量下载，打开压缩包，核对两张图。这里装的是当前图片文件，不含画布上的连线。',
  ],
  [
    '交稿前，再看一遍玻璃和墙',
    '点完成，退出演练。回到两张图，检查玻璃窗格有没有弯，墙上的细节是否还在。',
    '轮到你了。如果只要暖一点，不添加落日，你会交哪一张？记得核对文件的像素尺寸。',
  ],
];
const memos = [
  ['美术馆封面', '保留玻璃幕墙和两棵树。', '先看色温，再看窗格里的光。'],
  ['要暖一点？', '试试内置调色。', '要加上落日？', '另做光影稿，核对建筑细节。'],
  ['先判断偏差', '偏冷 → 色温', '发灰 → 对比度', '调完再看亮墙和入口。'],
  ['单击图片 → 顶部调色', '也可以右键点击图片，选择「调色」。'],
  ['本次试色', '色温 +24，仅供这张原片参考。', '按住对比 → 下载 → 取消', '演示会放弃这次修改。'],
  ['加号 → 图片', '输入框上方是参考图。', '本次从冷灰色原片接出。'],
  ['尺寸和观感分开看', '需要多大？', '原图有多大？', '实战高清前先确认费用和交付标准。'],
  ['亮处　金色反光', '暗处　保留冷色', '还要核对窗框和树。'],
  ['确认演练模式', '示例和雪夜两次演练，回放同一张课件。', '未运行一键高清。'],
  ['图片上右键 → 设为封面', '再次打开菜单，看「已是封面」。', '只在本机模拟画布上操作。'],
  ['历史素材 → 回收站', '版本历史 → 展开版本', '留意恢复的去向。演示用模拟版本，不执行恢复。'],
  ['右键 → 复制图片到剪贴板', '演示使用模拟剪贴板，没有粘贴到外部应用。'],
  ['Mac 上按住 ⌘ 加选', '上方 → 批量下载（2）', '核对原片和样片。只要成片时别把原片交出去。'],
  ['点完成，退出演练。', '交付前复核画面、像素和文件内容。'],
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
#lesson-info:empty::after{content:"01   给美术馆交一张封面图"}
.mp-price {visibility:hidden!important}
.ui-tooltip[role=tooltip]{pointer-events:none!important}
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
#study-sheet[data-phase=final]{left:260px;top:113px}
#study-sheet figure{transition:opacity .2s}
#study-sheet[data-take=first] .last,#study-sheet[data-take=last] .first{opacity:.34}
#tutorial-point{opacity:1}
body:has(#study-sheet[data-phase]) #tutorial-point{opacity:0}
#study-sheet .tile{background:#383d43}
body:has(.hgal-compare-divider) #lesson-info{left:45%}
#lesson-info{padding:8px 16px!important;font-size:17px!important}
#lesson-info::before{font-size:13px}
`;

// The overlays use the actual two course images, annotated to explain selection and review.
const pictures = {
  source: '/learn/media/lesson09-raw.jpg',
  sample: '/learn/media/lesson09-graded.jpg',
};
async function visuals() {
  for (const [name, path] of Object.entries(pictures)) {
    assert.ok(/^\/learn\/media\/[a-z0-9.-]+$/.test(path));
    const bytes = await readFile('public' + path);
    assert.ok(bytes.equals(await readFile(root + '/public/tutorial/' + path.split('/').at(-1))), name);
    await page.route(origin.slice(0, -1) + path, (r) => r.fulfill({ path: resolve('public' + path) }));
  }
  await page.evaluate(async (pictures) => {
    const files = {};
    const wrap = document.createElement('section');
    wrap.id = 'study-sheet';
    wrap.load = async (key, url) => {
      const img = new Image();
      img.src = url;
      await img.decode();
      if (img.naturalWidth !== 1280 || img.naturalHeight !== 960) throw Error('请核对图片尺寸');
      files[key] = img;
    };
    for (const [key, path] of Object.entries(pictures)) await wrap.load(key, path);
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
    function render(figure, [key, title, note]) {
      const canvas = figure.querySelector('canvas'),
        ctx = canvas.getContext('2d');
      const meta = document.createElement('span');
      meta.textContent = note;
      figure.querySelector('figcaption').replaceChildren(title, meta);
      ctx.clearRect(0, 0, 1280, 960);
      if (files[key]) return ctx.drawImage(files[key], 0, 0);
      const crops = {
        window: ['source', 470, 332, 400, 300],
        sun: ['sample', 470, 332, 400, 300],
        white: ['source', 804, 210, 356, 267],
        paving: ['source', 350, 682, 356, 267],
        before: ['source', 800, 402, 480, 360],
        after: ['sample', 800, 402, 480, 360],
        entry: ['source', 282, 421, 356, 267],
        warmWall: ['warm', 847, 220, 240, 180],
        warmFrame: ['warm', 570, 304, 240, 180],
      };
      if (crops[key]) {
        const [src, x, y, w, h] = crops[key];
        return ctx.drawImage(files[src], x, y, w, h, 0, 0, 1280, 960);
      }
      throw Error(key);
    }
    wrap.render = ([phase, title, label, before, after]) => {
      if (!phase) {
        delete wrap.dataset.phase;
        return;
      }
      wrap.dataset.phase = phase;
      wrap.dataset.take = '';
      wrap.querySelector('.bar b').textContent = title;
      wrap.querySelector('.bar span').textContent = label;
      render(wrap.querySelector('.first'), before);
      render(wrap.querySelector('.last'), after);
    };
  }, pictures);
}

const source = ['source', '原片', '冷灰色的墙面'];
const sample = ['sample', '演练样片', '先看窗上的金光'];
const warm = ['warm', '试色下载稿', '色温 +24'];
const cards = {
  intro: ['pair', '给美术馆挑一张封面图', '课件对照　/　1280 × 960', source, sample],
  light: [
    'pair',
    '留意玻璃上的落日',
    '同一位置　/　玻璃幕墙',
    ['window', '原片局部', '边缘偏蓝绿'],
    ['sun', '样片局部', '有一片明亮的反光'],
  ],
  lightEnd: [
    'final',
    '核对建筑线条',
    '同一位置　/　玻璃幕墙',
    ['window', '原片局部', '检查窗框'],
    ['sun', '样片局部', '检查墙面'],
  ],
  tint: [
    'pair',
    '只改冷暖，先看浅色的地方',
    '原片　/　两处局部',
    ['white', '清水混凝土', '墙面的灰色'],
    ['paving', '广场地面', '地砖的接缝'],
  ],
  tree: [
    'pair',
    '如果想让落日照进来',
    '同一位置　/　门前两棵树',
    ['before', '原片局部', '右侧的两棵树'],
    ['after', '样片局部', '观察树冠和墙面'],
  ],
  anchors: [
    'pair',
    '调色前，先找出明暗参照',
    '原片　/　同一张图',
    ['entry', '暗处', '入口内侧的墙'],
    ['white', '亮处', '墙面上的孔和分缝'],
  ],
  trial: ['pair', '只改色温，像素尺寸一样', '编辑器实测　/　1280 × 960', warm, ['source', '原片', '未调色']],
  detail: [
    'pair',
    '先看实际需要多大',
    '试色下载稿　/　局部放大',
    ['warmWall', '看墙面孔洞', '能否分辨混凝土纹理？'],
    ['warmFrame', '看窗框', '直线是否连贯？'],
  ],
  same: [
    'pair',
    '换成雪夜，还是同一张夕阳图',
    '两次演练　/　同一文件',
    ['sample', '一键填入示例', '金色夕阳'],
    ['sample', '另一次手动改词', '雪夜'],
  ],
  zip: [
    'pair',
    '打开对照包，核对两张图',
    '本机解包　/　1280 × 960',
    ['source', '原片-·-偏灰街景建筑.jpg', '冷灰色原片'],
    ['sample', '图片1.jpg', '夕阳样片'],
  ],
  final: [
    'final',
    '客户只想暖一点，你会交哪张？',
    '核对尺寸　/　1280 × 960',
    warm,
    ['sample', '演练样片', '天空和窗光也变了'],
  ],
};
const sheet = (key) => q('#study-sheet').evaluate((el, card) => el.render(card), cards[key] || []);
const focus = (take) => q('#study-sheet').evaluate((el, t) => (el.dataset.take = t), take);

const q = (s) => page.locator(s);
const exact = (name, root = page) => root.getByRole('button', { name, exact: true });
const guide = q('.tutorial-panel'),
  next = q('.tutorial-foot button').last();
const counter = q('.tutorial-step-counter');
const step = (n) => counter.filter({ hasText: n + ' / 14' }).waitFor({ timeout: 6700 });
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
    card: document.querySelector('.tutorial-step-body')?.innerText,
  }));
  const note = { tag, txt, buttons, info };
  notes.push(note);
  console.log(tag, txt.slice(-133).replaceAll('\n', ' | '), full ? buttons.slice(-16) : '');
}
const output = (process.argv.includes('--install') ? 'public/learn/recordings/' : dir) + lesson.id;
const { start, close, line, point, finish, wait } = await narrator({
  page,
  talk,
  dir,
  check,
  output,
  posterAt: () => 1.5,
});
const original = q('.react-flow__node')
  .filter({ has: q('img[src*=lesson09-raw]') })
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
        inpaint: !!n.data.inpaint,
        layers: n.data.posterDoc?.layers?.map((m) => m.name),
        origin: n.data.origin,
        selected: n.selected,
        level: n.data.tutorialSlot,
        cover: n.data.cover,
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

// Begin each chapter on the first frame of its own visible title. The capture
// stream trails the DOM clock slightly, especially when a window opens or closes.
async function calibrate(base) {
  const chapters = JSON.parse(await readFile(base + '.json', 'utf8'));
  const subtitles = (await readFile(base + '.zh-CN.vtt', 'utf8')).trim().split('\n\n');
  await writeFile(dir + 'clock.json', JSON.stringify(chapters, null, 2));
  assert.equal(chapters.length, 14);
  assert.equal(subtitles.length, 29);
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
  // Keep the live controls and checks readable when captions are on.
  const vtt =
    subtitles
      .map((cue, i) => {
        if (!i) return cue;
        const n = Math.ceil(i / 2);

        const high = [6, 8, 12].includes(n) || [8, 17, 20, 21, 22].includes(i);
        // In the editor, leave room for the numerical controls.
        const location = i === 10 ? 62 : 0;
        const settings = location
          ? 'line:' + location + '% position:27% size:49%'
          : 'line:' + (high ? '13' : '74') + '% position:' + (n === 14 ? '50% size:90%' : '38% size:71%');
        // Native Chinese captions can clip at the end of a long unbroken
        // line. Keep the spoken cue intact, with a break at a clause boundary.
        const [timing, text] = cue.split('\n');
        const width = location ? 16 : n === 14 ? 28 : 23;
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

const hover = (loc) => point(loc, false);
const stage = async (n) => {
  await advance(n);
  await wait(150);
};
const fill = guide.locator('button').filter({ hasText: '一键填入示例' });
const assertCounts = async () => {
  const s = await playerState();
  remember.push(s);
  assert.equal(s.nodes.length, 2);
  assert.equal(s.nodes[0].source, '/tutorial/lesson09-raw.jpg');
  assert.deepEqual(s.edges, [[s.nodes[0].id, s.nodes[1].id]]);
  assert.ok(s.nodes.every((n) => n.type === 'image' && !n.layers && !n.inpaint));
  return s;
};
const summary = async () => {
  const s = await assertCounts();
  assert.equal(s.nodes[1].prompt, textToEnter);
  assert.equal(s.nodes[1].source, '/tutorial/lesson09-graded.jpg');
};

const show = async (key) => {
  await sheet(key);
  await snap('card-' + key);
};
const menuItem = (text) => page.getByText(text, { exact: true });
async function contextMenu(node, label) {
  await hover(node);
  await node.click({ button: 'right' });
  await sleep(310);
  const item = q('.node-ctx-item').filter({ hasText: label });
  await hover(item);
  return item;
}
const closeMenu = async () => {
  await page.keyboard.press('Escape');
  await sleep(255);
};
// The comparison uses a second image overlay. Sample the rendered wall in
// the check screenshots, not the warm pixels of the canvas underneath it.
const snapshotGrade = async (label) => {
  if (!check) return;
  const patch = await sharp(dir + 'check-' + label + '.png')
    .extract({ left: 584, top: 288, width: 10, height: 10 })
    .removeAlpha()
    .resize({ width: 1 })
    .raw()
    .toBuffer();
  const rgb = [...patch];
  remember.push({ label, rgb });
  return rgb;
};
try {
  await page.goto(origin.slice(0, -1) + lesson.path);
  await guide.waitFor();
  await step(1);
  await visuals();
  await sheet('intro');
  await start({ labelStyle: style });
  await line(0, 1, async () => {
    await snap('intro');
    await wait(2750);
    await focus('first');
    await wait(1970);
    await focus('');
  });
  await line(0, 2, async () => {
    await show('light');
    await wait(1270);
    await focus('last');
    await wait(1630);
    await focus('');
    await wait(2390);
    await stage(2);
  });
  await line(1, 1, async () => {
    await show('tint');
    await wait(2190);
    await focus('first');
    await wait(1150);
    await focus('last');
    await wait(1130);
    await focus('');
  });
  await line(1, 2, async () => {
    await show('tree');
    await wait(1610);
    await focus('last');
    await wait(1420);
    await focus('');
    await wait(2310);
    await stage(3);
  });
  await line(2, 1, async () => {
    await sheet('intro');
    await focus('first');
    await wait(3290);
    await focus('');
    await wait(1290);
  });
  await line(2, 2, async () => {
    await show('anchors');
    await wait(2250);
    await focus('first');
    await wait(1100);
    await focus('');
    await wait(1380);
    await stage(4);
    await sheet();
  });
  await line(3, 1, async () => {
    await hover(original);
    await wait(720);
    await point(original);
    await sleep(480);
    assert.equal((await playerState()).nodes.length, 1);
    await snap('toolbar');
    await wait(380);
    await hover(exact('调色'));
    await wait(610);
  });
  await line(3, 2, async () => {
    await wait(940);
    await contextMenu(original, '调色');
    await snap('menu-grade');
    await wait(1430);
    await closeMenu();
    await stage(5);
  });
  const compare = q('[data-tutorial="editor-compare-btn"]');
  await line(4, 1, async () => {
    await point(exact('调色'));
    const field = page.getByLabel('色温数值');
    await field.waitFor();
    await sleep(570);
    await hover(menuItem('全部调色'));
    assert.equal(await field.inputValue(), '0');
    await snap('editor');
    const raw = await snapshotGrade('editor');
    await point(field);
    await field.fill('24');
    await page.keyboard.press('Enter');
    await sleep(430);
    assert.equal(await field.inputValue(), '24');
    await hover(compare);
    await snap('graded');
    const warm = await snapshotGrade('graded');
    await wait(710);
    await page.mouse.down();
    await sleep(420);
    await snap('held');
    const held = await snapshotGrade('held');
    await wait(1650);
    await page.mouse.up();
    await sleep(440);
    await snap('released');
    const after = await snapshotGrade('released');
    if (check) {
      assert.ok(warm[0] - raw[0] > 4 && raw[2] - warm[2] > 4);
      assert.ok(raw.every((v, i) => Math.abs(v - held[i]) <= 2));
      assert.ok(warm.every((v, i) => Math.abs(v - after[i]) <= 2));
    }
  });
  await line(4, 2, async () => {
    const [exported] = await Promise.all([
      page.waitForEvent('download'),
      point(q('button[title="把当前画面存成 PNG"]')),
    ]);
    await exported.saveAs(dir + 'warm.png');
    const bytes = await readFile(dir + 'warm.png');
    assert.deepEqual([bytes.readUInt32BE(16), bytes.readUInt32BE(20)], [1280, 960]);
    await q('#study-sheet').evaluate(
      (el, url) => el.load('warm', url),
      'data:image/png;base64,' + bytes.toString('base64'),
    );
    await wait(1380);
    await point(exact('取消'));
    await sleep(390);
    await snap('cancel');
    await hover(exact('放弃修改'));
    await wait(820);
    await point(exact('放弃修改'));
    await compare.waitFor({ state: 'hidden' });
    await sleep(440);
    await snap('discarded');
    snapshot = await playerState();
    assert.equal(snapshot.nodes.length, 1);
    assert.equal(snapshot.nodes[0].source, '/tutorial/lesson09-raw.jpg');
    await stage(6);
  });
  await line(5, 1, async () => {
    await hover(original);
    await wait(670);
    await point(plus(original));
    await wait(410);
    await hover(newImage());
    await snap('nodes');
    await wait(480);
    await point(newImage());
    await step(7);
    await sleep(730);
    await snap('hook');
    await assertCounts();
  });
  await line(5, 2, async () => {
    const thumb = q('.node-prompt-box').locator('img[src*="lesson09-raw"]').first();
    await hover(thumb);
    await wait(970);
    await snap('thumb');
    await wait(860);
    await hover(input);
  });

  await line(6, 1, async () => {
    await show('trial');
    await wait(1950);
    await focus('first');
    await wait(1320);
    await focus('');
  });
  await line(6, 2, async () => {
    await show('detail');
    await wait(2350);
    await focus('first');
    await wait(960);
    await focus('last');
    await wait(1060);
    await focus('');
    await wait(2210);
    await sheet();
    await stage(8);
  });
  await line(7, 1, async () => {
    await hover(fill);
    await wait(680);
    if (alternate) {
      await point(input);
      await page.keyboard.insertText(textToEnter);
    } else await point(fill);
    await step(9);
    await sleep(565);
    await hover(input);
    await snap('filled');
    assert.equal((await assertCounts()).nodes[1].prompt, textToEnter);
  });
  await line(7, 2, async () => {
    await wait(650);
    await hover(original);
    await wait(1380);
    await hover(input);
  });
  await line(8, 1, async () => {
    await hover(guide.getByText('演练 · 0金币', { exact: true }));
    await wait(1060);
    await hover(run);
    await wait(430);
    await snap('beforeRun');
    await point(run);
    await step(10);
    await sleep(860);
    await summary();
    await snap('shown');
    await hover(downstream);
    const sizes = await nodes
      .locator('img')
      .evaluateAll((ims) => ims.map((i) => [i.naturalWidth, i.naturalHeight]));
    remember.push({ sizes });
    assert.deepEqual(sizes, [
      [1280, 960],
      [1280, 960],
    ]);
  });

  await line(8, 2, async () => {
    await show('same');
    await wait(1450);
    await focus('first');
    await wait(1300);
    await focus('last');
    await wait(1530);
    await focus('');
    await wait(990);
    await sheet();
  });
  await line(9, 1, async () => {
    const cover = await contextMenu(downstream, '设为封面');
    await snap('cover-action');
    await wait(1170);
    await point(cover);
    await sleep(470);
    await snap('cover');
    const state = await assertCounts();
    assert.ok(state.nodes[1].cover && !state.nodes[0].cover);
    await wait(1500);
  });
  await line(9, 2, async () => {
    await contextMenu(downstream, '已是封面');
    await snap('covered');
    await wait(1770);
    await hover(q('.node-ctx-item').filter({ hasText: '下载' }));
    await wait(1220);
    await closeMenu();
    await stage(11);
  });
  await line(10, 1, async () => {
    await wait(540);
    await point(exact('历史素材'));
    await sleep(455);
    await snap('history');
    await point(exact('回收站'));
    await sleep(465);
    await snap('trash');
    await wait(1450);
    await point(exact('版本历史'));
    await sleep(415);
    await snap('version');
    await hover(q('.rev-main'));
  });
  await line(10, 2, async () => {
    await point(q('.rev-main'));
    await sleep(400);
    await snap('choices');
    await hover(q('.rev-restore-btn'));
    await wait(150);
    await point(q('.rev-restore-btn'));
    await page.getByText(/当前画布内容会被这一版覆盖/).waitFor();
    await sleep(365);
    await snap('warning');
    await hover(exact('取消'));
    await wait(1120);
    await point(exact('取消'));
    await sleep(360);
    await hover(q('.rev-copy-btn'));
    await wait(1850);
    await point(q('.rev-panel .hist-close'));
    await sleep(330);
    await stage(12);
  });
  await line(11, 1, async () => {
    await wait(590);
    const copy = await contextMenu(downstream, '复制图片到剪贴板');
    await snap('clipboard');
    await wait(1790);
    await hover(q('.node-ctx-item').filter({ hasText: '复制' }).last());
    await wait(1230);
    assert.ok(await page.evaluate(() => navigator.clipboard.localOnly));
    await point(copy);
    await page.waitForFunction(() => !!window.localProof);
    const clipboard = await page.evaluate(() => window.localProof);
    remember.push({ clipboard });
    assert.deepEqual(clipboard, [1, 'image/png', 1280, 960]);
    await sleep(380);
    await snap('copied');
  });
  await line(11, 2, async () => {
    await wait(1380);
    await hover(downstream);
    await wait(1190);
    await hover(exact('下载'));
    await wait(1660);
    await stage(13);
  });
  const zipButton = q('.selection-toolbar-btn').filter({ hasText: '批量下载（2）' });
  await line(12, 1, async () => {
    await wait(1120);
    await point(original);
    await sleep(480);
    await wait(890);
    await hover(downstream);
    await downstream.click({ modifiers: ['Meta'] });
    await sleep(520);
    await snap('both');
    await hover(zipButton);
    const selected = await assertCounts();
    assert.ok(selected.nodes.every((n) => n.selected));
  });
  await line(12, 2, async () => {
    const [download] = await Promise.all([page.waitForEvent('download'), point(zipButton)]);
    await download.saveAs(dir + 'study.zip');
    await sleep(410);
    await snap('zip');
    const zip = await JSZip.loadAsync(await readFile(dir + 'study.zip'), { checkCRC32: true });
    const names = Object.keys(zip.files);
    remember.push({ archive: names });
    assert.equal(names.length, 2);
    for (const [name, key] of [
      ['原片-·-偏灰街景建筑.jpg', 'source'],
      ['图片1.jpg', 'sample'],
    ]) {
      const bytes = await zip.file(name).async('nodebuffer');
      assert.ok(bytes.equals(await readFile('public' + pictures[key])), name);
    }
    await wait(1210);
    await show('zip');
    await wait(3250);
    await sheet();
    await stage(14);
  });
  await line(13, 1, async () => {
    await hover(next);
    await wait(520);
    await point(next);
    await guide.waitFor({ state: 'hidden' });
    await sleep(575);
    await page.mouse.move(962, 643, { steps: 12 });
    await snap('end');
    await summary();
    await wait(530);
    await show('lightEnd');
  });
  await line(13, 2, async () => {
    await show('final');
    await wait(2990);
    await focus('first');
    await wait(1690);
    await focus('');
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
