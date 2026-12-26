// Run the actual Tupu practice overlay in a separate Vite server, with an in-memory
// mock for every API and no external network or active socket. --check tests the
// flow, --stage records a review copy in .local/sketch-film, no flag replaces the film.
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

await mkdir('.local/sketch-film', { recursive: true });
const catalog = JSON.parse(await readFile('public/learn/catalog.json'));
const lesson = catalog.find((l) => l.id === 'design-sketch-board');
if (lesson?.steps.length !== 15 || lesson.steps.some((s) => !s.audio || !existsSync('public' + s.audio))) {
  throw Error('台灯草图演练需要 15 段本地讲解。');
}
// A separate Vite instance and a clean profile ensure only the practice fixture can run.
const root = resolve('../tupu');
const server = await createServer({
  root,
  cacheDir: resolve('.local/sketch-film/cache'),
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
  route.request().url().startsWith(origin) ? route.continue() : route.abort()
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
  })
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
    : r.fallback()
);
await page.route('**/api/rollouts*', (r) => r.fulfill({ json: { userId: 43, keys: ['canvasTutorial'] } }));
await page.addInitScript(() =>
  localStorage.setItem(
    'tupu.v1.tutorial.voice',
    JSON.stringify({ enabled: false, voiceKey: 'tuanzi', rate: 1 })
  )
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
  })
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
const dir = '.local/sketch-film/';
const talk = [
  [
    '一张台灯草图，两种任务',
    '给书桌选一盏灯。先画出轮廓，再看金属在暖光下的样子。',
    '这是本机演练。屏幕上的两张图来自课程，后面会单独示范起稿。',
  ],
  [
    '先看灯罩和底座',
    '沿着灯罩上沿从左往右看，右边略低。再看底座，能看见顶面。',
    '草图给出透视和位置。成图仍可能改变细节，要留一份原稿对照。',
  ],
  [
    '从白纸开始画灯罩',
    '收起跟练面板。在空白处点鼠标右键，选画板。',
    '先选好四比三，换黑笔，打开网格。先画顶部的椭圆，再从两侧连到底部的椭圆。',
  ],
  [
    '对齐灯柱，补上底座',
    '用鼠标画灯柱时，按住 Shift 键把线拉直。再勾一圈椭圆，补出底座厚度。',
    '触屏上可以找手指绘画。要留图就点加入画布。这次只练笔，直接关闭。',
  ],
  [
    '回到课程，认准预置稿',
    '继续跟练。第五步会自动放入一张草图，跟刚才画的那张分开。',
    '认准「手绘草图 · 极简台灯」这个节点。看一下灯柱和底座相接的位置。',
  ],
  [
    '从草图右侧接出图片',
    '指针移到草图上，看清加号的位置，点右边的加号。',
    '选择图片。新节点的输入框上方，应当能看到台灯草图的缩略图。',
  ],
  [
    '先写保留项，再写材质',
    '先说清楚要保留灯罩倾角和底座比例，再把材质分给不同部件。',
    '灯罩用拉丝金属，底座用哑光石材。最后加上胡桃木桌面和暖光。',
  ],
  [
    '把示例填进下游',
    '看右边的新图片节点。确认上游是草图，再点跟练面板里的一键填入。',
    '读一遍输入框。要求保留造型和透视，这句话应该跟材质要求一起出现。',
  ],
  [
    '保持相同的画幅比例',
    '这张草图宽一千二百八十，高九百六十。点画质与比例。',
    '选横向四比三。原来是自适应，也可以不改，直接点下一步。',
  ],
  [
    '播放台灯样片',
    '确认仍在演练，再点生成。这里回放固定样片。',
    '写不同的提示词也不能用这张样片判断效果。普通画布生成前先核对费用。',
  ],
  [
    '对照倾角、质感和投影',
    '把两张图放到相同尺寸。先比灯罩下沿的倾角，再看底座的高度。',
    '灯罩左侧有金属高光。底座反光更散。最后看桌上的光斑和右后的阴影。',
  ],
  [
    '从同一张草图再接一条线',
    '想试另一种材质，先把成图拖开一点，给下一条线腾出空间。',
    '回到原草图，点右侧加号，再选图片。给新方案换一种材质，保留相同视角。',
  ],
  [
    '在原图上打开画板',
    '做独立素材时，选草图，点上方的画板。确认模型支持透明。',
    '整张重画、没有可见蒙版时，检查透明背景。台灯要保留桌面，这里关掉。',
  ],
  [
    '关掉画板，再接着画',
    '用箭头标出要核对的位置。关闭，再打开同一节点的画板。',
    '标记还在。草稿只在本页临时保留，刷新后会丢失。要留图，可以点加入画布。',
  ],
  [
    '保留原稿和选定的方案',
    '回到跟练面板，点完成。画布上保留原稿、样片和另一条待试的分支。',
    '交稿前核对倾角、材质与桌面光影。再确认交付的是选定的那一版。',
  ],
];
const memos = [
  ['构图练习', '先画轮廓，分清灯罩、灯柱和底座。', '再把课堂预置的草图接到下游图片，查看光影样片。'],
  ['一张图，三个比例', '灯罩向右下方倾斜。', '灯柱靠近画面中线。', '底座是有厚度的椭圆。'],
  ['先选画幅，再画第一笔', '空白处右键 → 画板', '画幅选 4:3，画笔选黑色，参考线选网格。'],
  ['电脑与触屏', '鼠标画线时按住 Shift，可以拉直这一笔。', '触屏上可找「手指绘画」。本片在电脑上操作。'],
  ['两份线稿', '刚才的白纸练习没有加入画布。', '现在出现的是课程自带的参考图，宽 1280，高 960。'],
  ['先确认方向', '起点是草图的右侧加号。', '新建「图片」后，看连线和上游缩略图。'],
  [
    '按部件分配材质',
    '保留灯罩倾角和底座比例。',
    '灯罩用香槟金拉丝金属，底座用深灰石材。',
    '胡桃木书桌，灯下透出暖光。',
  ],
  ['检查上游参考', '预置的台灯草图应该出现在输入框上方。', '写新方案时，先确认输入的是哪一张图。'],
  [
    '1280 × 960  =  4:3',
    '横图选 4:3。3:4 是竖图。',
    '本例选定比例后会自动进入下一步。也可以保留「自适应」，点「下一步」。',
  ],
  ['本机演练  ·  预置样片', '本片没有发起实际生成。', '演练不能用来比较提示词、模型速度或费用。'],
  ['结构与光线分开查', '检查灯罩下沿、灯柱连接点和底座。', '检查金属高光、石材质感与暖光照到的地方。'],
  [
    '保留原稿，增加分支',
    '先拖开右侧成图。',
    '从草图的右侧加号接出新图片。',
    '下一版可以试奶白烤漆。本片只演示连线。',
  ],
  [
    '换成独立素材时',
    '先确认模型支持，选择「整张重画」，检查是否有可见蒙版。',
    '本例保留桌面，关闭「透明背景」。',
  ],
  [
    '短暂关掉可以接着改',
    '在同一页、同一张图上重开画板。',
    '笔迹和图层临时留在内存里。请勿依赖刷新或跨设备恢复。',
  ],
  ['这次画布上有什么', '原始草图、演练样片。', '还有一份接好了线、尚未生成的新方案。'],
];
// All controls and gestures below are the actual local app. Editorial notes
// cover the old course directory and claims about guarantees and timings.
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
#lesson-info:empty::after{content:"01   一张台灯草图，两种任务"}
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
        ([2, 4, 7, 9, 10, 12, 13, 14, 15].includes(i + 1)
          ? current + ' .tutorial-current-card > :not(.tutorial-current-meta){display:none!important}'
          : '')
      );
    })
    .join('\n') +
  `
#study-sheet {
 position:fixed;pointer-events:none;
 top:119px;left:86px;z-index:2147483500;
 width:1018px;padding:30px 34px 23px;overflow:hidden;box-sizing:border-box;
 color:#f0f2f4;text-align:left;display:none;background:#21242afc;
 border:1px solid #ffffff26;border-radius:26px;
 box-shadow:0 20px 85px #0006;font:500 18px/1.5 "PingFang SC",sans-serif;
}
#study-sheet[data-phase] {display:block}
body:has(#study-sheet[data-phase]) :is(.react-flow__viewport,.node-prompt-box) {opacity:0!important}
#study-sheet .bar {display:flex;justify-content:space-between;align-items:center;}
#study-sheet .bar b {font-size:29px;font-weight:640;letter-spacing:-.5px;}
#study-sheet .bar span{font-size:17px;color:#c2c7ce}
#study-sheet .pair {display:grid;grid-template-columns:1fr 1fr;gap:15px;margin-top:22px;}
#study-sheet .sample {position:relative;overflow:hidden;margin:0;border-radius:14px;}
#study-sheet .sample img {display:block;width:100%;height:auto;}
#study-sheet .legend {display:flex;justify-content:space-between;align-items:center;color:#eff0f3;margin-top:15px;font-size:18px}
#study-sheet .legend span:last-child {color:#b6bbc1;font-size:16px}
#study-sheet .zone {position:absolute;box-sizing:border-box;border-radius:8px;border:3px solid #ffb637;box-shadow:0 0 0 1px #53331342,0 0 0 700px #07101f19;opacity:0;transition:opacity .28s}
#study-sheet .zone.top {left:40%;top:8%;width:22%;height:11%;}
#study-sheet .zone.foot {left:35%;top:74%;width:27%;height:17%}
#study-sheet .zone.lower {left:34%;top:44%;width:30%;height:14%;transform:rotate(10deg)}
#study-sheet .zone.detail {left:44%;top:71%;width:13%;height:13%;border-radius:50%}
#study-sheet .zone.light {left:41%;top:15%;width:10%;height:30%;transform:rotate(13deg)}
#study-sheet .zone.glow {left:33%;top:83%;width:38%;height:16%;border-radius:50%}
#study-sheet[data-focus=top] .zone.top,#study-sheet[data-focus=foot] .zone.foot,#study-sheet[data-focus=detail] .zone.detail,#study-sheet[data-focus=lower] .zone.lower,#study-sheet[data-focus=light] .sample:last-child .zone.light,#study-sheet[data-focus=glow] .sample:last-child .zone.glow{opacity:1}
#study-sheet[data-phase="end"]{left:259px;}
#film-tips{position:fixed;top:110px;left:159px;z-index:2147483504;pointer-events:none;width:225px;display:none;font:550 18px/1.9 "PingFang SC",sans-serif;white-space:pre-wrap;padding:16px 20px;color:#f4f5f7;background:#181b21f6;border:1px solid #fff2;box-shadow:0 10px 20px #171a2044;border-radius:15px}
#film-tips:not(:empty) {display:block}
#film-tips:before{content:"录屏笔记";font-size:14px;color:#ffdb76;display:block;margin-bottom:2px;letter-spacing:1px}
#tutorial-point {opacity:0}
#tutorial-point.is-shown {opacity:1}
`;
const setup = async () => {
  await page.evaluate(async () => {
    const wrap = document.createElement('div');
    wrap.id = 'study-sheet';
    wrap.innerHTML =
      '<div class="bar"><b></b><span>课程样片　/　1280 × 960</span></div><div class="pair"></div><div class="legend"><span></span><span>画幅   4:3</span></div>';
    const duo = wrap.querySelector('.pair');
    for (const slug of ['sketch', 'render']) {
      const sample = document.createElement('div');
      sample.className = 'sample';
      const img = new Image();
      img.src = '/tutorial/lesson07-' + slug + '.jpg';
      await img.decode();
      if (img.naturalWidth !== 1280 || img.naturalHeight !== 960) throw Error('预置图尺寸有变化');
      sample.append(img);
      for (const part of ['top', 'foot', 'lower', 'light', 'glow', 'detail']) {
        const ring = document.createElement('i');
        ring.className = 'zone ' + part;
        sample.append(ring);
      }
      duo.append(sample);
    }
    const hints = document.createElement('div');
    hints.id = 'film-tips';
    document.body.append(wrap, hints);
  });
};
const sheet = async (phase = '', title = '', sub = '') => {
  await q('#study-sheet').evaluate(
    (el, [phase, title, sub]) => {
      document.querySelector('#tutorial-point')?.classList.toggle('is-shown', !phase);
      if (phase) el.dataset.phase = phase;
      else delete el.dataset.phase;
      el.dataset.focus = '';
      el.querySelector('b').textContent = title;
      el.querySelector('.legend span').textContent = sub;
    },
    [phase, title, sub]
  );
};
const focus = (part) => q('#study-sheet').evaluate((el, n) => (el.dataset.focus = n), part);
const hint = (text = '') => q('#film-tips').evaluate((el, t) => (el.textContent = t), text);

const q = (s) => page.locator(s);
const exact = (name, root = page) => root.getByRole('button', { name, exact: true });
const guide = q('.tutorial-panel'),
  panel = q('.board-backdrop'),
  next = q('.tutorial-foot button').last();
const counter = q('.tutorial-step-counter');
const step = (n) => counter.filter({ hasText: n + ' / 15' }).waitFor({ timeout: 6700 });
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
const draw = async (points, asLine = false) => {
  const area = await panel.locator('.board-canvas').boundingBox();
  const coords = ([x, y]) => [
    area.x + area.width / 2 + ((x - 300) * area.height) / 450,
    area.y + (y * area.height) / 450,
  ];
  await page.mouse.move(...coords(points[0]), { steps: check ? 1 : 7 });
  await page.mouse.down();
  if (asLine) await page.keyboard.down('Shift');
  for (const c of points.slice(1)) {
    await page.mouse.move(...coords(c), { steps: points.length === 2 ? (check ? 2 : 20) : 1 });
    if (!check && points.length > 2) await sleep(14);
  }
  await page.mouse.up();
  if (asLine) await page.keyboard.up('Shift');
  await wait(110);
};
const stroke = (x, y, u, v) =>
  draw([
    [x, y],
    [u, v],
  ]);
const ellipse = (x, y, w, h, slope = 0, base = false) =>
  draw(
    Array.from({ length: base ? 27 : 43 }, (_, i) => {
      const angle = (Math.PI * i) / (base ? 26 : 21);
      const x2 = w * Math.cos(angle);
      return [x + x2, y + h * Math.sin(angle) + x2 * slope];
    })
  );
const tool = (t) => exact(t, panel);
const leave = async () => {
  await point(tool('关闭'));
  await panel.waitFor({ state: 'hidden' });
  await sleep(340);
};
const settings = async () => {
  console.log(
    'blank board',
    await panel.evaluate((b) => [
      b.querySelector('.board-ratios .is-active')?.innerText,
      b.querySelector('.board-size-range')?.value,
      b.querySelector('.board-zoom')?.innerText,
      b.querySelector('.board-canvas')?.getBoundingClientRect(),
    ])
  );
  await point(tool('黑色'));
  const penSize = panel.locator('.board-size-range').first();
  await penSize.press('Home');
  for (let n = 0; n < 4; n++) await penSize.press('ArrowRight');
  console.log('pen', await penSize.inputValue());
  await point(panel.locator('.board-guides').getByText('网格', { exact: true }));
};
const top = async () => {
  await ellipse(306, 60, 51, 9, 0.13);
  await stroke(255, 53, 218, 218);
  await stroke(357, 67, 367, 245);
  await ellipse(292, 231, 74, 14, 0.18);
};
const stand = async () => {
  await draw(
    [
      [293, 219],
      [295, 362],
    ],
    true
  );
  await draw(
    [
      [310, 249],
      [309, 361],
    ],
    true
  );
  await draw([
    [293, 219],
    [296, 221],
    [300, 225],
    [305, 231],
    [308, 236],
    [310, 249],
  ]);
  await ellipse(291, 365, 63, 18);
  await stroke(228, 365, 228, 381);
  await stroke(354, 365, 354, 381);
  await ellipse(291, 381, 63, 18, 0, true);
};
async function snap(tag, full = false) {
  if (!check) return;
  await sleep(110);
  const txt = await q('body').innerText();
  const buttons = await q('button:visible').evaluateAll((bs) =>
    bs.map((e) => e.getAttribute('aria-label') || e.title || e.textContent).filter(Boolean)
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
  posterAt: (cs) => cs[0].seconds + 3.5,
});
// Move only on the blank canvas or a verified node. The local fixtures
// contain no personal work. Never use a recording where the drill is off.
const blankArea = async (x = 1082, y = 154, right = false) => {
  const isFree = await page.evaluate(
    ([x, y]) => !!document.elementFromPoint(x, y)?.closest('.react-flow__pane'),
    [x, y]
  );
  if (!isFree) throw Error('请重新检查空白落点 ' + x + ',' + y);
  await page.mouse.move(x, y, { steps: 10 });
  await page.mouse.click(x, y, { button: right ? 'right' : 'left' });
};
const original = q('.react-flow__node')
  .filter({ has: q('img[src*="lesson07-sketch"]') })
  .first();
const sample = q('.react-flow__node')
  .filter({ has: q('img[src*="lesson07-render"]') })
  .first();
const nodes = q('.react-flow__node');
const newImage = () => q('.node-add-pick-item').filter({ hasText: '图片' }).first();
const add = async () => {
  await point(original, false);
  await sleep(250);
  await point(original.locator('.node-add-wrap.right .node-add-btn'));
};
const picker = q('button[title="画质与比例"]').last();
const ref = page.getByTitle('插入 @手绘草图 · 极简台灯 引用').last();
const run = q('[data-tutorial-target=run-btn]').last();
const alpha = panel.locator('[aria-label="透明背景"]');
async function moveNode(n, dx, dy) {
  const c = await n.boundingBox();
  assert.ok(c);
  await page.mouse.move(c.x + c.width / 2, c.y + 28, { steps: 12 });
  await page.mouse.down();
  await page.mouse.move(c.x + c.width / 2 + dx, c.y + 28 + dy, { steps: 25 });
  await page.mouse.up();
  await sleep(360);
  const moved = await n.boundingBox();
  assert.ok(Math.abs(moved.x - c.x - dx) < 30, '拖开分支');
  await blankArea();
  await sleep(240);
}
const moveTo = async (el, x, y) => {
  const rect = await el.boundingBox();
  await page.mouse.move(rect.x + x * rect.width, rect.y + y * rect.height, { steps: check ? 2 : 24 });
};
async function editOriginal() {
  await point(original);
  await point(q('button[aria-label="画板"]').first());
  await panel.waitFor();
  await panel.locator('.board-zoom').waitFor();
  await sleep(400);
}
async function redPixels() {
  return panel.locator('.board-canvas').evaluate((c) => {
    const buf = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    let n = 0;
    for (let i = 0; i < buf.length; i += 4)
      if (buf[i] > 170 && buf[i + 1] < 120 && buf[i + 2] < 120 && buf[i + 3] > 220) n++;
    return n;
  });
}
// Begin each chapter on the first frame of its own visible title. The capture
// stream trails the DOM clock slightly, especially when a board opens or closes.
async function calibrate(base) {
  const chapters = JSON.parse(await readFile(base + '.json', 'utf8'));
  const subtitles = (await readFile(base + '.zh-CN.vtt', 'utf8')).trim().split('\n\n');
  await writeFile(dir + 'clock.json', JSON.stringify(chapters, null, 2));
  assert.equal(chapters.length, 15);
  assert.equal(subtitles.length, 31);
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
    { maxBuffer: 80e6 }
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
  // Leave the prompt panel, ratio controls and board toolbar unobscured.
  const vtt =
    subtitles
      .map((cue, i) => {
        if (!i) return cue;
        const n = Math.ceil(i / 2);
        const settings = [3, 4].includes(n)
          ? 'line:71% position:61% size:76%'
          : [13, 14].includes(n)
            ? 'line:71% position:51% size:92%'
            : [8, 9, 10].includes(n)
              ? 'line:12% position:38% size:73%'
              : n === 15
                ? 'line:76% position:50% size:95%'
                : 'line:74% position:38% size:73%';
        // Native Chinese captions can clip at the end of a long unbroken
        // line. Keep the spoken cue intact, with a break at a clause boundary.
        const [timing, text] = cue.split('\n');
        const wide = [3, 4, 13, 14, 15].includes(n);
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

const remember = [];
try {
  await page.goto(origin.slice(0, -1) + lesson.path);
  await guide.waitFor();
  await step(1);
  await setup();
  await sheet('start', '用线条定造型，用光影看材质', '台灯设计练习　　预置草图　→　预置样片');
  await start({ labelStyle: style });
  await line(0, 1, async () => {
    await snap('intro');
  });
  await line(0, 2, async () => {
    await wait(4200);
    await point(next);
    await step(2);
  });
  await line(1, 1, async () => {
    await sheet('angles', '沿灯罩上沿看倾角', '同一画幅　·　沿上沿和底座找对应位置');
    await focus('top');
    await snap('angles');
    await wait(3100);
    await focus('foot');
  });
  await line(1, 2, async () => {
    await wait(3250);
    await sheet();
    await point(next);
    await step(3);
    await snap('three');
  });
  await line(2, 1, async () => {
    await collapse();
    await blankArea(635, 273, true);
    await snap('rc');
    await wait(1200);
    await point(page.getByText('画板', { exact: true }).first());
    await panel.waitFor();
    await panel.locator('.board-zoom').waitFor();
    await sleep(290);
    await snap('blank');
  });
  await line(2, 2, async () => {
    await hint('空白画板   4:3\n画笔   黑色\n参考线   网格');
    assert.equal(await panel.locator('.board-ratios .is-active').innerText(), '4:3');
    await settings();
    await snap('grid');
    await top();
    await snap('shade');
  });
  await line(3, 1, async () => {
    await hint('电脑   /   画笔\n画线时按住 Shift\n再松开鼠标');
    await stand();
    assert.equal(await panel.locator('.board-ratios button:disabled').count(), 5);
    await snap('outline');
  });
  await line(3, 2, async () => {
    await hint('触屏可找\n「手指绘画」\n\n这次只练习起稿\n不把它加入画布');
    await point(panel.locator('.board-guides').getByText('无', { exact: true }));
    await snap('plain');
    await wait(2000);
    await point(tool('加入画布'), false);
    await wait(1150);
    await hint();
    await leave();
    await resume();
    await point(next);
    await step(4);
    await snap('four');
  });
  await line(4, 1, async () => {
    await point(next);
    await step(5);
    await original.waitFor();
    await sleep(600);
    await snap('inserted');
    assert.equal(await nodes.count(), 1);
    const img = original.locator('.image-frame img').first();
    const file = await img.evaluate((i) => [i.naturalWidth, i.naturalHeight]);
    assert.deepEqual(file, [1280, 960]);
    await moveTo(img, 0.52, 0.24);
  });
  await line(4, 2, async () => {
    await moveTo(original.locator('.image-frame img').first(), 0.51, 0.79);
    await wait(3640);
    await point(next);
    await step(6);
    await sleep(520);
    await snap('six');
  });
  await line(5, 1, async () => {
    await wait(1350);
    await add();
    await snap('add');
  });
  await line(5, 2, async () => {
    await point(newImage());
    await step(7);
    await sleep(720);
    await point(ref, false);
    await snap('ref');
    assert.equal(await nodes.count(), 2);
  });
  await line(6, 1, async () => {
    await sheet('prompt', '先保留轮廓，再指定部件材质', '灯罩　香槟金拉丝金属　　　　底座　深灰哑光石材');
    await focus('lower');
    await wait(2650);
    await focus('foot');
    await snap('materials');
  });
  await line(6, 2, async () => {
    await focus('light');
    await wait(2660);
    await focus('glow');
    await wait(1620);
    await point(next);
    await step(8);
    await sheet();
    await sleep(430);
  });
  await line(7, 1, async () => {
    await point(ref, false);
    await wait(2370);
    await snap('input');
    await point(guide.locator('button').filter({ hasText: '一键填入示例' }));
    await step(9);
    await sleep(500);
  });
  await line(7, 2, async () => {
    const prompt = q('[data-tutorial-target=prompt-input]').last();
    await moveTo(prompt, 0.2, 0.24);
    await wait(1320);
    await moveTo(prompt, 0.67, 0.5);
    assert.ok(
      await prompt.evaluate(
        (el, text) =>
          [...el.querySelectorAll('textarea')].some((t) => t.value.includes(text)) ||
          el.textContent.includes(text),
        lesson.steps[7].prompt
      )
    );
    await snap('filled');
  });
  await line(8, 1, async () => {
    await point(picker, false);
    await wait(1900);
    assert.match(await picker.innerText(), /自适应/);
    await point(picker);
    await snap('ratios');
  });
  await line(8, 2, async () => {
    await point(q('.ratio-grid').getByText('4:3', { exact: true }).first());
    await step(10);
    await sleep(540);
    await snap('changed');
    if (await q('.ratio-grid').isVisible()) await page.keyboard.press('Escape');
    assert.match(await picker.innerText(), /4:3/);
    await point(picker, false);
    await snap('ready');
  });
  await line(9, 1, async () => {
    assert.match(
      await guide.locator('.tutorial-mode-segment :is([aria-pressed=true],[aria-selected=true])').innerText(),
      /演练/
    );
    await point(guide.locator('.tutorial-mode-segment').getByText(/演练/).last(), false);
    await wait(600);
    await point(run);
    await snap('run');
    await step(11);
    await sample.waitFor();
    await sleep(290);
  });
  await line(9, 2, async () => {
    await blankArea();
    await sleep(320);
    await snap('render');
    const rendered = sample.locator('.image-frame img').first();
    await rendered.evaluate((i) => i.decode());
    assert.deepEqual(await rendered.evaluate((i) => [i.naturalWidth, i.naturalHeight]), [1280, 960]);
    await moveTo(rendered, 0.46, 0.27);
    await wait(920);
    await moveTo(rendered, 0.5, 0.82);
  });
  await line(10, 1, async () => {
    await sheet('compare', '原稿与样片，逐项核对', '先查灯罩下沿，再看底座的轮廓');
    await focus('lower');
    await snap('angle-review');
    await wait(3500);
    await focus('foot');
  });
  await line(10, 2, async () => {
    await sheet(
      'compare',
      '先看灯罩高光，再看落在桌上的光',
      '金属高光　/　石材表面　/　桌面暖光　/　后方阴影'
    );
    await focus('light');
    await wait(2420);
    await focus('foot');
    await wait(1690);
    await focus('glow');
    await snap('glow');
    await wait(1770);
    await point(next);
    await step(12);
    await sheet();
  });
  await line(11, 1, async () => {
    await wait(900);
    await moveNode(sample, 214, -123);
    await snap('lift');
  });
  await line(11, 2, async () => {
    await add();
    await point(newImage());
    await sleep(540);
    await point(ref, false);
    await snap('branch');
    assert.equal(await nodes.count(), 3);
    await moveNode(nodes.last(), 215, 158);
    await snap('two-branches');
    await wait(600);
    await point(next);
    await step(13);
  });
  await line(12, 1, async () => {
    await collapse();
    await editOriginal();
    await snap('edit');
    await point(panel.locator('.mp-trigger'), false);
  });
  await line(12, 2, async () => {
    await hint('独立图案可选透明底\n台灯示例保留桌面\n\n只检查选项\n不在画板里生成');
    await point(tool('整张重画'), false);
    await wait(1100);
    await point(alpha);
    await sleep(220);
    await snap('toggle');
    assert.equal(await alpha.getAttribute('aria-checked'), 'true');
    await wait(1760);
    await point(alpha);
    assert.equal(await alpha.getAttribute('aria-checked'), 'false');
    await hint();
  });
  await line(13, 1, async () => {
    await point(tool('箭头'));
    await stroke(469, 204, 379, 241);
    await page.mouse.move(1240, 230, { steps: 7 });
    await sleep(200);
    await snap('marked');
    remember.push(await redPixels());
    await leave();
    await editOriginal();
    await page.mouse.move(1240, 230, { steps: 7 });
    await sleep(200);
    await snap('reload');
    remember.push(await redPixels());
    console.log('red ink', remember);
    assert.ok(remember[0] > 100);
    assert.equal(remember[0], remember[1]);
  });
  await line(13, 2, async () => {
    await hint('当前页临时保留\n刷新后会丢失\n\n「加入画布」\n保留合成图');
    await point(tool('加入画布'), false);
    await wait(2440);
    await hint();
    await leave();
    await resume();
    await point(next);
    await step(14);
    await snap('fourteen');
    await wait(490);
    await point(next);
    await step(15);
    await snap('finish');
  });
  await line(14, 1, async () => {
    await point(next);
    await guide.waitFor({ state: 'hidden' });
    await blankArea();
    await sleep(430);
    await point(page.getByRole('button', { name: /全局视图/ }));
    await sleep(980);
    await snap('all');
    assert.equal(await nodes.count(), 3);
    assert.equal(await q('.react-flow__edge:not([data-probe])').count(), 2);
  });
  await line(14, 2, async () => {
    await sheet('end', '交付前，再对一遍原稿', '倾角与比例　　材质与光线　　选定版本');
    await snap('last');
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
  console.log('board status', await panel.count(), 'jobs', jobs, 'errors', errors);
  throw e;
} finally {
  close();
  await writeFile(
    dir + (check ? 'check' : 'film') + '.json',
    JSON.stringify({ notes, jobs, errors, remote, requests, routes, remember, talk }, null, 2)
  );
  await b.close();
  await server.close();
}
