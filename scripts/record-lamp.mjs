// Run from tupu-cms with ../tupu installed and Chrome available:
// FFMPEG=/path/to/ffmpeg node scripts/record-lamp.mjs
// --check only verifies the steps and exports diagnostic screenshots in .local/lamp-film.
// --stage exports locally for review before moving the three files into public/learn/recordings.
// The script expects the 8 local voice clips and the 3D lamp exercise from ../tupu.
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
await mkdir('.local/lamp-film', { recursive: true });
const catalog = JSON.parse(await readFile('public/learn/catalog.json'));
const lesson = catalog.find(l => l.id === 'whatsnew-3d-parts-recolor');
if (lesson?.steps.length !== 8 || lesson.steps.some(s => !s.audio || !existsSync('public' + s.audio))) {
  throw Error('台灯改色跟练需要与步骤对应的 8 段本地讲解。');
}
// A separate Vite instance and a clean profile ensure only the practice fixture can run.
const root = resolve('../tupu');
const server = await createServer({
  root,
  cacheDir: resolve('.local/lamp-film/cache'),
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
page.setDefaultTimeout(12000);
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

// 这里仅提供用于展示自动拆件开关的演练模型配置，不触发模型生成。
const models = [
  {
    id: 'meshy-7.1',
    label: '台灯演练',
    output: 'model3d',
    inputs: ['text', 'image'],
    maker: '演练',
    status: 'enabled',
    featured: true,
    splitCoins: 0,
  },
];
await page.route('**/api/models*', r => r.fulfill({ json: { models } }));
let captured;
await page.route('**/api/upload/presign', r => r.fulfill({ status: 409, json: {} }));
await page.route('**/api/upload', r => {
  captured = r.request().postDataBuffer();
  return r.fulfill({ json: { src: '/api/files/lamp.png' } });
});
await page.route('**/api/files/lamp*', r => r.fulfill({ contentType: 'image/png', body: captured }));

const output =
  (process.argv.includes('--stage') ? '.local/lamp-film/' : 'public/learn/recordings/') + lesson.id;
const staging = '.local/lamp-film/run-' + process.pid;
const wait = t => new Promise(done => setTimeout(done, Math.max(t, 0)));

// 省略旧版控件方位、特定模型承诺、此样本不提供的 STL 下载和下一课预告。
const edits = {
  0: "aselect='not(between(t,3.75,9.73))',asetpts=N/SR/TB,",
  3: "aselect='not(between(t,7.65,10.14))',asetpts=N/SR/TB,",
  4: "aselect='not(between(t,4.76,7.14))',asetpts=N/SR/TB,",
  5: 'atrim=end=7.94,asetpts=PTS-STARTPTS,',
  7: 'atrim=end=7.62,asetpts=PTS-STARTPTS,',
};
const titles = [
  '从封面切换到真实台灯模型',
  '找到自动拆件和手动拆件',
  '用预制样例练习拆件',
  '拖动「炸开」看五件结构',
  '给外灯罩换色，保存视角',
  '分别下载模型和试色图',
  '练习填写拆件名称',
  '核对原色、结构和新配色',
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
    const speech = edits[i] || '';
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

const step = n =>
  q('.tutorial-step-counter')
    .filter({ hasText: n + ' / 8' })
    .waitFor();
const at = (seconds, quick = 200) => wait(check ? quick : start + seconds * 1000 - now());
const snap = async name => {
  if (!check) return;
  await wait(180);
  await page.screenshot({ path: '.local/lamp-film/check-' + name + '.png' });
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
  // 点击拆件后主站会自动推进。等用户看完当步操作再切片中章节。
  await step(n);
  current = n;
  await page.evaluate(n => document.body.classList.toggle('lamp-download', n === 6), n);
  await note(titles[n - 1]);
  start = now();
  if (n === 1) clock = start;
  const chapter = { seconds: Math.round((start - clock) / 10) / 100, title: titles[n - 1], step: n };
  chapters.push(chapter);
  console.log(chapter);
  await snap(n);
}

const appButton = name => page.getByRole('button', { name, exact: true });

async function drag(x, y, nx, ny, ms = 760) {
  await move(x, y, 395);
  await page.mouse.down();
  await wait(117);
  await move(nx, ny, ms, 0);
  await wait(117);
  await page.mouse.up();
}

const hidden = value =>
  q('#record-stage').evaluate((el, v) => (el.style.visibility = v ? 'hidden' : 'visible'), value);
const nodes = q('.react-flow__node-model3d');
const viewer = q('.model3d-lightbox-stage model-viewer');
const slider = label => page.getByLabel(label, { exact: true });
const parts = () =>
  viewer.evaluate(v =>
    v.model.materials.map(m => ({
      name: m.name,
      rgba: [...m.pbrMetallicRoughness.baseColorFactor],
      mode: m.getAlphaMode(),
    })),
  );
const advance = async time => {
  await at(time - 1.05);
  await point(next, true);
  await stage(current + 1);
};
const slide = async (label, a, b, duration) => {
  const control = slider(label);
  const box = await control.boundingBox();
  const x = f => box.x + 7 + (box.width - 14) * f;
  const y = box.y + box.height / 2;
  await drag(x(a), y, x(b), y, duration);
};
const pan = async dx => {
  await page.keyboard.down('Space');
  await drag(691, 606, 691 + dx, 606, 683);
  await page.keyboard.up('Space');
  await wait(350);
};
async function download() {
  const [file] = await Promise.all([page.waitForEvent('download'), point(appButton('下载'), true)]);
  console.log(file.suggestedFilename());
  return readFile(await file.path());
}
const version = async name => {
  const url = await viewer.evaluate(v => v.toDataURL('image/png'));
  await writeFile('.local/lamp-film/' + name + '.png', Buffer.from(url.split(',')[1], 'base64'));
  return url;
};
async function comparison(original, exploded, after) {
  await page.evaluate(
    async sources => {
      const el = document.createElement('section');
      el.id = 'record-lamp';
      el.innerHTML = '<div><h2>一盏台灯，<span>只改外灯罩</span></h2><article></article></div>';
      const captions = [
        ['练习原件', '原始 GLB · 桃色灯罩'],
        ['炸开检查', '五个预制零件 · 零件 4 是外灯罩'],
        ['试色截图', '#13867D · 不透明度 58% · PNG'],
      ];
      for (const [i, url] of sources.entries()) {
        const photo = new Image();
        photo.src = url;
        await photo.decode();
        const fig = document.createElement('figure');
        const caption = document.createElement('figcaption');
        const small = document.createElement('small');
        caption.textContent = captions[i][0];
        small.textContent = captions[i][1];
        caption.append(small);
        fig.append(photo, caption);
        el.querySelector('article').append(fig);
      }
      document.body.append(el);
    },
    [original, exploded, after],
  );
}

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
 #record-lamp{position:fixed;z-index:2147483642;inset:0;color:#f8f8fa;display:grid;place-items:center;
 font:500 21px -apple-system,"PingFang SC",sans-serif;pointer-events:none;
 background:radial-gradient(ellipse at 45% 30%,#252b30,#101115 90%)}
 #record-lamp h2{margin:0;font-weight:600;font-size:42px;line-height:1.5;text-align:center}
 #record-lamp h2 span{color:#ffdf9b}
 #record-lamp article{display:flex;align-items:center;gap:18px;justify-content:center}
 #record-lamp figure{margin:30px 0 0;width:437px;display:block;text-align:center}
 #record-lamp figure img{display:block;width:100%;height:423px;object-fit:cover;object-position:center;background:#15161b90;border-radius:20px;}
 #record-lamp figcaption{margin-top:17px;font-weight:550;font-size:23px}
 #record-lamp figcaption small{display:block;font-weight:400;color:#c2c4c8;font-size:18px;margin-top:9px}
 body:has(#record-lamp) #record-pointer{visibility:hidden}
 body:has(.lightbox-overlay) #record-stage{left:50%;top:0}
 .tutorial-current-body{display:-webkit-box!important;-webkit-box-orient:vertical;-webkit-line-clamp:3;overflow:hidden}
 body:has(.lightbox-overlay) .tutorial-current-body,body.lamp-download .tutorial-current-body{display:none!important}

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

  const source = await readFile(root + '/public/tutorial/wn-3d-lamp.glb');
  const gltf = JSON.parse(source.subarray(20, 20 + source.readUInt32LE(12)));
  assert.deepEqual(
    gltf.nodes.map(n => n.name),
    ['底座', '灯柱', '柔光灯芯', '外灯罩', '顶盖'],
  );
  if (!check) await record();
  await stage(1);
  await at(0.8);
  await point(nodes.first());
  await note('封面是示意图，点右上角的立方体加载实际模型');
  await point(page.getByRole('button', { name: /在节点内加载/ }).first(), true);
  await nodes.first().locator('model-viewer').waitFor();
  await at(4.45, 1300);
  await move(841, 417);
  await note('预置模型部分侧面朝内，合拢时也能看到灯芯');
  await snap('inline');
  await advance(11.21);

  await at(0.64, 661);
  await point(nodes.first(), true, 474);
  const toggle = page.getByRole('switch');
  await note('支持自动拆件的模型，可在生成前打开这个开关');
  await point(toggle, true);
  await snap('toggle');
  await at(4.08);
  await point(toggle, true, 241);
  await note('已有模型选上方「拆件」，本次使用演练素材');
  await point(appButton('拆件'));
  await advance(8.09);
  await at(2.12, 952);
  await point(appButton('拆件'), true);
  const confirm = page.getByRole('button', { name: /拆件 · 0/ });
  await confirm.waitFor();
  await note('零件名可以留空，演练将添加已分好五件的台灯');
  await point(confirm);
  await snap('dialog');
  await at(6.38);
  await point(confirm, true, 367);
  await hidden(true);
  await step(4);
  await at(9.55, 684);
  assert.equal(await nodes.count(), 2);
  await hidden(false);
  await note('左边保留原件，右边为演练节点');
  await point(nodes.nth(1));
  await at(12.9);
  await stage(4);
  await at(2.28);
  await point(nodes.nth(1));
  await point(nodes.nth(1).getByRole('button', { name: '全屏查看' }), true, 850);
  await q('.model3d-parts-bar').waitFor();
  await wait(778);
  const before = await parts();
  assert.equal(before.length, 5);
  const original = await version('original');
  await note('左上角「炸开」滑杆向右拖，拉开零件间距');
  await at(5.51);
  await slide('炸开程度', 0, 0.95, 1499);
  await wait(408);
  assert.ok(Number(await slider('炸开程度').inputValue()) > 0.9);
  const exploded = await version('exploded');
  await snap('structure');
  await at(8.54);
  await note('从下往上看，外灯罩是第 4 件');
  for (const [i, y] of [630, 493, 340, 243, 101].entries()) {
    await at(8.95 + i * 0.96);
    await move(768, y, 478);
  }
  await advance(16.74);

  await at(1.43, 464);
  await note('点桃色外灯罩，核对左侧选中「零件 4」');
  await move(749, 249);
  await page.mouse.click(749, 249);
  const color = slider('色值');
  await color.waitFor();
  assert.equal(await q('.model3d-part-chip.is-active').innerText(), '零件 4');
  await at(3.67);
  await note('拖动色相条和色盘先试色，再用 HEX 定色');
  await slide('色相', 0, 0.48, 460);
  await drag(135, 270, 315, 244, 405);
  await note('在 HEX 栏输入 #13867D，按回车应用');
  await point(color, true, 507);
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.type('#13867D', { delay: check ? 5 : 93 });
  await page.keyboard.press('Enter');
  await wait(466);
  assert.equal((await color.inputValue()).toUpperCase(), '#13867D');
  await note('把棋盘格滑杆拖到 58% 不透明度');
  await slide('不透明度', 1, 0.58, 780);
  await wait(530);
  await snap('tint');
  const alpha = slider('不透明度百分比');
  if ((await alpha.inputValue()) !== '58%') {
    await point(alpha, true);
    await alpha.fill('58');
    await alpha.press('Enter');
    await wait(497);
  }
  const after = await parts();
  assert.equal(await slider('不透明度').inputValue(), '58');
  assert.equal(after[3].mode, 'BLEND');
  assert.equal(Math.round(after[3].rgba[3] * 100), 58);
  for (const i of [0, 1, 2, 4]) assert.deepEqual(after[i], before[i]);
  await note('本例灯罩有朝内的侧面，原色时也能看到灯芯');
  await at(12.02);
  await note('把「炸开」拖回最左边，合拢后检查配色');
  await slide('炸开程度', 0.95, 0, 861);
  await wait(389);
  await drag(785, 306, 892, 331, 849);
  await wait(667);
  await note('演练只预览改色，先点「截图当前视角」留一张图片');
  await at(15.85);
  await point(appButton('截图当前视角'), true);
  await q('.react-flow__node-image img').waitFor();
  await wait(617);
  await snap('kept');
  assert.equal(captured?.toString('ascii', 1, 4), 'PNG');
  await at(19.15);
  await note('点「保存颜色」后看提示，练习 GLB 保留原色');
  await point(appButton('保存颜色'), true);
  await hidden(true);
  await page.getByText(/演练模式下零件改色已实时预览/).waitFor();
  await snap('preview');
  await at(22.96);
  await hidden(false);
  await point(q('.lightbox-close'), true);
  await pan(-294);
  await advance(27.32);
  await point(nodes.nth(1), true, 550);
  await note('中间的 3D 节点下载原始 GLB，此样例未附带 STL');
  const modelFile = await download();
  assert.ok(modelFile.equals(source), '演练 GLB 应保留原始材质');
  await at(5.1);
  await note('找不到工具栏？按住空格向左拖动画布');
  await pan(-266);
  await point(q('.react-flow__node-image'), true, 578);
  await at(8.03);
  await note('选截图节点，点「下载」保存改色后的 PNG');
  await snap('image-node');
  const pngFile = await download();
  assert.ok(pngFile.equals(captured), '下载图片应与当前视角截图一致');
  await writeFile('.local/lamp-film/tinted.png', pngFile);
  console.log('PNG', pngFile.readUInt32BE(16), pngFile.readUInt32BE(20));
  await at(11.3);
  await pan(266);
  await point(nodes.first(), true, 444);
  await advance(15.21);
  await at(0.65, 923);
  await point(appButton('拆件'), true);
  const nameBox = page.getByLabel(/想拆出的零件/).last();
  await point(nameBox, true, 512);
  await note('建议用顿号分隔大件，只在这里练习填写');
  for (const name of ['底座', '、灯柱', '、柔光灯芯', '、外灯罩', '、顶盖']) {
    await page.keyboard.insertText(name);
    await wait(check ? 51 : 581);
  }
  await snap('names');
  await at(8.47);
  await note('演练固定为这五个零件，输入名称不会改变样例');
  await at(11.71);
  await point(appButton('取消'), true);
  await advance(15.52);
  await comparison(original, exploded, 'data:image/png;base64,' + pngFile.toString('base64'));
  await note('演练交付两份文件　　原色 GLB　＋　改色 PNG');
  await snap('final');
  assert.deepEqual(errors, []);
  assert.deepEqual(requests, []);
  await at(9.59);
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
