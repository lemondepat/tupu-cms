// Run the actual Tupu practice overlay in a separate Vite server, with an in-memory
// mock for every API and no external network or active socket. --check tests the
// flow, --stage records a review copy in .local/frames-film, no flag replaces the film.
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

await mkdir('.local/frames-film', { recursive: true });
const catalog = JSON.parse(await readFile('public/learn/catalog.json'));
const lesson = catalog.find((l) => l.id === 'basics-video-frames');
if (lesson?.steps.length !== 15 || lesson.steps.some((s) => !s.audio || !existsSync('public' + s.audio))) {
  throw Error('咖啡杯首尾帧演练需要 15 段本地讲解。');
}
// A separate Vite instance and a clean profile ensure only the practice fixture can run.
const root = resolve('../tupu');
const server = await createServer({
  root,
  cacheDir: resolve('.local/frames-film/cache'),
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

// The standard layer-split fixture only contains image models. Expose one video
// option so the tutorial's pre-generated drill can be used without any AI requests.
const model = {
  id: 'doubao-seedance-2-5-260628',
  maker: '字节跳动',
  provider: 'volcengine',
  output: 'video',
  inputs: ['text', 'image', 'video', 'audio'],
  label: 'Seedance 2.5',
  featured: true,
  status: 'enabled',
  limits: {
    durations: [5, 10, 15, 30],
    durationRange: { min: 4, max: 30 },
    resolutions: ['480p', '720p', '1080p', '4k'],
    ratios: ['16:9', '9:16', '1:1', '4:3', '3:4', '21:9'],
    maxInputImages: 30,
    maxInputVideos: 10,
    maxRefVideoSeconds: 30,
    maxInputAudios: 10,
    refAudioSeconds: { min: 2, max: 30, total: 30 },
    videoEdit: true,
    frameImages: true,
  },
  audioOptional: true,
  pricing: { yuanPerSecond: 0, silentYuanPerSecondByRes: { '480p': 0, '720p': 0, '1080p': 0, '4k': 0 } },
};

await page.route('**/api/models*', (r) => r.fulfill({ json: { models: [model] } }));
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
const dir = '.local/frames-film/';

// The editorial notes distinguish the sample clip from a live model run.
const talk = [
  [
    '晨光咖啡，五秒推近',
    '给咖啡馆做一条五秒短片。先看窗边的光，再靠近杯口。',
    '这段是课程样片。留意右边的杯把，镜头推进时它一直在。',
  ],
  [
    '从三个时刻看连续性',
    '把样片停在开头、两秒半和片尾。杯子渐渐变大，靠近画面中央。',
    '再看蒸汽。起初不明显，后来升到画面上沿。中间也要回放检查。',
  ],
  [
    '画两张图，定起点和落点',
    '只写一句推近，最后杯子有多大呢？用这两张参考图说清楚。',
    '左图留出窗边的空间。右图收紧构图，杯把依然朝右。',
  ],
  [
    '一张起步，两张定方向',
    '本例只接图片。接一张做首帧，接两张按顺序做首帧和尾帧。',
    '接到第三张就成了多图参考。想控制落点，先保留两张。',
  ],
  [
    '看图，先分清远近',
    '回到跟练画布。上面这张广角，光影占的面积大，适合开场。',
    '下面这张特写能看清杯口。先从广角接线，别颠倒顺序。',
  ],
  [
    '从首帧点出视频',
    '移到上面的广角图，点右边的加号，打开新节点菜单。',
    '选择视频。看右侧新建的节点，第一张图已经接进去了。',
  ],
  [
    '拖到同一个视频节点',
    '这次按住下图右边的加号，拖到刚才那个视频节点左侧再松开。',
    '两条线汇到一起。选中视频，看输入栏，广角在前，特写在后。',
  ],
  [
    '镜头怎么走，画面哪里动',
    '给镜头一个方向和速度。沿着弧线缓慢推近，让杯子留在桌面。',
    '再给画面一点动静。杯口冒热气，晨光在桌面上缓缓流动。',
  ],
  [
    '把运镜写进提示词',
    '点跟练面板里的一键填入示例提示词，确认文字进了视频输入框。',
    '示例里写了环绕。回看时，注意分辨视角的变化和向前的推进。',
  ],
  [
    '选 720p，五秒无声',
    '打开清晰度，选七二零。我们先看镜头，把声音切到无声。',
    '画幅保持横版。点时长，输入五秒，回车，再核对一遍。',
  ],
  [
    '只跑演练，取回样片',
    '先看右上角，确认选中演练，零金币。这个模式用的是预置样片。',
    '点生成，等视频出现。这里改了参数，也不会重新拍一条。',
  ],
  [
    '全屏回看，盯住杯把',
    '收起跟练面板，移到视频上，点全屏查看，播放这五秒。',
    '杯把始终在右侧，视角略有变化，最明显的是推近。',
  ],
  [
    '对比前，先认清当前图',
    '打开上游对比，选尾帧。左侧是尾帧参考，右侧标着当前。',
    '移动分隔线。这里的当前显示开头封面，别拿它判断结尾。',
  ],
  [
    '接下一镜，先找实际尾帧',
    '回到画布，选中视频，打开提取帧，再选尾帧。',
    '接下一镜时，可以用最后能解码的画面起稿。本次点取消。',
  ],
  [
    '换成自己的产品',
    '换成自己的产品，先试一次从远到近，保持标志的方向一致。',
    '回看开头、中段、结尾。检查形状、光线，再决定这一镜能不能用。',
  ],
];
const memos = [
  [
    '晨光咖啡　/　横版短片',
    '让观众先看到窗光，最后看清杯口。',
    '录屏用课程预置样片，本机演练不提交生成任务。',
  ],
  [
    '看一遍完整运动，再停三次。',
    '片头　窗边广角\n中段　杯子靠近中央\n片尾　蒸汽升至画面上沿',
    '留心杯把有没有突然变形。',
  ],
  ['两张图约定构图方向。', '先对杯把朝向，再对桌面材质和窗光。', '参考图不保证和视频逐像素重合。'],
  [
    '以 Seedance 2.5 为例，仅连接图片。',
    '一张　首帧\n两张　首帧与尾帧\n三张起　多图参考',
    '换模型时，先看它是否支持首尾帧。',
  ],
  ['上图　晨光广角，起点\n下图　环绕特写，目标', '两图都是 1920 × 1080，统一用横版画幅。'],
  ['悬停上图　→　点右侧 ＋\n选择「视频」', '第一次用点击，新建一个已接入首帧的视频节点。'],
  [
    '第二次用拖动，接到现有视频左侧。',
    '看到两个视频节点？回头检查是否又点了一次加号。',
    '选中视频，检查两张输入图的顺序。',
  ],
  ['镜头　沿弧线\n节奏　缓慢推近', '主体　杯口蒸汽上升\n环境　晨光在桌面流动', '把字数留给变化。'],
  ['确认填在视频节点里。', '弧线推近　→　镜头\n蒸汽升腾　→　细节\n晨光流动　→　环境'],
  [
    '本次试镜设置',
    '清晰度　720p\n画幅　16:9\n时长　5 秒\n声音　无声',
    '若仍停在本步，核对参数后点「下一步」。',
  ],
  ['演练　·　0 金币', '先看模式，再点生成。', '固定样片用来熟悉流程，不能据此评估参数效果或实战价格。'],
  ['回放时分三次看', '杯把　位置、形状\n镜头　景别和角度\n蒸汽　上升是否连贯', '预置样片约 5 秒，原片无声。'],
  ['上游对比看的是静态图。', '这次「当前」用了开头封面。检查结尾要回到视频。'],
  ['提取帧　→　尾帧', '接力镜头可取上段最后可解码画面，作为下段开头。', '本次只看选项，取消退出。'],
  [
    '换一个自己的产品试试。',
    '两张图定远近，一句话说明怎么动。',
    '交付前完整回放，留意标志、轮廓和光线有没有跳变。',
  ],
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
#lesson-info:empty::after{content:"01   晨光咖啡，五秒推近"}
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
#study-sheet {
 position:fixed;pointer-events:none;top:151px;left:88px;z-index:2147483500;
 width:1018px;padding:30px 34px 26px;overflow:hidden;box-sizing:border-box;
 color:#f0f2f4;text-align:left;display:none;background:#21242afc;
 border:1px solid #ffffff26;border-radius:26px;
 box-shadow:0 20px 85px #0006;font:500 18px/1.5 "PingFang SC",sans-serif;
}
#study-sheet[data-phase] {display:block}
body:has(#study-sheet[data-phase]) :is(.react-flow__viewport,.react-flow canvas,.node-prompt-box,.tutorial-spotlight-layer) {opacity:0!important}
#study-sheet .bar {display:flex;justify-content:space-between;align-items:center;}
#study-sheet .bar b {font-size:29px;font-weight:640;letter-spacing:-.5px;}
#study-sheet .bar span{font-size:17px;color:#c2c7ce}
#study-sheet :is(.clip,.pair,.strip) {display:none;gap:15px;margin-top:22px}
#study-sheet[data-phase=clip]{left:193px;top:91px;width:812px;padding:20px 27px}
#study-sheet[data-phase=clip] .clip {display:block;width:100%;border-radius:12px;margin-top:12px}
#study-sheet[data-phase=pair] .pair {display:grid;grid-template-columns:1fr 1fr}
#study-sheet:is([data-phase=strip],[data-phase=end]) .strip {display:grid;grid-template-columns:repeat(3,1fr)}
#study-sheet[data-phase=end]{left:259px;top:214px}
#study-sheet .sample {position:relative;overflow:hidden;margin:0}
#study-sheet .sample :is(img,canvas){display:block;width:100%;height:auto;border-radius:14px}
#study-sheet .sample figcaption {display:flex;justify-content:space-between;align-items:center;margin-top:15px;font-size:18px}
#study-sheet .sample figcaption span {color:#acb5c1;font-size:16px}
#study-sheet .sample i {position:absolute;box-sizing:border-box;border-radius:50%;
 border:3px solid #ffcb5f;box-shadow:0 0 0 1px #53331342;opacity:0;transition:opacity .2s}
#study-sheet .pair .sample:first-child i {left:38%;top:55%;width:9%;aspect-ratio:1}
#study-sheet .pair .sample:last-child i {left:58%;top:39%;width:16%;aspect-ratio:1}
#study-sheet[data-focus=handle] .pair i {opacity:1}
#study-sheet .strip .sample {transition:opacity .22s}
#study-sheet[data-focus=first] .strip .sample:not(:first-child),
#study-sheet[data-focus=last] .strip .sample:not(:last-child) {opacity:.38}
#study-sheet[data-focus=steam] .strip .sample:last-child i {opacity:1;left:37%;top:1%;width:24%;height:33%;border-radius:12px}
#tutorial-point {opacity:0}
#tutorial-point.is-shown {opacity:1}
`;
// Illustrative stills sample the actual local video. The pair is sourced separately
// from the lesson references. Neither one substitutes for the app's playback.
const setup = async () =>
  page.evaluate(async () => {
    const wrap = document.createElement('div');
    wrap.id = 'study-sheet';
    wrap.innerHTML =
      '<div class="bar"><b></b><span></span></div><video muted playsinline class="clip"></video><div class="strip"></div><div class="pair"></div>';
    const add = (where, media, name, caption) => {
      const sample = document.createElement('figure');
      sample.className = 'sample';
      const info = document.createElement('figcaption'),
        label = document.createElement('span');
      label.textContent = caption;
      info.append(name, label);
      sample.append(media, info, document.createElement('i'));
      wrap.querySelector(where).append(sample);
    };
    for (const slug of ['start', 'end']) {
      const img = new Image();
      img.src = '/tutorial/lesson02-frame-' + slug + '.jpg';
      await img.decode();
      if (img.naturalWidth !== 1920 || img.naturalHeight !== 1080) throw Error('参考图尺寸有变化');
      add(
        '.pair',
        img,
        slug === 'start' ? '01　晨光广角' : '02　环绕特写',
        slug === 'start' ? '首帧参考' : '尾帧参考'
      );
    }
    const v = wrap.querySelector('video');
    v.muted = true;
    const event = (name) =>
      new Promise((done, fail) => {
        v.addEventListener(name, done, { once: true });
        v.onerror = () => fail(Error('样片解码失败'));
      });
    const ready = event('loadeddata');
    v.src = '/tutorial/lesson02-video.mp4';
    await ready;
    if (v.videoWidth !== 1280 || v.videoHeight !== 720 || Math.abs(v.duration - 121 / 24) > 0.001)
      throw Error('预置样片有变化');
    const seek = async (t) => {
      const found = event('seeked');
      v.currentTime = t;
      await found;
    };
    for (const [time, caption] of [
      [0, '窗光'],
      [2.5, '推进'],
      [5, '杯口'],
    ]) {
      await seek(time || 0.005);
      const c = document.createElement('canvas');
      c.width = 1280;
      c.height = 720;
      const ctx = c.getContext('2d');
      for (let tick = 0; tick < 20; tick++) {
        ctx.drawImage(v, 0, 0);
        if (ctx.getImageData(85, 85, 1, 1).data[3] === 255) break;
        if (tick === 19) throw Error('请检查样片截图 ' + time);
        await new Promise((r) => setTimeout(r, 30));
      }
      add('.strip', c, time.toFixed(1) + ' 秒', caption);
    }
    await seek(0);
    document.body.append(wrap);
  });
const sheet = (phase = '', title = '', sub = '') =>
  q('#study-sheet').evaluate(
    (el, [phase, title, sub]) => {
      document.querySelector('#tutorial-point')?.classList.toggle('is-shown', !phase);
      if (phase) el.dataset.phase = phase;
      else delete el.dataset.phase;
      el.dataset.focus = '';
      el.querySelector('b').textContent = title;
      el.querySelector('.bar span').textContent = sub;
    },
    [phase, title, sub]
  );
const focus = (part) => q('#study-sheet').evaluate((el, n) => (el.dataset.focus = n), part);

const q = (s) => page.locator(s);
const exact = (name, root = page) => root.getByRole('button', { name, exact: true });
const guide = q('.tutorial-panel'),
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
const original = q('.react-flow__node')
  .filter({ has: q('img[src*="lesson02-frame-start"]') })
  .first();
const end = q('.react-flow__node')
  .filter({ has: q('img[src*="lesson02-frame-end"]') })
  .first();
const nodes = q('.react-flow__node');
const videoNode = nodes.last();
const newVideo = () => q('.node-add-pick-item').filter({ hasText: '视频' }).first();
const run = q('[data-tutorial-target=run-btn]').last();
const input = q('[data-tutorial-target=prompt-input]').last();
const plus = (node) => node.locator('.node-add-wrap.right .node-add-btn');
const center = async (loc) => {
  const box = await loc.boundingBox();
  assert.ok(box);
  return [box.x + box.width / 2, box.y + box.height / 2];
};
const drag = async (from, to) => {
  const [x, y] = await center(from),
    [u, v] = await center(to);
  await page.mouse.move(x, y, { steps: check ? 2 : 13 });
  await wait(240);
  await page.mouse.down();
  await page.mouse.move(u, v, { steps: check ? 18 : 49 });
  await wait(210);
  await page.mouse.up();
};

// Begin each chapter on the first frame of its own visible title. The capture
// stream trails the DOM clock slightly, especially when a window opens or closes.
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
  // Leave the prompt panel, ratio controls and frame controls unobscured.
  const vtt =
    subtitles
      .map((cue, i) => {
        if (!i) return cue;
        const n = Math.ceil(i / 2);
        // Cue 25 opens the top-right comparison picker. Cue 27 opens a tall
        // extraction window with mode buttons above its preview.
        const settings =
          i === 25
            ? 'line:24% position:50% size:93%'
            : i === 27
              ? 'line:73% position:50% size:93%'
              : [9, 10, 11].includes(n)
                ? 'line:12% position:38% size:73%'
                : [12, 13, 14].includes(n)
                  ? 'line:12% position:50% size:93%'
                  : n === 15
                    ? 'line:76% position:50% size:95%'
                    : 'line:78% position:38% size:73%';
        // Native Chinese captions can clip at the end of a long unbroken
        // line. Keep the spoken cue intact, with a break at a clause boundary.
        const [timing, text] = cue.split('\n');
        const wide = [12, 13, 14, 15].includes(n);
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
const advance = async (n) => {
  await point(next);
  await step(n);
  await sleep(n === 5 ? 680 : 245);
  await snap('step' + n);
};
const drift = async (x, y, n = 26) => page.mouse.move(x, y, { steps: check ? 2 : n });
const vid = videoNode.locator('video');
const full = async () => {
  await collapse();
  await point(vid, false);
  await sleep(300);
  await point(exact('全屏查看', videoNode));
  await sleep(690);
  assert.equal(await q('video').count(), 2);
  return q('video').last();
};
const exitHistory = async (n) => {
  await page.keyboard.press('Escape');
  await sleep(440);
  if ((await q('video').count()) > 1) {
    await page.keyboard.press('Escape');
    await sleep(410);
  }
  assert.equal(await q('video').count(), 1);
  await resume();
  await advance(n);
};
const edgeCount = () => q('.react-flow__edge:not([data-probe])').count();
try {
  await page.goto(origin.slice(0, -1) + lesson.path);
  await guide.waitFor();
  await step(1);
  await setup();
  await sheet('clip', '晨光咖啡　/　五秒推近', '课程样片　·　1280 × 720　·　无声');
  await start({ labelStyle: style });
  const sample = q('#study-sheet video');
  await line(0, 1, async () => {
    await sample.evaluate((v) => v.play());
    await snap('intro');
  });
  await line(0, 2, async () => {
    await sample.evaluate((v) => {
      v.currentTime = 0;
      return v.play();
    });
    await wait(5330);
    await advance(2);
    await sample.evaluate((v) => v.remove());
  });
  await line(1, 1, async () => {
    await sheet('strip', '杯子从偏左移向中央', '预置样片截帧　·　24 帧 / 秒');
    await focus('first');
    await wait(2150);
    await focus('');
    await snap('strip');
    await wait(1550);
    await focus('last');
  });
  await line(1, 2, async () => {
    await focus('');
    await wait(1750);
    await focus('steam');
    await snap('steam');
    await wait(3000);
    await advance(3);
  });
  await line(2, 1, async () => {
    await sheet('pair', '把远近关系画给镜头看', '参考图　·　1920 × 1080');
    await snap('duo');
  });
  await line(2, 2, async () => {
    await wait(2890);
    await focus('handle');
    await snap('handle');
    await wait(2350);
    await advance(4);
  });
  await line(3, 1, async () => {
    await sheet('pair', '只接图片时，按顺序认首尾帧', '本例　/　Seedance 2.5');
  });
  await line(3, 2, async () => {
    await sheet('pair', '要定首尾，保留这两张', '三张起　/　多图参考');
    await wait(4630);
    await advance(5);
  });
  await line(4, 1, async () => {
    await sheet();
    await wait(1250);
    await point(original, false);
    await snap('wide');
    const dimensions = await nodes
      .locator('img')
      .evaluateAll((els) => els.map((i) => [i.naturalWidth, i.naturalHeight]));
    assert.deepEqual(dimensions, [
      [1920, 1080],
      [1920, 1080],
    ]);
    remember.push({ dimensions });
  });
  await line(4, 2, async () => {
    await point(end, false);
    await wait(2820);
    await point(original, false);
    await wait(820);
    await advance(6);
  });
  await line(5, 1, async () => {
    await point(original, false);
    await wait(1820);
    await point(plus(original));
    await wait(870);
    await point(newVideo(), false);
    await snap('newVideo');
  });
  await line(5, 2, async () => {
    await wait(390);
    await point(newVideo());
    await step(7);
    await sleep(730);
    await snap('hook');
    assert.equal(await edgeCount(), 1);
    await point(videoNode, false);
  });
  await line(6, 1, async () => {
    await point(end, false);
    await sleep(320);
    await wait(1140);
    await drag(plus(end), videoNode.locator('.react-flow__handle-left'));
    await sleep(980);
    await step(8);
    await snap('joined');
  });
  await line(6, 2, async () => {
    await wait(1350);
    await point(videoNode);
    await sleep(560);
    await snap('ordered');
    const links = await edgeCount(),
      thumbs = q('.chip-thumb'),
      order = await thumbs.evaluateAll((els) => els.map((i) => i.getAttribute('src')?.split('/').pop()));
    assert.equal(links, 2);
    assert.deepEqual(order, ['lesson02-frame-start.jpg', 'lesson02-frame-end.jpg']);
    remember.push({ links, order });
    await point(thumbs.first(), false);
    await wait(750);
    await point(thumbs.last(), false);
  });
  await line(7, 1, async () => {
    await sheet('pair', '沿弧线，缓慢推近', '镜头轨迹　/　节奏');
    await snap('motion');
  });
  await line(7, 2, async () => {
    await sheet('strip', '蒸汽升起，晨光流动', '主体微动　/　环境');
    await wait(1300);
    await focus('steam');
    await wait(3070);
    await sheet();
    await advance(9);
  });
  await line(8, 1, async () => {
    const fill = guide.locator('button').filter({ hasText: '一键填入示例' });
    await point(fill, false);
    await wait(2480);
    await point(fill);
    await step(10);
    await sleep(630);
    await snap('filled');
    assert.ok(
      await input.evaluate(
        (el, text) =>
          [...el.querySelectorAll('textarea')].some((t) => t.value.includes(text)) ||
          el.textContent.includes(text),
        lesson.steps[8].prompt
      )
    );
    await point(input, false);
  });
  await line(8, 2, async () => {
    await wait(2300);
    await drift(922, 453);
  });
  const quality = exact('清晰度'),
    sound = exact('声音'),
    duration = q('button[title^="时长"]');
  await line(9, 1, async () => {
    await point(quality);
    await snap('reso');
    await wait(1000);
    await point(page.getByRole('option', { name: '720p' }));
    await sleep(610);
    await wait(425);
    await point(sound);
    await snap('audio');
    await wait(960);
    await point(page.getByRole('option', { name: '无声' }));
    await sleep(610);
  });
  await line(9, 2, async () => {
    await point(exact('比例'), false);
    await wait(490);
    await point(duration);
    const box = q('.durp-input');
    await point(box);
    await box.press('5');
    await wait(420);
    await box.press('Enter');
    await sleep(430);
    if (await box.isVisible()) await page.keyboard.press('Escape');
    await sleep(850);
    await snap('timed');
    const controls = (await q('[data-tutorial-target=model-controls]').innerText()).split('\n');
    assert.deepEqual(controls, ['Seedance 2.5', '720p', '16:9', '5s', '无声']);
    remember.push({ controls });
    if ((await counter.innerText()).trim() === '10 / 15') await advance(11);
    await step(11);
  });
  const mode = guide.locator('.tutorial-mode-segment :is([aria-pressed=true],[aria-selected=true])');
  const drill = async () => assert.match(await mode.innerText(), /演练.*0金币/);
  await line(10, 1, async () => {
    await drill();
    await point(mode, false);
    await snap('mode');
    await wait(3640);
    await point(run, false);
  });
  await line(10, 2, async () => {
    await drill();
    await point(run);
    await snap('run');
    await step(12);
    await sleep(510);
    await snap('result');
    await drift(931, 443);
  });
  let playback;
  await line(11, 1, async () => {
    playback = await full();
    await snap('large');
    await wait(1190);
    await point(playback);
    await drift(1435, 308);
    await sleep(460);
    await snap('moving');
    const played = await playback.evaluate((v) => ({
      file: new URL(v.currentSrc).pathname,
      t: v.currentTime,
      duration: v.duration,
      width: v.videoWidth,
      height: v.videoHeight,
    }));
    assert.equal(played.file, '/tutorial/lesson02-video.mp4');
    assert.ok(played.t > 0.1);
    assert.equal(played.width, 1280);
    assert.equal(played.height, 720);
    assert.ok(Math.abs(played.duration - 121 / 24) < 0.001);
    remember.push(played);
  });
  await line(11, 2, async () => {
    // The app intentionally seeks back 0.05s after playback to keep the image
    // visible. This resets video.ended, so observe the actual playhead instead.
    await page.waitForFunction(
      () => {
        const v = Array.from(document.querySelectorAll('video')).at(-1);
        return v?.paused && v.currentTime > v.duration - 0.12;
      },
      null,
      { timeout: 7800 }
    );
    remember.at(-1).held = await playback.evaluate((v) => v.currentTime);
    await wait(1810);
    await snap('end');
    await exitHistory(13);
  });
  await line(12, 1, async () => {
    await full();
    await point(exact('上游对比'));
    await sleep(260);
    await snap('options');
    await point(page.getByRole('option', { name: /尾帧/ }));
    await sleep(670);
    await drift(760, 395);
    await snap('compare');
    const compared = await q('img.hgal-compare-layer').evaluateAll((imgs) =>
      imgs.map((i) => new URL(i.src).pathname)
    );
    assert.deepEqual(compared, ['/tutorial/lesson02-frame-end.jpg', '/tutorial/lesson02-frame-start.jpg']);
    remember.push({ compared });
  });
  await line(12, 2, async () => {
    await drift(440, 410, 36);
    await wait(570);
    await drift(989, 419, 50);
    await wait(920);
    await drift(623, 357, 30);
    await snap('cover');
    await exitHistory(14);
  });
  const choice = (t) => q('.video-frame-panel').getByText(t, { exact: true });
  await line(13, 1, async () => {
    await collapse();
    await point(vid);
    await sleep(620);
    await point(exact('提取帧'));
    await sleep(700);
    await snap('extract');
    await wait(480);
    await point(choice('尾帧'));
    await sleep(340);
    await snap('actualEnd');
    const help = await q('.video-frame-panel').innerText();
    assert.match(help, /最后可解码画面/);
    remember.push({ help });
  });
  await line(13, 2, async () => {
    await wait(3250);
    await point(choice('取消'));
    await sleep(460);
    await resume();
    await sleep(420);
    await advance(15);
  });
  await line(14, 1, async () => {
    await sheet('pair', '换成你的产品，试一次推近', '远近变化　/　标志方向');
    await focus('handle');
    await wait(4470);
    await sheet();
    await point(next);
    await guide.waitFor({ state: 'hidden' });
    await sleep(370);
    await snap('over');
    assert.equal(await nodes.count(), 3);
    assert.equal(await edgeCount(), 2);
  });
  await line(14, 2, async () => {
    await sheet('end', '交付前，完整看一遍', '检查轮廓　/　光线　/　连续性');
    await snap('recap');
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
  console.log('video status', await videoNode.count(), 'jobs', jobs, 'errors', errors);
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
