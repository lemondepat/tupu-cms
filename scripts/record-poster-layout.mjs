// Run the actual Tupu practice overlay in a separate Vite server, with an in-memory
// mock for every API and no external network or active socket. --check tests the
// flow, --stage records a review copy in .local/poster-walk, --install replaces the film after review.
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
const alternate = process.argv.includes('--alternate');
if (alternate && !check) throw Error('--alternate 只能用于 --check');

const dir = alternate ? '.local/poster-walk/alternate/' : '.local/poster-walk/';
await mkdir(dir, { recursive: true });
const catalog = JSON.parse(await readFile('public/learn/catalog.json'));
const lesson = catalog.find((l) => l.id === 'design-poster-layout');
if (lesson?.steps.length !== 16 || lesson.steps.some((s) => !s.audio || !existsSync('public' + s.audio))) {
  throw Error('香水排版课程需要完整的 16 步本地素材。');
}
// A separate Vite instance and a clean profile ensure only the practice fixture can run.
const root = resolve('../tupu');
const server = await createServer({
  root,
  cacheDir: resolve(dir, 'cache'),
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
// must resolve locally to the bundled perfume poster.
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

assert.equal(new URL(origin).hostname, '127.0.0.1');
await page.route(origin + 'api/poster-templates', (r) =>
  r.request().method() === 'GET' ? r.fulfill({ json: { templates: [] } }) : r.abort(),
);

const textToEnter = alternate ? '标题换成「远山」，画面改成蓝色。' : lesson.steps[8].prompt;
const talk = [
  [
    '木盖去哪了？',
    '一张香水底图，一张带字样稿。客户想知道，标题排上去了，木盖去哪了？',
    '我们来审这张稿。先找出被挡住的地方，再回到底图上，动手排一句标题。',
  ],
  [
    '先认商品，再读标题',
    '第一眼，瓶身和木盖应该都能认出来。看这张样稿，香水像是没有了盖子。',
    '第二眼读名字。把海报缩小，中文标题还在，底部的容量已经很难读了。',
  ],
  [
    '把四组字分开核对',
    '放大看上面三行。先读中文品名，再逐个字母对英文，最后读香调说明。',
    '第四项在水面上。把容量和浓度一起对，特别留意数字和单位。',
  ],
  [
    '先决定这张图用来做什么',
    '想看构图，就从底图接出一张图片。这次演练给你看一张固定样片。',
    '如果客户还会改字，记得保留干净的底图。我们后面要用它重排标题。',
  ],
  [
    '量一量木盖上方的空间',
    '画布里出现了柑橘香水底图。点一下，看清瓶身、木盖和水面倒影。',
    '木盖上方只空出了大约十分之一的画面高度。标题可以往左边放。',
  ],
  [
    '在图片编辑里找模板',
    '选中底图，点上方的图片编辑。进入排版，找左边的模板。',
    '这里能看系统模板，也有智能排版和我的模板。先不套用，点取消回到画布。',
  ],
  [
    '接出一张图片',
    '从底图右侧的加号，选择图片。右边出现新节点，两张图之间有一条连线。',
    '看输入框上方的缩略图，确认接进来的还是那张木盖完整的底图。',
  ],
  [
    '把要求写具体',
    '先列好名字、英文、香调和容量。没有确认过的活动信息，不要自己加。',
    '再写字放哪儿，哪些地方不能动。示例要求保留香水瓶和水影。',
  ],
  [
    '填入样稿要求',
    '点一键填入示例。中文名字是晨光柑橘，核对英文里的两个单词。',
    '这份要求想把字排在上方。等会儿留意木盖，看看有没有足够的空间。',
  ],
  [
    '先看演练标志',
    '确认面板还在演练，再点生成。右边回放的是课程预存的样片。',
    '看标题下面这条横线。浅色区域占了整张图高度的三成，几乎把木盖全挡住了。',
  ],
  [
    '能直接把样稿存成文字模板吗？',
    '打开右边样稿的图片编辑，点图层。这里能看到底图，却找不到独立的标题。',
    '存为模板还是灰色的。得先加上文字等元素，才有能复用的版式。先取消。',
  ],
  [
    '从节点历史看上游',
    '双击右边的样稿，打开节点历史。这里仅有一张图，点上游对比。',
    '按住中间的手柄来回拖。左边是原图，右边的字盖住了木盖，水纹的位置还很接近。',
  ],
  [
    '回到底图，加一个新标题',
    '回到左边的底图，点图片编辑，选文字，再点标题。',
    '直接输入晨光柑橘，按退出键。图层里多了一行文字，现在就能单独移动它了。',
  ],
  [
    '把标题让到瓶身左边',
    '标题压着瓶身。把字号调到六十四，再把字拖到瓶子左边的暗处。',
    '留出左边距，检查木盖和瓶身。这只是标题试排，交稿前还要补齐其他三组字。',
  ],
  [
    '先下载预览，再保留草稿',
    '点下载，选整图预览。要交给后期继续改字，还可以另下分层文件。',
    '这次只在本机留草稿。点取消，再选保留草稿。换设备之前，记得另存可编辑稿。',
  ],
  [
    '把剩下三组字排好',
    '点完成，跟练就结束了。回到普通画布，生成前记得看费用。',
    '轮到你了。保住木盖，排齐四组字，再把图缩小看，容量还能读清吗？',
  ],
];

const memos = [
  ['新品页的横版海报', '品名　晨光柑橘', '要求　木盖和瓶身完整，容量在小图上能读清。'],
  ['先看商品。', '再读标题和香调。', '缩到小图，试读落款。'],
  ['品名　晨光柑橘', '英文　CITRUS DAWN', '香调　冷压佛手柑与白雪松的自然呼吸', '落款　50ml EDP'],
  ['想看构图', '从底图接出图片，先看演练样稿。', '还要改字', '保留底图，另加独立文字层。'],
  ['海报底图 · 柑橘香水大片', '1280 × 960　/　横版 4∶3', '留意木盖的最高点，试找瓶身左侧的留白。'],
  ['单击底图 → 图片编辑', '选排版，点左侧模板。', '本次先看入口，取消后回到画布。'],
  ['底图右侧 ＋ → 图片', '核对连线方向和缩略图。'],
  ['晨光柑橘　/　CITRUS DAWN', '冷压佛手柑与白雪松的自然呼吸', '50ml EDP', '活动与促销须另行确认。'],
  ['核对四组文字。', '检查对排版位置的要求。', '保留瓶身和水纹。'],
  ['先看「演练」标志。', '这里回放固定样稿。修改指令后也会看到同一张图。', '检查标题下方的木盖。'],
  ['右图 → 图片编辑 → 图层', '文字已经印在图里。要存成能换字的模板，需要可编辑的元素。'],
  ['双击右侧样稿 → 上游对比', '左边是底图，右边是样稿。', '拖动分界线看木盖、瓶身和水纹。'],
  ['回到左边底图。', '图片编辑 → 文字 → 标题', '输入「晨光柑橘」，按 Esc 结束文字输入。'],
  ['字号　64', '位置　瓶身左侧偏暗处', '别压住商品。边缘给标题留一点距离。'],
  ['下载 PNG　预览', '下载 PSD　分层交付', '本次取消后选「保留草稿」。本机草稿请在同一浏览器打开。'],
  ['你来完成', '中英文品名、香调、容量和浓度。', '检查木盖、容量可读性和文字图层。'],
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
#lesson-info:empty::after{content:"01   木盖去哪了？"}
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
#study-sheet[data-phase=space] .first .tag,#study-sheet[data-phase=space] .last .tag{
 display:block;height:10%;border-bottom:2px dashed #71381e;background:#db804e23
}
#study-sheet[data-phase=space] .last .tag{height:30%}
#study-sheet[data-phase=left] .first .tag{display:block;inset:40% 65% 45% 6%;border:2px dashed #fff4d5;border-radius:6px}
#study-sheet[data-phase=left] .last .tag{display:block;inset:0 0 70% 0;border:2px solid #a35738}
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

// The graphics compare the two files used by this lesson. The last view uses the
// PNG actually exported from the editor during this same recording.
const pictures = {
  source: '/learn/media/lesson02-style-v2.jpg',
  sample: '/learn/media/lesson11-poster.jpg',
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
      if (key === 'phone') {
        ctx.fillStyle = '#0f1216';
        ctx.beginPath();
        ctx.roundRect(355, 30, 570, 900, 76);
        ctx.fill();
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(374, 51, 532, 858, 59);
        ctx.clip();
        ctx.fillStyle = '#f6f4ef';
        ctx.fillRect(374, 51, 532, 858);
        ctx.drawImage(files.sample, 374, 207, 532, 399);
        ctx.fillStyle = '#232222';
        ctx.fillRect(588, 92, 104, 9);
        ctx.fillRect(548, 848, 184, 10);
        ctx.font = '500 29px "PingFang SC"';
        ctx.fillText('香氛系列', 409, 165);
        ctx.font = '600 36px "PingFang SC"';
        ctx.fillText('晨光柑橘', 409, 686);
        ctx.fillStyle = '#786e5f';
        ctx.font = '31px Arial';
        ctx.fillText('CITRUS DAWN', 409, 733);
        ctx.restore();
        return;
      }
      if (key === 'copies') {
        ctx.fillStyle = '#eee6d8';
        ctx.fillRect(0, 0, 1280, 960);
        const rows = [
          ['中文品名', '晨光柑橘'],
          ['英文副标', 'CITRUS DAWN'],
          ['香调说明', '冷压佛手柑与白雪松的自然呼吸'],
          ['容量及浓度', '50ml EDP'],
        ];
        for (const [i, [type, name]] of rows.entries()) {
          ctx.fillStyle = '#825e43';
          ctx.font = '500 39px "PingFang SC"';
          ctx.fillText('0' + (i + 1) + '   /   ' + type, 95, 132 + 211 * i);
          ctx.fillStyle = '#35291f';
          ctx.font = '600 65px "PingFang SC"';
          ctx.fillText(name, 95, 223 + 211 * i);
          if (i < 3) {
            ctx.fillStyle = '#cfc1ae';
            ctx.fillRect(95, 270 + i * 211, 1090, 2);
          }
        }
        return;
      }
      if (key === 'lines') {
        ctx.fillStyle = '#f2eadf';
        ctx.fillRect(0, 0, 1280, 960);
        ctx.drawImage(files.sample, 382, 49, 516, 216, 0, 0, 1280, 536);
        ctx.fillStyle = '#1c2025';
        ctx.fillRect(0, 537, 1280, 18);
        ctx.drawImage(files.sample, 473, 851, 334, 105, 0, 555, 1280, 405);
        return;
      }
      if (key === 'cap') return ctx.drawImage(files.source, 384, 53, 512, 384, 0, 0, 1280, 960);
      if (key === 'hidden') return ctx.drawImage(files.sample, 384, 53, 512, 384, 0, 0, 1280, 960);
      if (key === 'mark') return ctx.drawImage(files.sample, 436, 654, 408, 306, 0, 0, 1280, 960);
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
const source = ['source', '香水底图', '木盖、瓶身与水影'];
const sample = ['sample', '演练样稿', '上方的浅色横带'];
const cards = {
  intro: ['pair', '新品海报，先审一张样稿', '课件对照　/　1280 × 960', source, sample],
  cap: [
    'pair',
    '看看木盖还剩多少',
    '同一位置　/　局部放大',
    ['cap', '底图', '木盖完整'],
    ['hidden', '样稿', '只露出底边'],
  ],
  phone: [
    'pair',
    '缩小后，还能读清容量吗？',
    '阅读尺寸示意',
    ['sample', '课程样稿', '横向 4∶3'],
    ['phone', '手机预览', '留意水纹处的小字'],
  ],
  read: [
    'pair',
    '按确认稿核对文案',
    '局部放大　/　文字对照',
    ['copies', '四项内容', '以本课示例为准'],
    ['lines', '样稿截取', '顶部与底部'],
  ],
  up: ['pair', '字落在明亮的水纹上', '样稿　/　局部放大', sample, ['mark', '落款', '50ml EDP']],
  space: [
    'space',
    '横带会压住木盖吗？',
    '顶部区域占画高的比例',
    ['source', '木盖上方', '约 10%'],
    ['sample', '浅色横带', '约 30%'],
  ],
  route: [
    'pair',
    '保留底图，方便重排',
    '两张独立图片',
    ['source', '原始照片', '后续改字用这张'],
    ['sample', '演练样稿', '先判断构图'],
  ],
  copy: [
    'pair',
    '客户确认了哪些内容？',
    '课程示例　/　文案清单',
    ['copies', '四组字', '另加活动要先确认'],
    source,
  ],
  location: [
    'left',
    '如果把标题移到左边呢？',
    '布局示意　/　位置草案',
    ['source', '瓶身左边', '试排标题'],
    ['sample', '样稿上方', '木盖被挡住'],
  ],
  final: [
    'final',
    '接下来，把四组字排完整',
    '练习任务　/　保持产品完整',
    ['copies', '确认文案', '核对单位'],
    ['trial', '本次试排', '已完成标题，余下三组交给你'],
  ],
};
const sheet = (key) => q('#study-sheet').evaluate((el, card) => el.render(card), cards[key] || []);
const focus = (take) => q('#study-sheet').evaluate((el, t) => (el.dataset.take = t), take);

const q = (s) => page.locator(s);
const exact = (name, root = page) => root.getByRole('button', { name, exact: true });
const guide = q('.tutorial-panel'),
  next = q('.tutorial-foot button').last();
const counter = q('.tutorial-step-counter');
const step = (n) => counter.filter({ hasText: n + ' / 16' }).waitFor({ timeout: 6700 });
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
  .filter({ has: q('img[src*=lesson02-style-v2]') })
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
  await sleep(n === 5 || n === 7 ? 720 : 240);
  await snap('step' + n);
};

// Begin each chapter on the first frame of its own visible title. The capture
// stream trails the DOM clock slightly, especially when a window opens or closes.
async function calibrate(base) {
  const chapters = JSON.parse(await readFile(base + '.json', 'utf8'));
  const subtitles = (await readFile(base + '.zh-CN.vtt', 'utf8')).trim().split('\n\n');
  await writeFile(dir + 'clock.json', JSON.stringify(chapters, null, 2));
  assert.equal(chapters.length, 16);
  assert.equal(subtitles.length, 33);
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
  // The new image prompt and the download menu occupy the lower third.
  const vtt =
    subtitles
      .map((cue, i) => {
        if (!i) return cue;
        const n = Math.ceil(i / 2);

        const high = [7, 9].includes(n) || i === 19 || i === 29 || i === 31;
        const settings =
          i === 32
            ? 'line:78% position:50% size:92%'
            : 'line:' +
              (high ? '12' : n === 12 ? '65' : [6, 11, 13, 14, 15].includes(n) ? '71' : '76') +
              '% position:38% size:73%';
        // Native Chinese captions can clip at the end of a long unbroken
        // line. Keep the spoken cue intact, with a break at a clause boundary.
        const [timing, text] = cue.split('\n');
        const wide = i === 32;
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
const assertCounts = async () => {
  const s = await playerState();
  remember.push(s);
  assert.equal(s.nodes.length, 2);
  assert.equal(s.nodes[0].source, '/tutorial/lesson02-style-v2.jpg');
  assert.deepEqual(s.edges, [[s.nodes[0].id, s.nodes[1].id]]);
  assert.ok(s.nodes.every((n) => n.type === 'image' && !n.layers));
  return s;
};
const summary = async () => {
  const s = await assertCounts();
  assert.equal(s.nodes[1].prompt, textToEnter);
  assert.equal(s.nodes[1].source, '/tutorial/lesson11-poster.jpg');
};

async function dragHandle() {
  const mark = q('.hgal-compare-handle'),
    stage = q('.hgal-compare');
  await mark.waitFor();
  const { x, y, width } = await stage.boundingBox();
  await hover(mark);
  const box = await mark.boundingBox();
  await page.mouse.down();
  const pan = async (k) => {
    await page.mouse.move(x + width * k, box.y + box.height / 2, { steps: check ? 5 : 38 });
    await wait(320);
    const pos = await q('.hgal-compare-divider').evaluate((el) => el.style.left);
    remember.push({ k, pos });
    assert.ok(Math.abs(parseFloat(pos) / 100 - k) < 0.01);
  };
  await pan(0.78);
  await snap('leftView');
  await wait(580);
  await pan(0.22);
  await snap('rightView');
  await wait(780);
  await pan(0.5);
  await page.mouse.up();
}
async function moveTitle() {
  const stage = editor.locator('canvas.upper-canvas');
  const { x, y, width, height } = await stage.boundingBox();
  const at = (u, v) => page.mouse.move(x + width * u, y + height * v, { steps: check ? 4 : 24 });
  await at(0.5, 0.5);
  await wait(260);
  await page.mouse.down();
  await at(0.242, 0.515);
  await wait(350);
  await page.mouse.up();
  await sleep(445);
  await snap('left', true);
}
async function saveProof() {
  await point(exact('下载', editor));
  await sleep(180);
  await snap('downloadMenu', true);
  const [saved] = await Promise.all([
    page.waitForEvent('download'),
    point(page.getByRole('menuitem', { name: '下载 PNG', exact: true })),
  ]);
  await saved.saveAs(dir + 'trial.png');
  const png = await readFile(dir + 'trial.png');
  await q('#study-sheet').evaluate(
    (wrap, src) => wrap.load('trial', src),
    'data:image/png;base64,' + png.toString('base64'),
  );
  await sleep(420);
  await snap('downloaded', true);
}
const editor = page.getByRole('dialog', { name: '图片编辑', exact: true });
const templates = q('[data-tutorial="editor-tool-template"]');
const edit = exact('图片编辑');
const panelText = (word) => editor.getByText(word, { exact: true }).first();
const dismiss = async () => {
  await point(exact('取消', editor));
  await editor.waitFor({ state: 'hidden' });
  await sleep(420);
};
const openEditor = async () => {
  await point(edit);
  await editor.waitFor();
  await sleep(560);
};
const show = async (key) => {
  await sheet(key);
  await snap('board-' + key);
};
try {
  await page.goto(origin.slice(0, -1) + lesson.path);
  await guide.waitFor();
  await step(1);
  await visuals();
  await sheet('intro');
  await start({ labelStyle: style });
  await line(0, 1, async () => {
    await snap('begin');
    await wait(1620);
    await focus('first');
    await wait(1590);
    await focus('');
  });
  await line(0, 2, async () => {
    await show('location');
    await wait(2790);
    await focus('first');
    await wait(2230);
    await stage(2);
  });
  await line(1, 1, async () => {
    await show('cap');
    await wait(1150);
    await focus('first');
    await wait(1620);
    await focus('');
  });
  await line(1, 2, async () => {
    await show('phone');
    await wait(2780);
    await focus('last');
    await wait(2300);
    await stage(3);
  });
  await line(2, 1, async () => {
    await show('read');
    await wait(2040);
    await focus('last');
    await wait(1270);
    await focus('');
  });
  await line(2, 2, async () => {
    await show('up');
    await wait(2180);
    await focus('last');
    await wait(2220);
    await stage(4);
  });
  await line(3, 1, async () => {
    await show('route');
    await wait(2820);
    await focus('last');
  });
  await line(3, 2, async () => {
    await focus('first');
    await wait(2700);
    await focus('');
    await wait(1490);
    await stage(5);
    await sheet();
  });
  await line(4, 1, async () => {
    await hover(original);
    await wait(1430);
    await point(original);
    await sleep(540);
    assert.equal((await playerState()).nodes.length, 1);
    await snap('toolbar');
    await hover(edit);
  });
  await line(4, 2, async () => {
    await show('space');
    await wait(2180);
    await focus('first');
    await wait(1650);
    await show('location');
    await wait(840);
    await sheet();
    await stage(6);
  });
  await line(5, 1, async () => {
    await wait(1030);
    await openEditor();
    await snap('editor');
    await hover(panelText('排版'));
    await wait(540);
    await point(templates);
    await sleep(700);
    const all = await q('.editor-templates .poster-template').allTextContents();
    remember.push({ templates: all });
    assert.ok(all.length);
    await snap('templates');
  });
  await line(5, 2, async () => {
    await hover(panelText('系统模板'));
    await wait(650);
    await hover(panelText('AI 排版'));
    await wait(530);
    await point(panelText('我的模板'));
    await sleep(430);
    await snap('mine');
    await wait(840);
    await dismiss();
    await stage(7);
  });
  await line(6, 1, async () => {
    await hover(original);
    await wait(670);
    await point(plus(original));
    await wait(410);
    await hover(newImage());
    await snap('nodes');
    await wait(480);
    await point(newImage());
    await step(8);
    await sleep(730);
    await snap('hook');
    await assertCounts();
  });
  await line(6, 2, async () => {
    const thumb = q('.node-prompt-box').locator('img[src*="lesson02-style-v2"]').first();
    await hover(thumb);
    await wait(970);
    await snap('thumb');
    await wait(860);
    await hover(input);
  });
  await line(7, 1, async () => {
    await show('copy');
    await wait(2320);
    await focus('first');
  });
  await line(7, 2, async () => {
    await show('location');
    await wait(2350);
    await focus('first');
    await wait(1980);
    await sheet();
    await stage(9);
  });
  await line(8, 1, async () => {
    await hover(fill);
    await wait(680);
    if (alternate) {
      await point(input);
      await page.keyboard.insertText(textToEnter);
    } else await point(fill);
    await step(10);
    await sleep(565);
    await hover(input);
    await snap('filled');
    assert.equal((await assertCounts()).nodes[1].prompt, textToEnter);
  });
  await line(8, 2, async () => {
    await wait(650);
    await hover(original);
    await wait(1380);
    await hover(input);
  });
  await line(9, 1, async () => {
    await hover(guide.getByText('演练 · 0金币', { exact: true }));
    await wait(1060);
    await hover(run);
    await wait(430);
    await snap('beforeRun');
    await point(run);
    await step(11);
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
  await line(9, 2, async () => {
    await show('space');
    await wait(3180);
    await show('cap');
    await wait(2200);
    await sheet();
  });
  await line(10, 1, async () => {
    await hover(downstream);
    await wait(640);
    await openEditor();
    await point(panelText('图层'));
    await sleep(450);
    await snap('layers');
    const txt = await editor.innerText();
    assert.match(txt, /底图/);
    assert.doesNotMatch(txt, /晨光柑橘/);
    remember.push({ flat: txt });
  });
  await line(10, 2, async () => {
    const disabled = exact('存为模板', editor);
    assert.equal(await disabled.isDisabled(), true);
    await hover(disabled);
    await wait(2220);
    await hover(panelText('文字'));
    await wait(1250);
    await dismiss();
    await stage(12);
  });
  await line(11, 1, async () => {
    await hover(downstream);
    await downstream.dblclick();
    await sleep(940);
    await snap('history');
    await hover(page.getByText(/节点历史.*共 1 张/).first());
    await wait(1240);
    await point(page.getByText('上游对比', { exact: true }));
    await sleep(475);
    await snap('compare');
  });
  await line(11, 2, async () => {
    await dragHandle();
    await wait(480);
    await page.keyboard.press('Escape');
    await sleep(430);
    await snap('historyClosed');
    await stage(13);
  });
  await line(12, 1, async () => {
    await point(original);
    await sleep(480);
    await openEditor();
    await wait(470);
    await point(panelText('文字'));
    await sleep(460);
    await snap('text');
    await wait(680);
    await point(exact('标题', editor));
    await sleep(610);
    await snap('added');
  });
  await line(12, 2, async () => {
    await page.keyboard.press('Meta+a');
    await wait(710);
    await page.keyboard.insertText('晨光柑橘');
    await sleep(580);
    await snap('input');
    await page.keyboard.press('Escape');
    await sleep(460);
    await snap('typeEnd');
    await hover(panelText('晨光柑橘'));
    await wait(1770);
    await stage(14);
  });
  await line(13, 1, async () => {
    const size = editor.getByRole('spinbutton', { name: '字号' });
    await wait(920);
    await point(size);
    await wait(530);
    await size.fill('64');
    await page.keyboard.press('Enter');
    await sleep(430);
    await snap('size');
    await moveTitle();
  });
  await line(13, 2, async () => {
    await wait(760);
    await hover(panelText('晨光柑橘'));
    await wait(2510);
    const txt = await editor.innerText();
    remember.push({ title: txt });
    assert.match(txt, /晨光柑橘/);
    await stage(15);
  });
  await line(14, 1, async () => {
    await wait(420);
    await saveProof();
    await wait(1770);
    await hover(exact('下载', editor));
  });
  await line(14, 2, async () => {
    await wait(1590);
    await point(exact('取消', editor));
    await sleep(320);
    await snap('discard');
    await hover(exact('保留草稿'));
    await wait(910);
    await point(exact('保留草稿'));
    await editor.waitFor({ state: 'hidden' });
    await sleep(620);
    await summary();
    await stage(16);
  });
  await line(15, 1, async () => {
    await hover(next);
    await wait(450);
    await point(next);
    await guide.waitFor({ state: 'hidden' });
    await sleep(540);
    await page.mouse.move(974, 652, { steps: 11 });
    await snap('end');
    await summary();
  });
  await line(15, 2, async () => {
    await show('final');
    await wait(3130);
    await focus('first');
    await wait(1260);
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
