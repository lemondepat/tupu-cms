// Run the actual Tupu practice overlay in a separate Vite server, with an in-memory
// mock for every API and no external network or active socket. --check tests the
// flow, --stage records a review copy in .local/tulip-walk, --install replaces the film after review.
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

const dir = alternate ? '.local/tulip-walk/alternate/' : '.local/tulip-walk/';
await mkdir(dir, { recursive: true });
const catalog = JSON.parse(await readFile('public/learn/catalog.json'));
const lesson = catalog.find((l) => l.id === 'design-inpaint-refine');
if (lesson?.steps.length !== 14 || lesson.steps.some((s) => !s.audio || !existsSync('public' + s.audio))) {
  throw Error('局部重绘课程需要完整的 14 步本地素材。');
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
// must resolve locally to the bundled tulip image.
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

const textToEnter = alternate ? '把水瓶换成一束紫色鸢尾。' : lesson.steps[7].prompt;
const talk = [
  [
    '为什么瓶子没了，还是像有水？',
    '咖啡馆要换一张菜单照片。把右边的塑料水瓶，换成两支白色郁金香。',
    '还得看水瓶的影子。透过瓶子的亮斑一直拖到右下角，换了陶瓶，这些亮斑就该消失。',
  ],
  [
    '分清选区和参考图',
    '在画板里圈出瓶身和影子，选改选中区域。圈到哪里，先用轮廓检查。',
    '从加号接图片，传过去的是参考图。这条演练支线没有带上画板里的选区。',
  ],
  [
    '按轮廓挑工具',
    '颜色接近的一片，可以先试魔棒。轮廓简单的物件，可以用矩形把它框住。',
    '遇到斜着的影子，用套索逐点描。画笔可以补说明，画一道线不能代替闭合选区。',
  ],
  [
    '找出水瓶和旧影',
    '看左边的待修原图。水瓶在右边，瓶底刚好压住明暗交界。',
    '点一下图片。认准顶上的画板。要是工具栏里没找到，展开更多操作看看。',
  ],
  [
    '魔棒选多了，先撤销',
    '点画板，按住空格往左拖。选魔棒，点瓶盖。看，红色虚线一路跑到了窗边。',
    '撤销这次点选，容差降到六，再点瓶盖。只圈到了瓶口。按回车留个轮廓，关闭画板。',
  ],
  [
    '从原图右边接图片',
    '把鼠标移到原图右侧。点亮起的加号，选图片。两张图片之间多了一条连线。',
    '看下方的缩略图，确认参考图还是有水瓶的那张。接下来先看一份演练样片。',
  ],
  [
    '把花色和数量写准',
    '看需求单。右边换成磨砂白陶瓶，插两支白色郁金香。核对颜色和数量。',
    '左边的咖啡和可颂要保留。写清楚这些要求，拿到结果还要一项项检查。',
  ],
  [
    '检查填进去的文字',
    '点一键填入示例。看输入框，写进去的是两支白色郁金香。',
    '先读位置，再看要保留的部分。要做自己的项目，还可以补上旧影和亮斑怎么处理。',
  ],
  [
    '点生成前确认演练',
    '确认面板上还有演练标志，再点节点上的生成。右图回放的是预先备好的样片。',
    '看，两支白花。试着把提示词改成紫色鸢尾，演练仍会给出这张白花样片。',
  ],
  [
    '矩形圈瓶身，套索圈影子',
    '重开左边原图的画板。刚才的红圈还在，先清空这次试画的标记。用矩形框住水瓶。',
    '看左下角，手动选改选中区域。再用套索沿旧影子点一圈，按回车闭合。',
  ],
  [
    '只去瓶子，露出什么？',
    '如果只想去掉水瓶，就写出要露出的东西。补齐桌面木纹，延续窗边的晨光。',
    '核对改选中区域和新建节点。这里可能收费，练习到这就关闭。回画布看看，原图还在。',
  ],
  [
    '在节点历史里对比',
    '双击右边的花瓶图，打开节点历史。这里只有一张图，点上方的上游对比。',
    '拖动分界线，看右下角。塑料瓶透光，陶瓶留下的是连贯的暗影。再看看左边的拉花。',
  ],
  [
    '放大后检查没打算改的地方',
    '把拉花放大，构图很接近。两份样片的颜色有细小差别，压缩也可能改变像素。',
    '再看瓶底有没有悬空，旧反光有没有留下。交稿前记得回到客户原片复核。',
  ],
  [
    '换一个要求再试',
    '点完成，演练就结束了。普通画布要重新看报价，确认之后再生成。',
    '轮到你了。假如客户只想要一张干净的桌子，你会圈到哪里，露出什么？',
  ],
];

const memos = [
  ['菜单页改图', '把水瓶换成两支白色郁金香。', '先看瓶身，再检查右下角。'],
  ['画板 → 改选中区域', '先圈要改的部分。', '右侧加号 → 图片', '本次接入一张完整参考图。'],
  ['魔棒　点选相近的颜色', '矩形　圈住整个水瓶', '套索　沿着影子转折', '画笔　画线给出说明'],
  ['先看原图', '从瓶盖到瓶底，再沿着影子看到右下角。', '单击图片 → 画板'],
  ['先试选，不提交', '按住空格，拖动画面。', '容差 18 → 撤销 → 调到 6 → 重选。', '示例数值只适用于这张图。'],
  ['从原图右侧的加号选「图片」。', '看连线，再检查输入框上方的参考图。'],
  ['本课要求', '磨砂白陶瓶 + 两支白色郁金香。', '留意有的示例写成淡黄色。以确认稿为准。'],
  ['先读实际填入的文字。', '再想一想，旧的亮斑该怎么处理？'],
  ['先确认「演练」', '这次回放固定样片。改成紫色鸢尾，结果也不会随提示词变化。'],
  [
    '同一个节点，上次试画的标记还在。',
    '「清空」会移除画板上所有标注。本次只清练习稿。',
    '矩形框水瓶。用套索补上右下角的影子，按回车闭合。',
  ],
  ['只做消除', '说明要露出什么。核对生成方式和去向。', '画板可能收费。本次只写描述，然后关闭。'],
  ['双击右图 → 上游对比', '右下角　瓶底和影子', '画面左边　杯子和拉花'],
  ['两张样片单独核对。', '先看拉花，再看瓶底。', '不能凭样片保证选区外像素不变。'],
  ['换一个要求', '只留下咖啡、可颂和连续的木纹。', '先检查选区，再写一份消除指令。'],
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
#lesson-info:empty::after{content:"01   为什么瓶子没了，还是像有水？"}
.board-cost,.mp-price {visibility:hidden!important}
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
  source: '/learn/media/lesson08-before.jpg',
  sample: '/learn/media/lesson08-after.jpg',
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
        shine: ['source', 880, 616, 400, 300],
        cast: ['sample', 880, 616, 400, 300],
        cap: ['source', 880, 95, 320, 240],
        flowers: ['sample', 876, 200, 320, 240],
        plain: ['source', 238, 292, 320, 240],
        foam: ['sample', 238, 292, 320, 240],
      };
      if (crops[key]) {
        const [src, x, y, w, h] = crops[key];
        return ctx.drawImage(files[src], x, y, w, h, 0, 0, 1280, 960);
      }
      if (['frame', 'both', 'wand', 'free'].includes(key)) {
        // Show the whole source for an unclipped view of the shadow.
        ctx.drawImage(files.source, 0, 0);
        ctx.save();
        ctx.strokeStyle = '#d92b20';
        ctx.lineWidth = 9;
        ctx.lineJoin = 'round';
        ctx.fillStyle = '#ec301518';
        if (['frame', 'both'].includes(key)) {
          ctx.fillRect(920, 135, 224, 576);
          ctx.strokeRect(920, 135, 224, 576);
        }
        if (['both', 'free'].includes(key)) {
          ctx.beginPath();
          ctx.moveTo(936, 655);
          for (const [u, v] of [
            [1095, 610],
            [1278, 750],
            [1278, 958],
            [1222, 958],
          ])
            ctx.lineTo(u, v);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
        if (key === 'wand') {
          ctx.fillStyle = '#db240a';
          ctx.strokeStyle = '#fff6dc';
          ctx.beginPath();
          ctx.arc(1040, 190, 24, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#332219';
          ctx.beginPath();
          ctx.roundRect(588, 137, 373, 98, 23);
          ctx.fill();
          ctx.fillStyle = '#fff6df';
          ctx.font = '500 49px "PingFang SC"';
          ctx.fillText('点瓶盖，试容差', 608, 202);
        }
        ctx.restore();
        return;
      }
      if (['request', 'choice', 'final'].includes(key)) {
        ctx.fillStyle = '#f5efe3';
        ctx.fillRect(0, 0, 1280, 960);
        const lines = {
          request: [
            ['替换目标', '桌面右侧的塑料水瓶'],
            ['新物件', '磨砂白陶瓶'],
            ['花色与数量', '两支白色郁金香'],
            ['保留项目', '咖啡、可颂和清晨窗光'],
          ],
          choice: [
            ['矩形', '直边的范围'],
            ['套索', '斜边和转角'],
            ['魔棒', '一片接近的颜色'],
            ['画笔', '画线或做标注'],
          ],
          final: [
            ['01   找位置', '水瓶、亮斑和旧影'],
            ['02   选范围', '确认没碰到杯碟'],
            ['03   写描述', '露出自然的桌面木纹'],
            ['04   交稿前', '对照原图，检查窗光'],
          ],
        }[key];
        for (const [i, [topic, value]] of lines.entries()) {
          ctx.fillStyle = '#8d5940';
          ctx.font = '500 42px "PingFang SC"';
          ctx.fillText(topic, 94, 135 + i * 211);
          ctx.fillStyle = '#31231c';
          ctx.font = '600 65px "PingFang SC"';
          ctx.fillText(value, 94, 222 + i * 211);
          if (i < 3) {
            ctx.fillStyle = '#d8c6a9';
            ctx.fillRect(94, 268 + i * 211, 1090, 3);
          }
        }
        return;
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

const source = ['source', '菜单原片', '塑料水瓶'];
const sample = ['sample', '演练样片', '两支白色郁金香'];
const cards = {
  intro: ['pair', '换掉塑料瓶，窗光怎么留？', '原图和样片　/　1280 × 960', source, sample],
  shine: [
    'pair',
    '一起消失的，还有水瓶的亮斑',
    '同一位置　/　右下角',
    ['shine', '水瓶底下', '高光落在桌面上'],
    ['cast', '陶瓶底下', '影子朝右下角延伸'],
  ],
  routes: [
    'pair',
    '接一条支线和圈出选区',
    '两条路径　/　范围示意',
    ['both', '画板', '瓶身和投影都要选'],
    ['source', '右侧加号 → 图片', '接入参考图'],
  ],
  wand: [
    'pair',
    '从瓶盖开始，试一试',
    '课件图解　/　稍后在画板实操',
    ['wand', '魔棒', '检查红色虚线'],
    ['frame', '矩形', '框住整只水瓶'],
  ],
  tools: [
    'pair',
    '影子走的是斜线',
    '课件图解　/　选区示意',
    ['choice', '按形状选工具', '画笔只能作标注'],
    ['free', '套索', '用转折点勾出轮廓'],
  ],
  start: [
    'pair',
    '找出要修改的两处',
    '菜单原片　/　局部放大',
    ['cap', '01   透明水瓶', '瓶盖和瓶颈'],
    ['shine', '02   影子', '留意瓶底下的亮斑'],
  ],
  copy: [
    'pair',
    '两支白花，别写成淡黄',
    '菜单页　/　核对需求',
    ['request', '客户需求', '四项都要检查'],
    ['flowers', '样片局部', '白色郁金香'],
  ],
  keep: [
    'pair',
    '把不打算改的也列出来',
    '原图　/　核对参考',
    ['request', '保留项目', '咖啡、可颂和窗光'],
    source,
  ],
  same: [
    'pair',
    '演练里改词，样片会变吗？',
    '两次独立演练　/　同一份课件文件',
    ['sample', '两支白色郁金香', '一键填入示例'],
    ['sample', '一束紫色鸢尾', '另一次改词测试'],
  ],
  foam: [
    'pair',
    '构图接近，像素不完全一样',
    '同一位置　/　咖啡杯局部',
    ['plain', '菜单原片', '拉花和杯沿'],
    ['foam', '演练样片', '亮度有细微差异'],
  ],
  final: [
    'final',
    '把整张桌面清出来',
    '轮到你了　/　只去掉水瓶和旧影',
    source,
    ['final', '交稿前自查', '还能看见旧的亮斑吗？'],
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
  .filter({ has: q('img[src*=lesson08-before]') })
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
  // The board occupies nearly the whole screen. Keep captions above the mode selector.
  const vtt =
    subtitles
      .map((cue, i) => {
        if (!i) return cue;
        const n = Math.ceil(i / 2);

        const high = [6, 8].includes(n) || i === 8 || i === 17 || i === 27;
        // Keep the actual bottle, contour and shadow unobstructed on phones.
        const location = { 5: 42, 10: 42, 11: 16, 12: 60 }[n];
        const settings = location
          ? 'line:' + location + '% position:27% size:49%'
          : 'line:' + (high ? '13' : '74') + '% position:' + (i === 28 ? '50% size:90%' : '38% size:71%');
        // Native Chinese captions can clip at the end of a long unbroken
        // line. Keep the spoken cue intact, with a break at a clause boundary.
        const [timing, text] = cue.split('\n');
        const width = location ? 16 : i === 28 ? 28 : 23;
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
  assert.equal(s.nodes[0].source, '/tutorial/lesson08-before.jpg');
  assert.deepEqual(s.edges, [[s.nodes[0].id, s.nodes[1].id]]);
  assert.ok(s.nodes.every((n) => n.type === 'image' && !n.layers && !n.inpaint));
  return s;
};
const summary = async () => {
  const s = await assertCounts();
  assert.equal(s.nodes[1].prompt, textToEnter);
  assert.equal(s.nodes[1].source, '/tutorial/lesson08-after.jpg');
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
  await pan(0.94);
  await snap('leftView');
  await wait(580);
  await pan(0.5);
  await snap('rightView');
  await wait(780);
  await pan(0.22);
  await page.mouse.up();
}

const panel = q('.board-panel'),
  drawing = panel.locator('canvas.board-canvas');
const tool = (name) => exact(name, panel);
const pressed = async (name) => assert.equal(await tool(name).getAttribute('aria-pressed'), 'true', name);
const readBoard = async (tag) => {
  await sleep(200);
  const detail = await panel.evaluate((el) => ({
    tools: Array.from(el.querySelectorAll('.board-tool')).map((x) => x.getAttribute('aria-label')),
    active: Array.from(el.querySelectorAll('[aria-pressed=true]')).map(
      (x) => x.getAttribute('aria-label') || x.textContent,
    ),
    tolerance: el.querySelector('[aria-label="魔棒容差"]')?.value,
    flags: Array.from(el.querySelectorAll('button:disabled')).map(
      (x) => x.getAttribute('aria-label') || x.textContent,
    ),
    description: el.querySelector('textarea')?.value,
    warning: el.querySelector('.board-warn')?.textContent,
  }));
  remember.push({ tag, detail });
  await snap(tag);
};
const openBoard = async () => {
  await hover(exact('画板'));
  await point(exact('画板'));
  await drawing.waitFor();
  await sleep(540);
  await readBoard('ready');
  // Keep all annotations left of the live tutorial. Clicking through the
  // panel would select a different chapter instead of placing a vertex.
  const { x, y, width: w, height: h } = await drawing.boundingBox();
  const scale = Math.min(w / 1280, h / 960),
    shift = 178;
  await page.mouse.move(x + w / 2, y + h / 2, { steps: check ? 4 : 18 });
  await page.keyboard.down('Space');
  await sleep(140);
  await page.mouse.down();
  await page.mouse.move(x + w / 2 - shift, y + h / 2, { steps: check ? 7 : 36 });
  await page.mouse.up();
  await page.keyboard.up('Space');
  await wait(340);
  await readBoard('panned');
  const at = async (u, v, n = 15) =>
    page.mouse.move(x + w / 2 - shift + (u - 640) * scale, y + h / 2 + (v - 480) * scale, {
      steps: check ? 4 : n,
    });
  const tap = async (u, v) => {
    await at(u, v);
    await wait(160);
    await page.mouse.down();
    await sleep(65);
    await page.mouse.up();
    await wait(200);
  };
  return { at, tap };
};
const closeBoard = async () => {
  await point(tool('关闭'));
  await panel.waitFor({ state: 'hidden' });
  await sleep(350);
  await snap('dismiss');
};
const show = async (key) => {
  await sheet(key);
  await snap('card-' + key);
};
let board;
try {
  await page.goto(origin.slice(0, -1) + lesson.path);
  await guide.waitFor();
  await step(1);
  await visuals();
  await sheet('intro');
  await start({ labelStyle: style });
  await line(0, 1, async () => {
    await snap('intro');
    await wait(1320);
    await focus('first');
    await wait(1890);
    await focus('');
  });
  await line(0, 2, async () => {
    await show('shine');
    await wait(2780);
    await focus('first');
    await wait(1140);
    await focus('');
    await wait(1550);
    await stage(2);
  });
  await line(1, 1, async () => {
    await show('routes');
    await focus('first');
    await wait(3280);
    await focus('');
  });
  await line(1, 2, async () => {
    await focus('last');
    await wait(2970);
    await focus('');
    await wait(1940);
    await stage(3);
  });
  await line(2, 1, async () => {
    await show('wand');
    await wait(1800);
    await focus('first');
    await wait(1240);
    await focus('');
  });
  await line(2, 2, async () => {
    await show('tools');
    await wait(1240);
    await focus('last');
    await wait(1510);
    await focus('');
    await wait(2160);
    await stage(4);
    await sheet();
  });
  await line(3, 1, async () => {
    await hover(original);
    await wait(1560);
    await show('start');
    await wait(2100);
    await focus('last');
    await wait(1700);
    await sheet();
  });
  await line(3, 2, async () => {
    await point(original);
    await sleep(480);
    assert.equal((await playerState()).nodes.length, 1);
    await hover(exact('画板'));
    await snap('toolbar');
    await wait(1900);
    await hover(exact('更多操作'));
    await wait(1050);
    await stage(5);
  });
  await line(4, 1, async () => {
    board = await openBoard();
    await point(tool('魔棒'));
    await readBoard('wand');
    assert.equal(await panel.getByLabel('魔棒容差', { exact: true }).inputValue(), '18');
    await board.tap(1040, 190);
    await readBoard('cap18');
    assert.ok(await tool('撤销上一次点选').isEnabled());
    await board.at(228, 130);
    await wait(750);
  });
  await line(4, 2, async () => {
    await point(tool('撤销上一次点选'));
    await readBoard('undo');
    const tolerance = panel.getByLabel('魔棒容差', { exact: true });
    await hover(tolerance);
    await tolerance.fill('6');
    await board.tap(1040, 190);
    await board.at(1185, 218);
    await readBoard('cap6');
    await wait(850);
    await page.keyboard.press('Enter');
    await readBoard('commit');
    await pressed('改选中区域');
    await closeBoard();
    assert.equal((await playerState()).nodes.length, 1);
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
    const thumb = q('.node-prompt-box').locator('img[src*="lesson08-before"]').first();
    await hover(thumb);
    await wait(970);
    await snap('thumb');
    await wait(860);
    await hover(input);
  });

  await line(6, 1, async () => {
    await show('copy');
    await wait(2120);
    await focus('last');
    await wait(1490);
    await focus('');
  });
  await line(6, 2, async () => {
    await show('keep');
    await wait(1300);
    await focus('last');
    await wait(2010);
    await focus('');
    await wait(1390);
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
    await point(original);
    await sleep(520);
    board = await openBoard();
    await pressed('改选中区域');
    assert.ok(await tool('清空').isEnabled());
    await board.at(1080, 203);
    await wait(390);
    await point(tool('清空'));
    await readBoard('clear');
    assert.ok(await tool('清空').isDisabled());
    await point(tool('矩形'));
    await board.at(920, 135);
    await wait(210);
    await page.mouse.down();
    await board.at(1144, 711, 36);
    await page.mouse.up();
    await readBoard('rectangle');
    await pressed('整张重画');
    await hover(tool('整张重画'));
    await wait(340);
  });
  await line(9, 2, async () => {
    await point(tool('改选中区域'));
    await readBoard('region');
    // Approach the lasso horizontally to avoid brushing over adjacent tools.
    const lasso = await tool('套索').boundingBox();
    await page.mouse.move(lasso.x + 124, lasso.y + lasso.height / 2, { steps: check ? 3 : 13 });
    await point(tool('套索'));
    for (const [x, y] of [
      [936, 655],
      [1095, 610],
      [1275, 750],
      [1276, 955],
      [1222, 955],
    ])
      await board.tap(x, y);
    await page.keyboard.press('Enter');
    await board.at(1150, 831);
    await readBoard('lasso');
    await pressed('改选中区域');
    await pressed('新建节点');
    await wait(430);
    await stage(11);
  });
  await line(10, 1, async () => {
    const field = panel.getByRole('textbox').first();
    assert.ok(await tool('生成').isDisabled());
    await wait(850);
    await point(field);
    for (const part of ['移除右侧水瓶、旧影和亮斑，', '露出连续自然的桌面木纹，', '延续窗边的晨光。']) {
      await page.keyboard.insertText(part);
      await wait(1160);
    }
    await readBoard('erase');
    assert.ok(await tool('生成').isEnabled());
  });
  await line(10, 2, async () => {
    await hover(tool('改选中区域'));
    await wait(690);
    await hover(tool('新建节点'));
    await wait(1040);
    await closeBoard();
    await summary();
    await hover(original);
    await wait(940);
    await stage(12);
  });
  await line(11, 1, async () => {
    await point(downstream);
    await sleep(420);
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
    await show('foam');
    await wait(1400);
    await focus('first');
    await wait(1640);
    await focus('');
  });
  await line(12, 2, async () => {
    await show('shine');
    await wait(1790);
    await focus('last');
    await wait(1920);
    await focus('');
    await wait(1270);
    await sheet();
    await stage(14);
  });
  await line(13, 1, async () => {
    await hover(next);
    await wait(450);
    await point(next);
    await guide.waitFor({ state: 'hidden' });
    await sleep(540);
    await page.mouse.move(974, 652, { steps: 11 });
    await snap('end');
    await summary();
  });
  await line(13, 2, async () => {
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
