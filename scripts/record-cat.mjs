// Run the actual Tupu practice overlay in a separate Vite server, with an in-memory
// mock for every API and no external network or active socket. --check tests the
// flow, --stage records a review copy in .local/cat-walk, --install replaces the film after review.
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
const alternate = process.argv.includes('--alternate');
if (alternate && !check) throw Error('--alternate 只能用于 --check');

const dir = alternate ? '.local/cat-walk/alternate/' : '.local/cat-walk/';
await mkdir(dir, { recursive: true });
const catalog = JSON.parse(await readFile('public/learn/catalog.json'));
const lesson = catalog.find((l) => l.id === 'basics-image-i2i');
if (lesson?.steps.length !== 18 || lesson.steps.some((s) => !s.audio || !existsSync('public' + s.audio))) {
  throw Error('窗台橘猫课程需要完整的 18 步本地素材。');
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
// must resolve locally to the three bundled images of a cat.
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

const words = [5, 9, 14].map((i) => lesson.steps[i].prompt);
if (alternate)
  words.splice(0, 3, '一只白狗站在海边', '穿红雨衣的白狗在海边散步，阴天，低角度。', '换成大雪覆盖的冬夜。');
const talk = [
  [
    '给猫咖做两张店内横图',
    '猫咖需要两张店内宣传图。午后一张，傍晚一张，猫要睡在同一个地方。',
    '先看木窗和蜷起来的前爪。怎么留住这些细节，只让阳光变暖？',
  ],
  [
    '谁画图，谁管理版本',
    '模型根据输入画图。只说窗台上的橘猫，白色窗台和木窗台都说得通。',
    '画布可以留下两版，让你选。今天在本机演练，画面都来自固定样片。',
  ],
  [
    '同一句话能留住同一只猫吗',
    '扩散模型可以从随机噪声开始，跟着描述逐步还原画面。起点变了，结果也可能变。',
    '要是已经挑好了这只熟睡的猫，记得保留这张图。待会儿会把它接给下一步。',
  ],
  [
    '找到图片节点',
    '画布能放文字、图片、视频等内容。先想好这一步要拿到什么。',
    '我们要一张横图。双击画布空白处，在菜单里找图片。',
  ],
  [
    '新建第一个图片节点',
    '点图片，右侧的跟练会自动前进。画布上多出的方框，就是图片节点。',
    '上面是画面的位置，下方是输入框。如果看不见输入框，先单击节点。',
  ],
  [
    '先写一句话',
    '这次先试一句短的，写清楚画谁，在哪里。',
    '点一键填入示例。看下方输入框，一只橘猫趴在窗台上。',
  ],
  [
    '把画幅设为横向',
    '输入框左下方是模型，旁边可以选择画质和比例。演示只列出部分选项。',
    '选四比三。按退出键收起菜单，核对比例和演练模式。',
  ],
  [
    '第一版先看构图',
    '确认右侧显示演练，再点向上的箭头。这里回放第一张样片。',
    '白窗台，尾巴垂下来。这一版符合短句，但猫咖想要午睡的感觉。',
  ],
  [
    '把午睡的感觉写具体',
    '先留下橘猫。把场景换成木窗台，窗外能看到树。',
    '再写光和风格。让自然光照进来，带点胶片质感。看看这两扇窗的区别。',
  ],
  [
    '在原节点改词',
    '留着第一个图片节点，在它的输入框里改。这样方便回头对比。',
    '点填入示例，核对木窗台、庭院和自然光。现在画面还没变。',
  ],
  [
    '同一节点再做一版',
    '再点生成。看右上角的两张标记，第一版也留在这里。',
    '另一次演练写的是海边的白狗，也回放这只猫。改词的效果要另做实测。',
  ],
  [
    '双击进历史，对比两版',
    '双击猫图，点平级对比。把左下角两张缩略图都勾上。',
    '点差异叠加，左右移动鼠标。连猫的姿势都变了。按退出键回画布。',
  ],
  [
    '从找构图转到换光',
    '这次选木窗台这一版。记住左边的窗闩，还有右边蜷起的前爪。',
    '只想改时间，可以让新节点参考这张图。参考图有助于保留构图，细节还得复核。',
  ],
  [
    '从木窗台接出新图',
    '回到木窗台这张主图。点右侧加号，再选图片。',
    '看新节点的输入框上方，那里多了第一张图的缩略图。核对是木窗台再继续。',
  ],
  [
    '把午后换成落日',
    '点填入示例。这次说明要改的光，暖金色晚霞透过窗户洒在猫身上。',
    '确认参考图和演练模式，再点生成。下游回放傍晚样片，左边的午后稿还在。',
  ],
  [
    '对照同一处细节',
    '双击傍晚那张，点上游对比。移动分隔线，看前爪和木窗的位置。',
    '再放大看看窗闩。轮廓接近，但颜色和纹理有变化。交稿前还要检查猫的花纹。',
  ],
  [
    '只下载傍晚一张',
    '回到画布，单击傍晚这张。找到上方的下载。高清可能直接提交，先别点。',
    '点下载。拿到的是一张傍晚的照片，宽一千二百像素。午后稿要另外下载。',
  ],
  [
    '完成前记住两种做法',
    '点完成，演练就结束了。再点生成可能收费，先检查模式和报价。',
    '要重新找构图，在同一节点改词试一版。只想换光，从选中的图接出新节点。',
  ],
];
const memos = [
  ['猫咖 · 同一天的两张图', '午后 → 傍晚', '保留猫的姿势和木窗。'],
  ['文字 → 模型 → 图片', '画布管理版本和参考图。', '本次使用随课样片。'],
  ['要保留哪里？', '木窗的窗闩', '橘猫蜷起的前爪'],
  ['先选输出类型', '双击空白处 → 图片'],
  ['图片节点', '上方看图，下方写提示词。'],
  ['一键填入示例', '主体　橘猫', '地点　窗台'],
  ['模型右边 → 画质与比例', '4:3 横向　 3:4 竖向', 'Esc 收起选项。', '演练回放固定样片。'],
  ['第一版 · 白窗台', '这只猫的尾巴在哪里？'],
  ['橘猫 → 木窗台和庭院', '自然光 → 胶片摄影质感', '哪一项最能表达午睡？'],
  ['改同一节点的文字', '填入示例后先读一遍。'],
  ['第二版 · 木窗台', '换成海边白狗，演练仍回放同一张图。'],
  ['双击节点 → 平级对比', '勾两张 → 差异叠加', '移动鼠标，按 Esc 返回。'],
  ['保留姿势，改光线', '窗闩　前爪　毛色'],
  ['右侧加号 → 图片', '查看输入框上方的缩略图。'],
  ['只说明要改的光线', '先核对参考图，再点演练生成。'],
  ['双击下游 → 上游对比', '在这里查看当前连接的上游图片。'],
  ['选傍晚 → 下载', '实测样片 1200 × 896', '单张下载不含午后图和画布。'],
  ['点完成退出演练', '继续生成前确认费用。'],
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
#lesson-info:empty::after{content:"01   给猫咖做两张店内横图"}
body:not(:has(.tutorial-panel)) .gen-cost,.mp-price,.run-btn-cost,.format-total,.hgal-infobar-item:nth-last-child(-n+2) {visibility:hidden!important}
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
body:has(.hgal-panel) #lesson-info{left:36%}
#lesson-info{padding:8px 16px!important;font-size:17px!important}
#lesson-info::before{font-size:13px}
.mp-trigger .brand-logo-fallback{display:none!important}
`;

// The overlays use the actual three course images, annotated to explain selection and review.
const pictures = {
  basic: '/learn/media/lesson01-t2i-basic.jpg',
  source: '/learn/media/lesson01-t2i.jpg',
  sample: '/learn/media/lesson01-i2i.jpg',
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
      if (
        img.naturalWidth !== (key === 'basic' ? 1280 : 1200) ||
        img.naturalHeight !== (key === 'basic' ? 960 : 896)
      )
        throw Error('请核对图片尺寸');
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
      if (files[key]) {
        canvas.width = files[key].naturalWidth;
        canvas.height = files[key].naturalHeight;
        return ctx.drawImage(files[key], 0, 0);
      }
      canvas.width = 1280;
      canvas.height = 960;
      const crops = {
        window: ['source', 0, 537, 288, 216],
        latch: ['sample', 0, 537, 288, 216],
        fore: ['source', 564, 490, 408, 306],
        face: ['source', 383, 357, 540, 405],
        faceGold: ['sample', 383, 357, 540, 405],
        sitting: ['basic', 289, 176, 544, 408],
        fur: ['source', 751, 377, 440, 330],
        furGold: ['sample', 751, 377, 440, 330],
        tail: ['basic', 785, 416, 492, 369],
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

const first = ['basic', '第一版　白窗台', '1280 × 960'];
const second = ['source', '午后　木窗台', '1200 × 896'];
const third = ['sample', '傍晚　暖金色', '1200 × 896'];
const cards = {
  intro: ['pair', '猫咖的两张店内宣传图', '本机演练　/　随课样片', second, third],
  cat: [
    'pair',
    '猫还在原来的位置吗？',
    '同一区域　/　对照前爪',
    ['face', '午后', '窗边的自然光'],
    ['faceGold', '傍晚', '暖色光线'],
  ],
  word: ['pair', '一只橘猫趴在窗台上', '看图选方向　/　随课样片', first, second],
  posture: [
    'pair',
    '窗台上的猫有几种睡姿？',
    '局部对照　/　随课样片',
    ['sitting', '头抬起来', '前爪靠近'],
    ['face', '贴着窗台', '蜷起前爪'],
  ],
  sleep: [
    'pair',
    '午睡的线索',
    '同一张图　/　午后样片',
    ['face', '眼睛闭着', '头贴着窗台'],
    ['fore', '前爪蜷起', '保留这处细节'],
  ],
  plain: ['pair', '先判断短句有没有被满足', '第一版　/　白窗台', first, ['tail', '尾巴垂下来', '原图局部']],
  one: ['pair', '选适合猫咖的那一版', '随课样片　/　只对照画面', first, second],
  rehearsal: [
    'pair',
    '改了文字，演练仍回放同一张图',
    '两次实测　/　第二版',
    ['source', '本次演练', '木窗台上的猫'],
    ['source', '另一次演练', '海边的白狗'],
  ],
  anchors: [
    'pair',
    '记住这两处细节',
    '午后　/　局部放大',
    ['window', '窗框左下', '金属窗闩'],
    ['fore', '画面右侧', '蜷起来的前爪'],
  ],
  verify: [
    'pair',
    '窗闩的轮廓和表面纹理',
    '同一位置　/　局部放大',
    ['window', '午后', '窗闩'],
    ['latch', '傍晚', '窗闩'],
  ],
  mark: [
    'pair',
    '再看毛发上的纹路',
    '同一位置　/　局部放大',
    ['fur', '午后', '背部'],
    ['furGold', '傍晚', '背部'],
  ],
  download: [
    'pair',
    '单张下载只交当前结果',
    '本机核对　/　1200 × 896',
    ['source', '午后', '需要另下'],
    ['sample', '傍晚', '本次下载'],
  ],
  final: ['final', '从哪一张接出下一版？', '练习　/　试着改为雨夜', second, third],
};
const sheet = (key) => q('#study-sheet').evaluate((el, card) => el.render(card), cards[key] || []);
const focus = (take) => q('#study-sheet').evaluate((el, t) => (el.dataset.take = t), take);

const q = (s) => page.locator(s);
const exact = (name, root = page) => root.getByRole('button', { name, exact: true });
const guide = q('.tutorial-panel'),
  next = q('.tutorial-foot button').last();
const counter = q('.tutorial-step-counter');
const step = (n) => counter.filter({ hasText: n + ' / 18' }).waitFor({ timeout: 6700 });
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
const output = (install ? 'public/learn/recordings/' : dir) + lesson.id;
const { start, close, line, point, finish, wait } = await narrator({
  page,
  talk,
  dir,
  check,
  output,
  posterAt: () => 1.5,
});
const original = q('.react-flow__node').first();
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
        ratio: n.data.params?.ratio,
        history: n.data.history?.map((v) => [v.content?.slice(0, 54), v.prompt]),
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
  assert.equal(chapters.length, 18);
  assert.equal(subtitles.length, 37);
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
        const n = Math.ceil(i / 2);

        const high = [6, 7, 10, 12, 14, 15].includes(n) || [10, 15, 21, 31, 33].includes(i);
        const settings =
          'line:' + (high ? '11' : '75') + '% position:' + (n === 18 ? '50% size:90%' : '38% size:71%');
        // Native Chinese captions can clip at the end of a long unbroken
        // line. Keep the spoken cue intact, with a break at a clause boundary.
        const [timing, text] = cue.split('\n');
        const width = n === 18 ? 27 : 22;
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
const primary = q('.node-picker-item').filter({ hasText: '图片' }).first();
const refs = ['t2i-basic', 't2i', 'i2i'].map((k) => '/tutorial/lesson01-' + k + '.jpg');
const thumb = q('.hgal-thumb'),
  compare = q('.hgal-compare');
const ratio = alternate ? '16:9' : '4:3',
  quality = q('button[title=画质与比例]');
const demo = guide.getByText('演练 · 0金币', { exact: true });
const state = async (tag) => {
  const s = await playerState();
  remember.push({ tag, ...s });
  await snap(tag);
  return s;
};
const show = async (key) => {
  await sheet(key);
  await snap('card-' + key);
};
const glance = async (t, ms = 1620) => {
  await focus(t);
  await wait(ms);
  await focus('');
};
const entered = async (i) => {
  if (alternate) {
    await point(input);
    if (i === 1) await page.keyboard.press('Meta+a');
    await page.keyboard.insertText(words[i]);
  } else await point(fill);
  if (i !== 2) await step(i === 0 ? 7 : 11);
  await sleep(620);
  const s = await state('words' + (i + 1));
  assert.equal(s.nodes.at(-1).prompt, words[i]);
  if (i === 1) assert.equal(s.nodes[0].source, refs[0]);
};
const verify = async (tag) => {
  const { nodes, edges } = await state(tag);
  assert.equal(nodes.length, 2);
  assert.equal(nodes[0].ratio, ratio);
  assert.deepEqual(nodes[0].history, [
    [refs[0], words[0]],
    [refs[1], words[1]],
  ]);
  assert.deepEqual(nodes[1].history, [[refs[2], words[2]]]);
  assert.deepEqual(
    nodes.map((n) => n.source),
    [refs[1], refs[2]],
  );
  assert.deepEqual(edges, [[nodes[0].id, nodes[1].id]]);
};
const generate = async (i) => {
  await demo.waitFor();
  const index = [8, 11, 15][i];
  await step(index);
  await point(run);
  await step(index + 1);
  await sleep(765);
  const s = await state('generated' + (i + 1));
  assert.equal(s.nodes.length, i === 2 ? 2 : 1);
  assert.equal(s.nodes.at(-1).source, refs[i]);
  assert.equal(s.nodes.at(-1).prompt, words[i]);
  const natural = await nodes
    .last()
    .locator('img')
    .first()
    .evaluate((img) => [img.naturalWidth, img.naturalHeight]);
  assert.deepEqual(natural, i === 0 ? [1280, 960] : [1200, 896]);
  remember.push({ natural });
};
const move = (x, y, steps = 32) => page.mouse.move(x, y, { steps: check ? 3 : steps });
const closePanel = async () => {
  await page.keyboard.press('Escape');
  await q('.hgal-panel').waitFor({ state: 'hidden' });
  await sleep(370);
};
async function wipe(positions) {
  await compare.waitFor();
  const splits = [];
  for (const x of positions) {
    await move(x, 398, 51);
    await wait(320);
    splits.push(await q('.hgal-compare-divider').evaluate((el) => el.style.left));
  }
  assert.equal(new Set(splits).size, positions.length);
  remember.push({ positions, splits });
}
try {
  await page.goto(origin.slice(0, -1) + lesson.path);
  await guide.waitFor();
  await step(1);
  await visuals();
  await sheet('intro');
  await start({ labelStyle: style });
  await line(0, 1, async () => {
    await snap('intro');
    await wait(2720);
    await glance('first', 840);
    await glance('last', 840);
  });
  await line(0, 2, async () => {
    await show('cat');
    await wait(2750);
    await glance('last', 1250);
    await wait(1080);
    await stage(2);
  });
  await line(1, 1, async () => {
    await show('word');
    await wait(2200);
    await glance('first', 1260);
    await glance('last', 1160);
  });
  await line(1, 2, async () => {
    await wait(250);
    await sheet();
    await hover(demo);
    await wait(1650);
    await show('intro');
    await wait(2460);
    await stage(3);
  });
  await line(2, 1, async () => {
    await show('posture');
    await wait(3470);
    await glance('first', 1060);
    await glance('last', 1320);
  });
  await line(2, 2, async () => {
    await show('sleep');
    await wait(2280);
    await glance('first');
    await wait(1590);
    await sheet();
    await stage(4);
  });
  await line(3, 1, async () => {
    await show('intro');
    await wait(1910);
    await glance('first', 1100);
    await wait(1530);
    await sheet();
  });
  await line(3, 2, async () => {
    await wait(850);
    await stage(5);
    await move(545, 324);
    await page.mouse.dblclick(545, 324, { delay: 65 });
    await primary.waitFor();
    await hover(primary);
    await snap('types');
  });
  await line(4, 1, async () => {
    await point(primary);
    await step(6);
    await sleep(870);
    const s = await state('empty');
    assert.equal(s.nodes.length, 1);
    assert.equal(s.nodes[0].type, 'image');
    await hover(original);
  });
  await line(4, 2, async () => {
    await wait(590);
    await hover(input);
    await wait(1340);
    await hover(original);
    await wait(440);
    await hover(input);
  });
  await line(5, 1, async () => {
    await hover(fill);
    await wait(1660);
    await hover(input);
    await wait(640);
    await hover(fill);
  });
  await line(5, 2, async () => {
    await wait(640);
    await entered(0);
    await hover(input);
    await wait(1340);
  });
  await line(6, 1, async () => {
    await hover(q('.mp-trigger'));
    await wait(890);
    await point(quality);
    await sleep(390);
    await snap('ratios');
  });
  await line(6, 2, async () => {
    const pick = q('.ratio-item').filter({ hasText: ratio });
    await hover(pick);
    await wait(420);
    await point(pick);
    await step(8);
    await sleep(520);
    await snap('chosen');
    await page.keyboard.press('Escape');
    await sleep(270);
    await hover(quality);
    assert.ok((await quality.innerText()).includes(ratio));
    await wait(1050);
    await hover(demo);
  });
  await line(7, 1, async () => {
    await wait(1160);
    await hover(run);
    await wait(550);
    await generate(0);
  });
  await line(7, 2, async () => {
    await show('plain');
    await wait(1430);
    await glance('last', 1380);
    await wait(1780);
  });
  await line(8, 1, async () => {
    await show('one');
    await wait(1310);
    await glance('first', 980);
    await glance('last', 1190);
  });
  await line(8, 2, async () => {
    await show('posture');
    await wait(1670);
    await glance('last', 1720);
    await wait(1290);
    await sheet();
    await stage(10);
  });
  await line(9, 1, async () => {
    await hover(original);
    await wait(980);
    await hover(input);
    await wait(670);
    await hover(fill);
  });
  await line(9, 2, async () => {
    await wait(460);
    await entered(1);
    await hover(input);
    await wait(1900);
    await hover(original);
  });
  await line(10, 1, async () => {
    await wait(560);
    await generate(1);
    const icon = original.getByRole('button', { name: /全屏查看，历史 2 张/ });
    await hover(icon);
    await snap('two-versions');
  });
  await line(10, 2, async () => {
    await show('rehearsal');
    await wait(920);
    await glance('last', 1590);
    await wait(2110);
    await sheet();
  });
  await line(11, 1, async () => {
    await wait(590);
    await hover(original);
    await original.dblclick();
    await sleep(480);
    await snap('stack');
    assert.equal(await thumb.count(), 2);
    await point(exact('平级对比'));
    await sleep(340);
    await point(thumb.first());
    await wait(370);
    await point(thumb.last());
    await sleep(460);
    await snap('pair');
  });
  await line(11, 2, async () => {
    await point(exact('差异叠加'));
    await sleep(250);
    await wipe([394, 1062, 783]);
    await snap('wipe');
    await wait(780);
    await closePanel();
    await stage(13);
  });
  await line(12, 1, async () => {
    await show('anchors');
    await wait(2240);
    await glance('first', 1300);
    await glance('last', 1350);
  });
  await line(12, 2, async () => {
    await show('intro');
    await wait(1510);
    await glance('first', 1640);
    await wait(1970);
    await sheet();
    await stage(14);
  });
  await line(13, 1, async () => {
    await hover(original);
    await wait(1000);
    await point(plus(original));
    await sleep(360);
    await hover(newImage());
    await snap('branch');
    await wait(510);
    await point(newImage());
    await step(15);
    await sleep(803);
    const s = await state('connected');
    assert.deepEqual(s.edges, [[s.nodes[0].id, s.nodes[1].id]]);
  });
  const chip = q('.node-prompt-box').locator('img[src*="lesson01-t2i.jpg"]').first();
  await line(13, 2, async () => {
    await hover(input);
    await wait(860);
    await hover(chip);
    await wait(1260);
    await snap('reference');
    await wait(1400);
    await hover(input);
  });
  await line(14, 1, async () => {
    await wait(470);
    await entered(2);
    await hover(input);
    await wait(1710);
    await hover(chip);
  });
  await line(14, 2, async () => {
    await hover(demo);
    await wait(870);
    await generate(2);
    await verify('third');
    await hover(downstream);
  });
  await line(15, 1, async () => {
    await wait(590);
    await hover(downstream);
    await downstream.dblclick();
    await sleep(450);
    await snap('gallery');
    await point(exact('上游对比'));
    await sleep(385);
    await wipe([296, 924, 551]);
    await snap('upstream');
  });
  await line(15, 2, async () => {
    await closePanel();
    await show('verify');
    await wait(1840);
    await glance('last', 1000);
    await wait(880);
    await show('mark');
    await wait(2470);
    await sheet();
    await stage(17);
  });
  await line(16, 1, async () => {
    await point(downstream);
    await sleep(520);
    await snap('tools');
    await wait(440);
    await hover(exact('下载'));
    await wait(1270);
    await hover(exact('一键高清'));
    await wait(960);
    await hover(exact('下载'));
  });
  await line(16, 2, async () => {
    const [dl] = await Promise.all([page.waitForEvent('download'), point(exact('下载'))]);
    await dl.saveAs(dir + 'download.jpg');
    await sleep(470);
    await snap('download');
    assert.ok((await readFile(dir + 'download.jpg')).equals(await readFile('public' + pictures.sample)));
    remember.push({ filename: dl.suggestedFilename() });
    await show('download');
    await glance('last', 2640);
    await wait(1450);
    await sheet();
    await stage(18);
  });
  await line(17, 1, async () => {
    await hover(next);
    assert.equal((await next.innerText()).trim(), '完成');
    await wait(530);
    await point(next);
    await guide.waitFor({ state: 'hidden' });
    await sleep(570);
    await move(940, 458);
    await snap('end');
    await verify('finished');
    await wait(1180);
    await show('final');
  });
  await line(17, 2, async () => {
    await wait(1730);
    await glance('first', 1270);
    await wait(1140);
    await glance('last', 1320);
    await wait(830);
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
