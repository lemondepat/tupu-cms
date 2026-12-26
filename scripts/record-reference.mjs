// Run from tupu-cms with ../tupu installed and Chrome available:
// FFMPEG=/path/to/ffmpeg node scripts/record-reference.mjs
// --check only verifies the steps and exports diagnostic screenshots in .local/reference-film.
// --stage exports locally for review before moving the three files into public/learn/recordings.
// The script expects the 15 local voice clips and the multi-reference exercise from ../tupu.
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
const installed = resolve('.local/capture/node_modules/@ffmpeg-installer/darwin-arm64/ffmpeg');
const ffmpeg = process.env.FFMPEG || (existsSync(installed) ? installed : 'ffmpeg');
if (!check && spawnSync(ffmpeg, ['-version']).status !== 0) {
  throw Error('请在 FFMPEG 环境变量中指定带 libx264 的 ffmpeg。');
}
await mkdir('.local/reference-film', { recursive: true });
const catalog = JSON.parse(await readFile('public/learn/catalog.json'));
const lesson = catalog.find(l => l.id === 'basics-multi-ref');
if (lesson?.steps.length !== 15 || lesson.steps.some(s => !s.audio || !existsSync('public' + s.audio))) {
  throw Error('多图参考跟练需要与步骤对应的 15 段本地讲解。');
}
// A separate Vite instance and a clean profile ensure only the practice fixture can run.
const root = resolve('../tupu');
const server = await createServer({
  root,
  cacheDir: resolve('.local/reference-film/cache'),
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
page.setDefaultTimeout(4500);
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

// Use deliberately fictional models so a change to the real catalog cannot make the example obsolete.
const demo = (id, label, maxInputImages) => ({
  id,
  label,
  output: 'image',
  inputs: ['text', 'image'],
  maker: '演练',
  provider: 'volcengine',
  status: 'enabled',
  featured: true,
  limits: { maxInputImages },
  pricing: { yuan: 0.39, yuanPerLayerImage: 0.39 },
});
const models = [
  demo('doubao-seedream-5-5-261028', '演练单图', 1),
  demo('doubao-seedream-5-0-flash-260915', '演练多图', 3),
];
const mockSkill = {
  id: '00000000-0000-4000-8000-000000000019',
  name: '商品自然光',
  kind: 'prompt',
  description: '匹配窗光方向与接触阴影',
  content: '沿用场景的入射光，补充产品接触阴影并保留原材质。',
  visibility: 'private',
  authorName: '学院演练',
  authorId: 43,
  outputKind: 'image',
  isOwner: true,
  canManage: true,
  banned: false,
  icon: '',
  iconSvg: '',
  preview: null,
  defaultModel: '',
  quality: '',
  ratio: '',
  renderQuality: '',
  options: [],
  tags: [],
  industries: [],
  contentTags: [],
  favorited: false,
  favoriteCount: 0,
  useCount: 0,
  createdAt: '2026-11-01',
  updatedAt: '2026-11-01',
};
await page.route('**/api/models*', r => r.fulfill({ json: { models } }));
await page.route('**/api/skills**', r =>
  r.fulfill({ json: { skills: [mockSkill], tags: [], viewer: { inCompany: false, companyRole: null } } }),
);
await page.route('**/api/dock', r =>
  r.fulfill({ json: { config: { entries: [] }, packs: [], plugins: [mockSkill] } }),
);
await page.route('**/api/poster-templates', r => r.fulfill({ json: { templates: [] } }));
await page.route('**/fonts/poster/**', r => r.fulfill({ contentType: 'text/css', body: '' }));

const output =
  (process.argv.includes('--stage') ? '.local/reference-film/' : 'public/learn/recordings/') + lesson.id;
const staging = '.local/reference-film/run-' + process.pid;
const wait = t => new Promise(done => setTimeout(done, Math.max(t, 0)));
const end = { 1: 13.96, 3: 14.23, 13: 11.46 };
const titles = [
  '把一台音箱放进客厅',
  '先看实拍图，记住产品特征',
  '一张定主体，一张定场景',
  '看桌面留白和窗光方向',
  '从商品图新建图片节点',
  '接入场景，排查参考图上限',
  '输入 @，核对两张缩略图',
  '一键填入带编号的提示词',
  '补上光线、比例和材质',
  '演练模式回放课程样图',
  '放大检查底面、阴影和旋钮',
  '用画板套索圈出待修区域',
  '给样图加上标题并下载',
  '用斜杠选取已有插件',
  '对照参考图验收海报',
];

const audio = lesson.steps.map(s => 'public' + s.audio);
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
async function mux() {
  clearInterval(timer);
  encoder.stdin.end();
  if ((await ready)[0]) throw Error('录屏编码失败');
  // Each segment follows the actual UI transition, including time spent waiting for node focus.
  const streams = chapters.map(({ seconds }, i) => {
    // 删除过度承诺细节还原、成功率和后续开课时间的句子，在句间静音处剪切。
    const speech = end[i] ? 'atrim=end=' + end[i] + ',asetpts=PTS-STARTPTS,' : '';
    return (
      '[' + (i + 1) + ':a]' + speech + 'adelay=' + Math.round(1000 * seconds + 360) + ':all=1[s' + i + ']'
    );
  });
  const mix =
    streams.join(';') +
    ';' +
    chapters.map((_, i) => '[s' + i + ']').join('') +
    'amix=inputs=' +
    chapters.length +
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
      ...audio.flatMap(file => ['-i', file]),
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
      '-sseof',
      '-4',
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
  if (poster.status !== 0 || !existsSync(staging + '.jpg')) throw Error('未能截取结尾对照图');
  await mkdir('public/learn/recordings', { recursive: true });
  await writeFile(staging + '.json', JSON.stringify(chapters, null, 2) + '\n');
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
const panel = q('.poster-panel');
const button = name => panel.getByRole('button', { name, exact: true });

const step = n =>
  q('.tutorial-step-counter')
    .filter({ hasText: n + ' / 15' })
    .waitFor();
const at = (seconds, quick = 200) => wait(check ? quick : start + seconds * 1000 - now());
const snap = async name => {
  if (!check) return;
  await wait(180);
  await page.screenshot({ path: '.local/reference-film/check-' + name + '.png' });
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
  // 连入第二个参考或填入示例后主站会自动推进。等用户看完当步操作再切片中章节。
  await step(n);
  current = n;
  await note(titles[n - 1]);
  start = now();
  if (n === 1) clock = start;
  const chapter = { seconds: Math.round((start - clock) / 10) / 100, title: titles[n - 1], step: n };
  chapters.push(chapter);
  console.log(chapter);
  await snap(n);
}
async function downloadPoster(suffix) {
  await point(button('下载'), true, 530);
  const [file] = await Promise.all([
    page.waitForEvent('download'),
    point(page.getByRole('menuitem', { name: '下载 PNG', exact: true }), true, 400),
  ]);
  const source = await readFile(await file.path());
  assert.equal(source.toString('ascii', 1, 4), 'PNG');
  assert.deepEqual([source.readUInt32BE(16), source.readUInt32BE(20)], [1280, 960]);
  await writeFile('.local/reference-film/' + suffix + '.png', source);
  return 'data:image/png;base64,' + source.toString('base64');
}

const refs = {
  product: '/tutorial/lesson03-ref-subject.jpg',
  room: '/tutorial/lesson03-ref-scene.jpg',
  sample: '/tutorial/lesson03-result.jpg',
};
async function sheet(src, caption, title, points) {
  await page.evaluate(
    async ({ src, caption, title, points }) => {
      const photo = new Image();
      photo.src = src;
      await photo.decode();
      const el = document.createElement('section');
      el.id = 'record-sheet';
      el.innerHTML =
        '<figure><i></i><small></small></figure><aside><small>Tupu　 /　 多图参考</small><h2></h2></aside>';
      el.querySelector('figure').prepend(photo);
      el.querySelector('figure small').textContent = caption;
      el.querySelector('aside h2').textContent = title;
      for (const [index, [heading, body]] of points.entries()) {
        const item = document.createElement('article');
        item.innerHTML = '<b></b><div><strong></strong><p></p></div>';
        item.querySelector('b').textContent = index + 1;
        item.querySelector('strong').textContent = heading;
        item.querySelector('p').textContent = body;
        el.querySelector('aside').append(item);
      }
      document.querySelector('#record-sheet')?.remove();
      document.body.append(el);
    },
    { src, caption, title, points },
  );
}
// 坐标均为样张中的百分比。重点标记、局部放大与原音的讲解顺序保持一致。
async function spot(row, x = 50, y = 50, w = 0, h = 0, scale = 1) {
  await q('#record-sheet').evaluate(
    (el, { row, x, y, w, h, scale }) => {
      el.querySelectorAll('article').forEach((node, i) => node.classList.toggle('on', row === i + 1));
      const img = el.querySelector('img');
      const focus = el.querySelector('i');
      const clamp = (v, max) => Math.max(-max, Math.min(v, 0));
      const dx = clamp(50 - scale * x, (scale - 1) * 100),
        dy = clamp(50 - scale * y, (scale - 1) * 100);
      img.style.transformOrigin = '0 0';
      img.style.transform = 'translate(' + dx + '%,' + dy + '%) scale(' + scale + ')';
      Object.assign(focus.style, {
        opacity: w ? '1' : '0',
        left: dx + scale * x + '%',
        top: dy + scale * y + '%',
        width: scale * w + '%',
        height: scale * h + '%',
      });
    },
    { row, x, y, w, h, scale },
  );
}
const clearSheet = () => page.evaluate(() => document.querySelector('#record-sheet')?.remove());
async function notice(text = '') {
  await page.evaluate(text => {
    document.querySelector('#record-notice')?.remove();
    if (!text) return;
    const el = document.createElement('div');
    el.id = 'record-notice';
    el.textContent = text;
    document.body.append(el);
  }, text);
}
const appButton = name => page.getByRole('button', { name, exact: true });
const center = async loc => {
  const box = await loc.boundingBox();
  if (!box) throw Error('节点没有显示 ' + loc);
  return [box.x + box.width / 2, box.y + box.height / 2];
};
async function drag(x, y, nx, ny, ms = 760) {
  await move(x, y, 395);
  await page.mouse.down();
  await wait(117);
  await move(nx, ny, ms, 0);
  await wait(117);
  await page.mouse.up();
}
async function advance(time, masked = false) {
  await at(time - 0.98);
  await notice();
  if (!masked) await clearSheet();
  await point(next, true);
  await stage(current + 1);
}
const nodes = q('.react-flow__node');
const plus = q('[data-tutorial-target=add-right]');
const prompt = q('[data-tutorial-target=prompt-input] textarea');
const chips = q('.input-chip');

try {
  await page.goto(origin.slice(0, -1) + lesson.path);
  await page.locator('.tutorial-panel').waitFor();
  await page.addStyleTag({
    content: `
 .canvas-topbar-status,.presence-bar,.user-menu,.tutorial-voice-mute-btn,.tutorial-voice-rate-btn,.tutorial-replay-btn{display:none!important}
 .poster-ai-cost{filter:blur(6px)}
 .user-trigger{display:none!important}
 #record-stage{position:fixed;z-index:2147483643;top:0;left:50%;transform:translateX(-50%);border-radius:0 0 14px 14px;
 display:flex;align-items:center;gap:14px;color:#fff;background:#17181d;box-shadow:0 5px 20px #10111735;line-height:1;
 padding:6px 19px 8px;border:1px solid #ffffff23;border-top:none;white-space:pre;font:500 16px -apple-system,"PingFang SC",sans-serif;pointer-events:none}
 #record-stage strong{font-size:15px;font-variant-numeric:tabular-nums;color:#ffdf9b;}
 #record-sheet{position:fixed;z-index:2147483642;inset:0;color:#f8f8fa;display:flex;align-items:center;justify-content:center;gap:76px;
 font:500 20px -apple-system,"PingFang SC",sans-serif;pointer-events:none;
 background:radial-gradient(ellipse at 35% 40%,#23272a,#111316 80%)}
 #record-sheet aside{width:490px;position:relative;display:block;text-align:left}
 #record-sheet aside small{font-size:18px;letter-spacing:.08em;color:#d7d8da}
 #record-sheet h2{font-size:40px;line-height:1.4;font-weight:600;margin:15px 0 46px}
 #record-sheet article{margin:0;padding:20px 0 25px;border-top:1px solid #ffffff21;
 display:flex;gap:20px;color:#e4e5e8;text-align:left}
 #record-sheet article strong{font-weight:500;display:block;font-size:24px;transition:color .3s}
 #record-sheet article p{color:#b8b9bc;font-size:19px;line-height:1.45;margin:7px 0 0}
 #record-sheet article b{font:600 18px -apple-system;height:35px;width:35px;display:grid;place-items:center;
 border-radius:50%;background:#303239;transition:all .3s}
 #record-sheet article.on strong{color:#ffdf9b}
 #record-sheet article.on b{color:#17181d;background:#ffdf9b}
 #record-sheet figure{position:relative;width:752px;height:564px;overflow:hidden;box-shadow:0 14px 56px #0003;
 margin:0;border-radius:17px;background:#292c32}
 #record-sheet figure img{display:block;width:100%;height:100%;object-fit:cover;transition:transform .7s cubic-bezier(.3,.6,.3,1)}
 #record-sheet figure i{position:absolute;transform:translate(-50%,-50%);border:2px solid #fff;outline:1px solid #10111455;
 box-shadow:0 0 0 6px #ffdf9b33;border-radius:50%;transition:all .65s cubic-bezier(.3,.6,.3,1);opacity:0}
 #record-sheet figure small{font-size:16px;position:absolute;left:20px;bottom:20px;padding:9px 14px;border-radius:10px;background:#111318ce;color:#fff}
 body:has(#record-sheet) #record-pointer{visibility:hidden}
 #record-notice{position:fixed;top:67px;left:50%;transform:translateX(-50%);z-index:2147483641;pointer-events:none;
 padding:10px 20px;border-radius:12px;border:1px solid #ffffff30;background:#16171bed;color:#fff3d8;
 font:500 18px -apple-system,"PingFang SC",sans-serif;box-shadow:0 6px 32px #0002}

 .mp-price{display:none!important}
 .tutorial-current-body{display:-webkit-box!important;-webkit-box-orient:vertical;-webkit-line-clamp:3;overflow:hidden}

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

  await sheet(refs.sample, '多图练习用图　/　课程提供', '把一台音箱放进客厅', [
    ['给一张商品图', '辨认鼠尾草绿的机身和银色旋钮。'],
    ['再给一张场景图', '从客厅里找到能摆下音箱的位置。'],
    ['最后放上文案', '给墙面留白加一句「听见日常」。'],
  ]);
  if (!check) await record();
  await stage(1);
  await at(3.3);
  await spot(1, 49.5, 65.4, 16, 26);
  await at(9.1);
  await spot(2, 51, 74, 63, 13);
  await at(15.2);
  await spot(3, 50, 25, 35, 21);
  await advance(19.95, true);
  await sheet(refs.product, '主体参考　/　蓝牙音箱', '不只描述颜色', [
    ['轮廓', '音箱有多高，边缘有多圆？'],
    ['旋钮', '银色金属的高光出现在什么位置？'],
    ['网孔', '开孔朝哪侧延伸，有几排？'],
  ]);
  await at(1.4);
  await spot(1);
  await at(5.5);
  await spot(2, 50, 15, 38, 22);
  await at(10.5);
  await spot(3, 43, 46, 32, 15, 1.7);
  await advance(15.21, true);
  await sheet(refs.room, '场景参考　/　原木客厅', '让两张图各司其职', [
    ['拍什么', '第一张提供音箱的样子。'],
    ['在哪儿拍', '第二张提供背景，茶几中央要留空。'],
    ['从哪儿打光', '按左窗的来光安排高光和阴影。'],
  ]);
  await at(1.8);
  await spot(1);
  await at(6.3);
  await spot(2, 50, 74, 32, 11);
  await at(13.67);
  await spot(3, 10, 33, 15, 55);
  await at(18.23);
  await clearSheet();
  await advance(20);
  await at(1.27, 760);
  await note('两张参考图重叠时，拖开上面的音箱');
  await drag(600, 311, 600, 212, 960);
  await page.mouse.click(371, 301);
  await snap('space');
  await at(6.25);
  await note('这张客厅图的茶几是空的，适合摆放商品');
  await move(609, 579, 670);
  await at(11.65);
  await note('左侧有窗，稍后检查阴影是否朝右');
  await move(517, 500, 670);
  await advance(15.51);

  await at(1.98, 769);
  await point(plus.first(), true);
  await q('.node-add-picker').waitFor();
  const item = q('.node-add-pick-item').filter({ hasText: '图片' }).first();
  await at(3.48);
  await point(item);
  await snap('picker');
  await at(8.99);
  await point(item, true, 410);
  await stage(6);
  await at(0.65, 825);
  await note('找不到刚建的节点？点全局视图，按空格拖动画布');
  await point(page.getByRole('button', { name: /全局视图/ }), true, 430);
  await at(2.1, 740);
  await page.keyboard.down('Space');
  await drag(395, 393, 187, 393, 546);
  await page.keyboard.up('Space');
  await wait(355);
  await drag(724, 158, 830, 387, 586);
  await page.mouse.click(135, 511);
  await note('从客厅右侧的加号，拖到目标图片左侧的接口');
  await snap('before-link');
  await drag(
    ...(await center(plus.nth(1))),
    ...(await center(nodes.last().locator('.react-flow__handle-left'))),
    1110,
  );
  await step(7);
  await at(9.55, 660);
  await point(nodes.last(), true, 531);
  await chips.nth(1).waitFor();
  await wait(440);
  const overflow = q('.input-chip.is-unused');
  await overflow.waitFor();
  assert.match(await overflow.getAttribute('title'), /上限/);
  await note('第二张图灰了？先检查所选模型支持几张参考图');
  await point(overflow);
  await snap('overflow');
  await notice(await overflow.getAttribute('title'));
  await at(14.35);
  await notice();
  await note('演练用模型名仅作示例，请选能接收两张图的模型');
  await point(q('.mp-trigger'), true);
  const multi = page.getByText('演练多图', { exact: true }).first();
  await point(multi);
  await snap('models');
  await at(17.45);
  await point(multi, true, 251);
  await overflow.waitFor({ state: 'detached' });
  await note('两张图都可用了，再核对每一张的编号');
  assert.equal(await chips.count(), 2);
  await point(chips.nth(1));
  await at(20.23);
  await stage(7);
  await at(1.12);
  await point(chips.first());
  await at(2.94);
  await point(chips.nth(1));
  await at(4.19);
  await point(prompt, true, 500);
  await page.keyboard.type('@');
  const mention = q('.mention-item');
  await mention.nth(1).waitFor();
  assert.deepEqual(await mention.locator('.mention-token').allTextContents(), ['@image1', '@image2']);
  assert.deepEqual(await mention.locator('img').evaluateAll(all => all.map(img => img.getAttribute('src'))), [
    refs.product,
    refs.room,
  ]);
  await note('看缩略图确认编号，本例先接音箱，再接客厅');
  await point(mention.first());
  await at(7.62);
  await point(mention.nth(1));
  await snap('mentions');
  await at(10.18);
  await page.keyboard.press('Escape');
  await page.keyboard.press('Backspace');
  assert.equal(await prompt.inputValue(), '');
  await note('写清谁是主体、放在哪儿、保留什么、怎么打光');
  for (const [i, t] of [11.04, 12.36, 13.84, 15.48].entries()) {
    await at(t);
    await move(1323, 392 + 64 * i, 420);
  }
  await advance(18.66);

  await at(0.82, 840);
  await point(prompt);
  await at(3);
  await point(chips.first().locator('.chip-name-btn'));
  await note('也可以点上游图片的名称插入编号');
  await at(6.34);
  await note('先用示例填入完整指令，再按需要修改');
  await point(page.getByRole('button', { name: /一键填入/ }), true, 910);
  await step(9);
  await snap('prompt');
  await at(10.3);
  await stage(9);
  const initialPrompt = lesson.steps[7].prompt;
  assert.equal((await prompt.inputValue()).trim(), initialPrompt);
  await at(3.52);
  await sheet(refs.sample, '课程样图　/　构图参考', '别让音箱看起来悬空', [
    ['光线跟着窗户走', '左侧亮，阴影向右，底部要有接触阴影。'],
    ['用桌面作参照', '本例音箱宽约为桌面正面宽度的六分之一。'],
    ['对照商品原图', '保留哑光绿机身和银色金属旋钮。'],
  ]);
  await at(5.26);
  await spot(1, 53, 75, 21, 7, 1.68);
  await at(10.6);
  await spot(2, 50, 73, 63, 15);
  await at(14.66);
  await spot(3, 49.55, 65, 16, 24, 1.9);
  await at(18.9);
  await clearSheet();
  await note('在示例末尾补充商品比例和接触阴影');
  await point(prompt, true, 422);
  await page.keyboard.press('ControlOrMeta+ArrowDown');
  const added = '，音箱宽约为茶几正面宽度的六分之一，光线来自左侧，底部有接触阴影';
  await page.keyboard.insertText(added);
  assert.equal((await prompt.inputValue()).trim(), initialPrompt + added);
  await snap('extended');
  await advance(23.88);
  await at(0.77, 790);
  await note('演练会回放课程样图，修改提示词不会改变这张图');
  await point(q('[data-tutorial-target=run-btn]'), true, 1250);
  await step(11);
  await at(6.4, 825);
  await move(...(await center(nodes.last())), 950);
  await snap('fusion');
  await at(10.98);
  await stage(11);
  await at(1.94);
  await sheet(refs.sample, '课程样图　/　局部放大检查', '用三处细节验收', [
    ['底面与透视', '底座落在茶几表面，外沿没有陷进桌面。'],
    ['接触阴影', '贴近底座的地方更深，往右逐渐变淡。'],
    ['旋钮高光', '金属反光与左侧窗户的方向相符。'],
  ]);
  await at(4.45);
  await spot(1, 49.4, 74, 13, 7, 2.7);
  await at(8.11);
  await spot(2, 56.2, 74.7, 23, 6, 2.63);
  await at(11.5);
  await spot(3, 49.4, 56.8, 10, 5, 3.4);
  await at(15.73);
  await spot(3);
  await advance(18.91);

  await note('现在从「画板」进入局部修改');
  await at(0.88, 790);
  await point(appButton('画板'), true, 511);
  await point(appButton('改选中区域'), true, 645);
  await point(appButton('套索'), true, 596);
  await note('以靠垫为例，套索逐点圈选，按回车闭合');
  for (const [x, y] of [
    [629, 382],
    [704, 382],
    [726, 439],
    [635, 441],
  ]) {
    await move(x, y, 379, 0);
    await page.mouse.click(x, y);
    await wait(146);
  }
  await page.keyboard.press('Enter');
  await move(772, 558, 360);
  await snap('lasso');
  await note('此处只练习选区，未执行重绘或高清处理');
  await at(9.7);
  await point(q('.board-panel').getByRole('button', { name: '关闭', exact: true }), true, 533);
  await point(appButton('一键高清'));
  await at(13);
  await note('需要修补时，先修局部，再放大成图');
  await advance(17.16);
  await at(1.78, 870);
  await note('分层入口叫「一键分层」，本例只查看菜单');
  await point(appButton('一键分层'), true);
  await snap('split');
  await at(6.72);
  await page.keyboard.press('Escape');
  await note('墙面有留白，直接用「图片编辑」加标题');
  await point(appButton('图片编辑'), true, 455);
  await panel.locator('.board-zoom').waitFor();
  await point(button('文字'), true);
  await point(button('标题'), true);
  await page.waitForFunction(() => window.__posterEngine.isEditingText());
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.insertText('听见日常');
  await page.keyboard.press('Escape');
  await wait(413);
  await note('标题用深绿，与音箱的颜色呼应');
  const picker = q('[title="文字颜色"]');
  await point(picker, true);
  const color = page.getByLabel('色值', { exact: true });
  await color.fill('#263829');
  await page.keyboard.press('Enter');
  await wait(392);
  if (await color.isVisible()) await point(picker, true, 334);
  const readTitle = () => page.evaluate(() => window.__posterEngine.readDoc().layers[0]);
  const layer = await readTitle();
  assert.equal(layer.text, '听见日常');
  const box = await panel.locator('.poster-stage .canvas-container canvas.upper-canvas').boundingBox();
  const x = box.x + (box.width * (layer.x + layer.w / 2)) / 1280;
  const y = box.y + (box.height * (layer.y + layer.h / 2)) / 960;
  await note('把标题拖到墙面上方，让商品完整露出');
  await drag(x, y, box.x + box.width * 0.5, box.y + box.height * 0.25, 920);
  await page.mouse.click(804, 532);
  await wait(450);
  assert.ok((await readTitle()).y < 265);
  await snap('title');
  await at(17.75);
  await note('下载 PNG，保留一张 1280 × 960 的排版样张');
  const poster = await downloadPoster('deliverable');
  await point(button('关闭'), true, 476);
  await point(appButton('保留草稿'), true, 475);
  await advance(22.78);

  await at(1.14, 756);
  await note('本次只调用演练用插件，不会创建或发布插件');
  await point(appButton('插件配置'));
  await at(5.4);
  await point(prompt, true);
  await page.keyboard.press('ControlOrMeta+ArrowDown');
  await note('在提示词末尾输入斜杠，选择自己已有的插件');
  await at(8.7);
  await page.keyboard.type(' /');
  const suggestion = page.getByText('/商品自然光', { exact: true });
  await point(suggestion);
  await snap('slash');
  await at(11.49);
  await point(suggestion, true, 287);
  await wait(603);
  assert.equal((await prompt.inputValue()).trim(), initialPrompt + added);
  await snap('plugin');
  await advance(14.39);

  await sheet(poster, '图片编辑导出　/　1280 × 960 PNG', '两张图，做一张商品海报', [
    ['主体参考 · 蓝牙音箱', '对照原图，核对轮廓和旋钮。'],
    ['场景参考 · 原木客厅', '检查方向、比例和接触阴影。'],
    ['在原图留白上排字', '演练使用课程样图，标题来自本次编辑。'],
  ]);
  await at(1);
  await spot(1);
  await at(4.8);
  await spot(2);
  await at(9.46);
  await spot(3);
  await snap('final');
  assert.deepEqual(requests, []);
  assert.deepEqual(errors, []);
  await at(15.98);
  if (!check) await mux();
} catch (e) {
  await page.screenshot({ path: staging + '-failure.png' }).catch(() => {});
  throw e;
} finally {
  clearInterval(timer);
  if (encoder && !encoder.stdin.writableEnded) encoder.stdin.end();
  await b.close();
  await server.close();
}
