// Run from tupu-cms with ../tupu installed and Chrome available:
// FFMPEG=/path/to/ffmpeg node scripts/record-voice.mjs
// --check only verifies the steps and exports diagnostic screenshots in .local/voice-film.
// --stage exports locally for review before moving the three files into public/learn/recordings.
// Captions are always staged separately as .local/voice-film/basics-video-edit-audio.zh-CN.vtt.
// Review the cues and copy this file alongside the matching MP4 before rebuilding the reader.
// The script expects the 16 local voice clips and the coffee commercial exercise from ../tupu.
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
await mkdir('.local/voice-film', { recursive: true });
const catalog = JSON.parse(await readFile('public/learn/catalog.json'));
const lesson = catalog.find((l) => l.id === 'basics-video-edit-audio');
if (lesson?.steps.length !== 16 || lesson.steps.some((s) => !s.audio || !existsSync('public' + s.audio))) {
  throw Error('视频与配音跟练需要 16 段本地讲解。');
}
// A separate Vite instance and a clean profile ensure only the practice fixture can run.
const root = resolve('../tupu');
const server = await createServer({
  root,
  cacheDir: resolve('.local/voice-film/cache'),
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
page.on('pageerror', (e) => errors.push(e.message));
page.setDefaultTimeout(12000);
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
    videoEdit: true,
    frameImages: true,
  },
  pricing: { yuanPerSecond: 0 },
};

const tts = {
  id: 'qwen-audio-3.1-tts-flash',
  maker: '阿里云',
  provider: 'dashscope',
  output: 'audio',
  inputs: ['text'],
  label: 'Qwen Audio 3.1',
  status: 'enabled',
  featured: true,
  limits: {},
  pricing: {},
};
await page.route('**/api/models*', (r) => r.fulfill({ json: { models: [model, tts] } }));
const jobs = [];
await page.route('**/api/**', (route) => {
  if (
    route.request().method() !== 'GET' &&
    /^\/api\/(video|audio|image|jobs?|upload)\b/.test(new URL(route.request().url()).pathname)
  ) {
    jobs.push(new URL(route.request().url()).pathname);
    return route.abort();
  }
  return route.fallback();
});
const output =
  (process.argv.includes('--stage') ? '.local/voice-film/' : 'public/learn/recordings/') + lesson.id;
const staging = '.local/voice-film/run-' + process.pid;
const wait = (t) => new Promise((done) => setTimeout(done, Math.max(t, 0)));

const titles = [
  '给五秒咖啡广告配一句旁白',
  '把运镜和画面变化分开写',
  '选择改视频或参考生成',
  '先看清晨原片',
  '从原片接出视频节点',
  '写出雨夜暖灯的修改指令',
  '核对改视频模式与时长',
  '回放雨夜样片，对比杯子和镜头',
  '找到提取帧与提取音频',
  '选择旁白的文案来源',
  '在空白处新建音频节点',
  '给广告写一句旁白',
  '试听预置配音',
  '用停顿调整旁白节奏',
  '合成画面和配音，开声音看完',
  '下载成片，检查收尾',
];
const auditions = [];
const audio = lesson.steps.map((s) => 'public' + s.audio);
// Measure decoded PCM independently of MP3 header padding. The two auditions and
// the sixteen voice-overs should never play over one another.
const duration = (file) => {
  const pcm = spawnSync(ffmpeg, [
    '-loglevel',
    'error',
    '-i',
    file,
    '-vn',
    '-ac',
    '1',
    '-ar',
    '8000',
    '-f',
    's16le',
    'pipe:1',
  ]);
  if (pcm.status || !pcm.stdout?.length) throw Error('无法读取录音 ' + file);
  return pcm.stdout.length / 16000;
};
const speechLength = check ? [] : audio.map(duration);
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
  encoder.stdin.on('error', (e) => console.error(e.message));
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

// Relative cues for this edition of the tutorial audio. Reset them against the
// actual chapter transitions and the two moments the demo narration is played.
const transcript = {
  intro: [
    [0, '手里只有一段晨光下的咖啡视频，'],
    [2.94, '怎么拍出雨夜里推门进店的温暖感？'],
    [6.05, '先保留杯子和镜头运动，'],
    [8.13, '换掉窗外的天气和灯光。'],
    [10.54, '再给这段画面配一句旁白，'],
    [12.8, '合成短片，'],
    [13.9, '听听最后一个字落在哪一帧。'],
  ],
  'video-prompt-layers': [
    [0, '图片提示词重在构图与材质，'],
    [3.03, '而视频提示词的核心是时间轴上的变化。'],
    [6.74, '记住四层公式：'],
    [8.38, '保留什么、怎么改或怎么动、'],
    [10.72, '光影效果怎么流转、'],
    [12.53, '最后加上节奏质感，'],
    [14.28, '能大幅减少画面乱飘。'],
  ],
  'edit-vs-ref-video': [
    [0, '在灵感图谱里，'],
    [1.34, '给视频节点连上一段已有视频有两种用法：'],
    [4.82, 'Seedance 2.5 支持直接改视频，'],
    [7.67, '锁住原运镜和主体，'],
    [9.15, '只换背景天气或色调。'],
    [12.28, '参考视频则是借原片动作或风格自由重拍。'],
    [16.54, '节点会自动判断，'],
    [18.24, '也能手动切换。'],
  ],
  'inspect-source-video': [
    [0, '画布左侧已经放好了一段五秒的原视频，'],
    [3.17, '晨光咖啡环绕。'],
    [4.84, '你可以点播放先看一遍原始的清晨窗光效果，'],
    [8.18, '接下来我们把它直接改成雨夜暖灯咖啡馆氛围，'],
    [11.97, '看好了点下一步。'],
  ],
  'branch-edit-video': [
    [0, '点击左侧原视频节点右侧亮起的加号，'],
    [3.56, '选择视频，'],
    [4.6, '建立一条视频到视频的改视频连线。'],
  ],
  'write-edit-prompt': [
    [0, '选中刚建好的下游视频节点，'],
    [2.47, '写清保留什么、要改成什么。'],
    [4.78, '可以直接点下方按钮，'],
    [6.54, '一键填入雨夜咖啡馆改造指令。'],
  ],
  'auto-mode-and-price': [
    [0, '连入原视频后，'],
    [1.44, 'Seedance 2.5 会自动识别'],
    [3.23, '「改视频」或「参考视频」。'],
    [5.58, '改视频时，输出比例和时长跟随原片。'],
    [9.42, '点左下角核对模式，'],
    [11.46, '也可以直接点「生成」。'],
  ],
  'run-video-edit': [
    [0, '点「生成」，'],
    [1.26, '再把新片和原片各放一遍。'],
    [3.78, '看咖啡杯有没有移位，'],
    [5.66, '镜头转动的方向有没有变，'],
    [7.84, '再找找窗外的雨滴和杯身的暖色反光。'],
  ],
  'video-extract-tools': [
    [0, '选中任意已生成的视频节点，'],
    [2.31, '顶部动作栏还藏着超实用的提取工具：'],
    [5.54, '点提取尾帧可以无缝续拍下一镜，'],
    [8.54, '点提取关键帧能拿去做高清海报，'],
    [11.37, '点提取音频，'],
    [12.56, '可以把声音抽成独立节点二次复用。'],
  ],
  'audio-in-storytelling': [
    [0, '画面有了，再加一句有温度的商业旁白，'],
    [3.48, '整条短片立刻有了广告片质感。'],
    [6.31, '灵感图谱内置 Qwen Audio 3.1 配音模型，'],
    [10.49, '提供多种自然中文音色，'],
    [12.98, '既可以直接写词配音，'],
    [14.82, '也可以连上游文本节点批量出旁白。'],
  ],
  'create-audio-node': [
    [0, '现在动手体验配音！'],
    [2.24, '在两个视频节点下方的空白画布处双击，'],
    [5.92, '在弹出菜单里选择音频，'],
    [8.3, '创建一个配音节点。'],
  ],
  'write-audio-script': [
    [0, '选中刚建好的音频节点，'],
    [2.06, '输入一段有画面感的咖啡广告旁白文案，'],
    [5.42, '也可以直接点下方按钮一键填入。'],
  ],
  'run-audio-tts': [
    [0, '点音频节点的「生成」，'],
    [1.76, '用播放条试听。'],
    [3.21, '留意说到「一杯手冲咖啡」前的停顿，'],
    [6.03, '想一想这个停顿和镜头转到杯口的瞬间，'],
    [9.14, '能不能对上。'],
  ],
  'audio-voice-tips': [
    [0, '记住三个让配音更自然的小窍门：'],
    [2.86, '用逗号和句号控制呼吸停顿，'],
    [5.7, '按品牌调性挑不同音色，'],
    [8.34, '并且先拿一两短句试音色，'],
    [10.7, '满意后再合成完整解说。'],
  ],
  'mix-video-audio': [
    [0, '点「合成视频与配音」，'],
    [2.38, '用刚才的旁白替换原声。'],
    [4.84, '保持页面打开，'],
    [6.28, '合好后点「播放成片」。'],
    [8.77, '听完最后一句，'],
    [10.24, '看看收尾的画面停留了多久。'],
  ],
  finish: [
    [0, '点「下载成片」保存有声视频。'],
    [2.92, '旁白比画面长时，'],
    [4.98, '最后一帧会停到话音落下。'],
    [7.17, '想让镜头和声音同时收尾，'],
    [9.72, '可以回到音频节点缩短台词，'],
    [12.5, '再生成配音、重新合成。'],
    [14.9, '原视频和配音仍在画布上。'],
  ],
  demo: [
    [0, '雨夜推门而入，'],
    [1.73, '一杯手冲咖啡的温度，'],
    [3.59, '让城市慢了下来。'],
  ],
};
function subtitles(segments, steps) {
  const format = (ms) => new Date(ms).toISOString().slice(11, 23);
  const vtt = ['WEBVTT'];
  let last = -1;
  for (const { file, start } of segments) {
    const step = steps.find((s) => 'public' + s.audio === file);
    const cues = transcript[step?.id || 'demo'];
    assert.ok(cues, '请核对录音和字幕 ' + file);
    const demoVideo = !step && !file.endsWith('.mp3');
    // The screen-played MP4 has about 40ms of additional encoder delay.
    const base = start + (demoVideo ? 0.04 : 0);
    const length = Math.round(duration(step ? file : 'public/learn/kits/lesson05-narration.mp3') * 100) / 100;
    for (const [i, [offset, text]] of cues.entries()) {
      const from = Math.round((base + offset) * 1000);
      const to = Math.round((base + (cues[i + 1]?.[0] ?? length)) * 1000) - 10;
      assert.ok(from >= last && to > from, '请核对字幕时间 ' + text);
      vtt.push(format(from) + ' --> ' + format(to) + '\n' + text);
      last = to;
    }
  }
  return vtt.join('\n\n') + '\n';
}

async function mux() {
  clearInterval(timer);
  encoder.stdin.end();
  if ((await ready)[0]) throw Error('录屏编码失败');
  // Each segment follows the actual UI transition, including time spent waiting for node focus.

  const segments = [
    ...chapters.map(({ seconds }, i) => ({ file: audio[i], start: seconds + 0.36 })),
    ...auditions,
  ].sort((a, b) => a.start - b.start);
  assert.equal(segments.length, 18);
  await writeFile(staging + '-timing.json', JSON.stringify(segments, null, 2));
  for (const [i, clip] of segments.entries()) {
    const end = clip.start + duration(clip.file);
    const next = segments[i + 1]?.start ?? frame / frameRate;
    assert.ok(end <= next, '配音时间重叠 ' + clip.file);
  }
  const streams = segments.map(
    ({ start }, i) =>
      '[' +
      (i + 1) +
      ':a]aformat=sample_rates=48000:channel_layouts=mono,adelay=' +
      Math.round(1000 * start) +
      ':all=1[s' +
      i +
      ']',
  );
  const mix =
    streams.join(';') +
    ';' +
    segments.map((_, i) => '[s' + i + ']').join('') +
    'amix=inputs=' +
    segments.length +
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
      ...segments.flatMap(({ file }) => ['-i', file]),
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
      '-ss',
      '2',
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
  if (poster.status !== 0 || !existsSync(staging + '.jpg')) throw Error('未能截取封面');
  await mkdir('public/learn/recordings', { recursive: true });
  await writeFile(staging + '.json', JSON.stringify(chapters, null, 2) + '\n');
  const captions = '.local/voice-film/' + lesson.id + '.zh-CN.vtt';
  await writeFile(captions, subtitles(segments, lesson.steps));
  console.log('请核对新字幕并和新录屏一同更新到 public/learn/recordings', captions);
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
const q = (selector) => page.locator(selector);

const step = (n) =>
  q('.tutorial-step-counter')
    .filter({ hasText: new RegExp('^' + n + ' / 16$') })
    .waitFor();
const at = (seconds, quick = 200) => wait(check ? quick : start + seconds * 1000 - now());
const snap = async (name) => {
  if (!check) return;
  await wait(180);
  await page.screenshot({ path: '.local/voice-film/check-' + name + '.png' });
};
const note = async (title) =>
  page.locator('#record-stage').evaluate(
    (el, { n, title }) => {
      const number = document.createElement('strong');
      number.textContent = '第 ' + String(n).padStart(2, '0') + ' 章';
      el.replaceChildren(number, document.createTextNode(title));
    },
    { n: current, title },
  );
async function stage(n) {
  // 主站演练会自动推进。等用户看完当步操作再切片中章节。
  await step(n);
  if (!check && n > 1) await at(speechLength[n - 2] + 0.79);
  current = n;
  await note(titles[n - 1]);
  start = now();
  if (n === 1) clock = start;
  const chapter = {
    seconds: n === 1 ? 0 : Math.round((start - clock + 150) / 10) / 100,
    title: titles[n - 1],
    step: n,
  };
  chapters.push(chapter);
  console.log(chapter);
  await snap(n);
}

const appButton = (name) => page.getByRole('button', { name, exact: true });

// Two silent, pre-recorded local clips. The title sequence occupies the blank part
// of the canvas before step 4 injects the actual source node.
async function opening() {
  await page.evaluate(async () => {
    const el = document.createElement('section');
    el.id = 'record-opening';
    el.innerHTML =
      '<div>咖啡短片　 /　 画面与声音</div><h2>从清晨窗光，到雨夜暖灯</h2><article></article><p>在演练模式里，给五秒广告配上一句旁白。</p>';
    document.body.append(el);
    await Promise.all(
      ['lesson02-video.mp4', 'lesson05-video-edit.mp4'].map(async (file, index) => {
        const clip = document.createElement('video');
        clip.src = '/tutorial/' + file;
        clip.loop = clip.muted = clip.playsInline = true;
        const fig = document.createElement('figure');
        const line = document.createElement('i');
        const cap = document.createElement('figcaption');
        cap.textContent = index ? '雨夜　/　演练样片' : '晨光　/　原片';
        fig.append(clip, line, cap);
        el.querySelector('article').append(fig);
        clip.ontimeupdate = () => {
          line.style.transform = 'scaleX(' + clip.currentTime / clip.duration + ')';
        };
        await clip.play();
      }),
    );
  });
}
async function explain(text, title) {
  await q('#record-opening').evaluate(
    (el, { text, title }) => {
      if (title) el.querySelector('h2').textContent = title;
      el.querySelector('p').textContent = text;
    },
    { text, title },
  );
}
// Supplementary advice in the footage stays separate from Tupu's own controls.
async function caption(text = '') {
  await page.evaluate((text) => {
    document.querySelector('#record-caption')?.remove();
    if (!text) return;
    const el = document.createElement('div');
    el.id = 'record-caption';
    el.textContent = text;
    document.body.append(el);
  }, text);
}
// Enlarge the actual live preview in the recording, leaving the player and all
// its controls in the lesson panel. No second playback or synthetic substitute.
async function closeUp() {
  await q('.tutorial-mix video').evaluate((v) => {
    const canvas = document.createElement('canvas');
    canvas.width = v.videoWidth;
    canvas.height = v.videoHeight;
    canvas.id = 'record-close';
    const context = canvas.getContext('2d');
    document.body.append(canvas);
    const draw = () => {
      context.drawImage(v, 0, 0, canvas.width, canvas.height);
      if (!v.ended && canvas.isConnected) requestAnimationFrame(draw);
    };
    draw();
  });
}

async function advance(time) {
  await at(time - 0.98);
  await caption();
  await point(next, true);
  await stage(current + 1);
}
const videos = q('.react-flow__node video');
const prompt = q('[data-tutorial-target=prompt-input]').last();
const fill = appButton('一键填入示例提示词');
const run = q('[data-tutorial-target=run-btn]').last();
const card = q('.tutorial-concept-item');
async function playNode(node) {
  await point(node, true);
  await node.evaluate((v) => (v.paused ? v.play() : null));
}
async function listen(media, button) {
  if (button) await point(button, true);
  else {
    const box = await media.boundingBox();
    const x = box.x + box.height * 0.47,
      y = box.y + box.height / 2;
    await move(x, y);
    await wait(140);
    await page.mouse.click(x, y);
  }
  const when = (now() - clock) / 1000;
  await media.evaluate((v) => (v.paused ? v.play() : null));
  assert.ok(await media.evaluate((v) => !v.muted && v.volume > 0));
  return when;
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
 #record-opening{position:fixed;z-index:2147483642;top:125px;left:105px;width:979px;color:white;
 pointer-events:none;font:500 22px -apple-system,"PingFang SC",sans-serif}
 #record-opening>div{font-size:18px;font-weight:500;color:#efc687}
 #record-opening h2{font:600 47px/1.5 -apple-system,"PingFang SC",sans-serif;margin:10px 0 27px}
 #record-opening article{display:grid;grid-template-columns:1fr 1fr;gap:17px}
 #record-opening figure{margin:0;position:relative}
 #record-opening figure video{width:100%;display:block;aspect-ratio:16 / 9;border-radius:14px}
 #record-opening figcaption{color:#ddd;font-size:18px;margin-top:17px}
 #record-opening i{display:block;background:#f4ce8d;height:2px;margin-top:8px;transform-origin:left;transform:scaleX(0);transition:transform .24s linear}
 #record-opening p{font-size:25px;color:#ffe3b2;padding:0;margin-top:39px;line-height:1.5}
 body:has(#record-opening) #record-pointer{visibility:hidden}
 #record-caption{position:fixed;left:586px;top:99px;transform:translateX(-50%);pointer-events:none;z-index:2147483641;
 font:500 20px/1.5 -apple-system,"PingFang SC",sans-serif;color:#ffe0ac;white-space:nowrap;
 padding:11px 20px;border-radius:14px;background:#1a1b20f0;border:1px solid #ffdb9b30;box-shadow:0 4px 15px #0f111522}
 #record-close{position:fixed;left:119px;top:166px;width:939px;border-radius:18px;box-shadow:0 5px 28px #0c0c0c58;pointer-events:none;z-index:2147483640}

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
      (event) => (pointer.style.transform = 'translate(' + event.clientX + 'px,' + event.clientY + 'px)'),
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

  await opening();
  if (!check) await record();
  await stage(1);
  await at(6.2);
  await explain('看杯子离画面边缘有多远，留意镜头从哪一侧靠近。');
  await at(12.06);
  await explain('听到最后一个字时，画面还在动吗？');
  await advance(17.8);
  await explain('从第一帧到最后一帧，哪些要动，哪些要保留？', '写出五秒里的变化');
  const lines = [
    '保留　 /　 咖啡杯的位置和缓慢运镜',
    '变化　 /　 窗外的雨滴沿玻璃向下滑落',
    '光影　 /　 加入窗外霓虹和暖色台灯的反光',
    '节奏　 /　 让镜头慢下来，保持移动平稳',
  ];
  for (const [i, t] of [4.2, 7.6, 9.6, 12.1].entries()) {
    await at(t);
    await explain(lines[i]);
    await point(card.nth(i));
  }
  await advance(18.1);
  await explain('这是同一组演练样片。要换场景，先决定要不要保留原镜头。', '这个镜头还要保留吗？');
  await at(3.8);
  await explain('改视频　 /　 沿用原来的杯子和镜头，只改背景与天气。');
  await point(card.first());
  await at(11.4);
  await explain('参考生成　 /　 借用原片的运镜或风格，重新构图。');
  await point(card.last());
  await at(16.45);
  await explain('这次要保留杯子和镜头，选「改视频」。');
  await advance(21.2);
  await q('#record-opening').evaluate((el) => el.remove());
  await caption('画布会在第 4 步载入原片。先看原来的杯子和窗光。');
  await at(3.4, 810);
  await playNode(videos.first());
  await move(963, 532);
  await snap('source');
  await at(9.97);
  await caption('晨光原片约 5 秒，画面从远景推进到杯口。');
  await advance(14.9);
  await at(2.1, 490);
  await caption('从原片右侧的 ＋ 号接出下游，保留左边的原片。');
  await point(videos.first());
  await point(q('[data-tutorial-target=add-right]').first(), true);
  await q('.node-add-picker').waitFor();
  await note('选择「视频」，创建一个相连的空白节点');
  await at(7.7, 300);
  await point(q('.node-add-pick-item').filter({ hasText: '视频' }).first(), true);
  await caption();
  await stage(6);
  await at(1.4, 770);
  await point(prompt);
  await caption('保留咖啡杯和运镜，改动背景、桌面与光线。');
  await at(5.7);
  await point(fill);
  await at(8.94);
  await point(fill, true, 265);
  await caption();
  await stage(7);
  await at(2.1, 810);
  await caption('「跟随原视频」表示沿用原来的比例和时长。');
  await point(q('[title="改视频时，输出的比例和时长跟随原视频"]').last());
  await snap('mode');
  const switchMode = appButton('改成参考生成');
  await at(7.96);
  await caption('下方显示当前模式。我们要改原片，保留「改视频」。');
  await point(switchMode);
  await advance(14.86);
  await at(0.6);
  await point(run, true);
  await note('演练模式使用预制样片，无需调用模型');
  await step(9);
  await wait(810);
  await snap('generated');
  await move(870, 181);
  await page.mouse.click(870, 181);
  await wait(456);
  await caption('先放右边的样片，观察杯身高光和窗外雨滴。');
  await playNode(videos.last());
  await move(960, 525);
  await at(11.15);
  await caption('再放左边的原片，对照杯子大小和镜头移动。');
  await playNode(videos.first());
  await move(937, 533);
  await at(17.62);
  await caption();
  await stage(9);
  await at(0.8);
  await point(videos.last(), true);
  await wait(516);
  await snap('tools');
  await at(3.22);
  await point(appButton('提取帧'), true);
  await wait(459);
  const choice = (name) => q('.video-frame-panel').getByText(name, { exact: true });
  await at(5.84);
  await note('在「提取帧」中选「尾帧」，点「提取到画布」可继续制作');
  await point(choice('尾帧'), true);
  await wait(421);
  await snap('last');
  await at(8.78);
  await note('「自动关键帧」最多选六张。这里先取消，继续做配音');
  await point(choice('自动关键帧'), true);
  await wait(416);
  await snap('frames');
  await at(10.95);
  await point(appButton('取消'), true);
  await wait(312);
  await at(12.53);
  await note('「提取音频」需要原片有音轨。本课的两条视频都是无声样片');
  await point(appButton('提取音频'));
  await advance(17.44);
  await at(0.54, 391);
  await move(858, 181);
  await page.mouse.click(858, 181);
  await caption('只有五秒。把想说的话先念一遍，听听需要多久。');
  await snap('layout');
  await at(9.67);
  await caption('一句短旁白，直接写进音频节点。');
  await point(card.first());
  await at(13.37);
  await caption('已经有文字稿，也可以连接上游文本。');
  await point(card.last());
  await advance(19.3);

  await at(3.67, 783);
  await move(918, 680);
  await page.mouse.dblclick(918, 680);
  await q('.node-picker').waitFor();
  await at(9.75);
  await point(q('.node-picker-item').filter({ hasText: '转语音或上传' }), true);
  await stage(12);
  await at(0.83, 853);
  await point(prompt);
  await note('先点右侧「一键填入示例提示词」');
  await snap('audio');
  await at(6.45);
  await point(fill);
  await at(8.11);
  await point(fill, true, 326);
  await stage(13);
  await at(0.92, 747);
  await point(run, true);
  await caption('演练回放固定旁白，改词或换音色不会改变这段录音。');
  await step(14);
  const voice = q('.audio-frame audio');
  await voice.waitFor();
  await wait(711);
  await snap('playback');
  await at(9.28);
  await caption('雨夜推门而入，一杯手冲咖啡的温度，让城市慢了下来。');
  await at(10.81);
  auditions.push({ file: 'public/learn/kits/lesson05-narration.mp3', start: await listen(voice) });
  await wait(593);
  await snap('listening');
  await voice.evaluate((v) =>
    v.ended ? null : new Promise((resolve) => v.addEventListener('ended', () => resolve(), { once: true })),
  );
  await caption();
  await wait(390);
  await stage(14);
  await at(2.36);
  await caption('用逗号隔开「推门而入」和「一杯手冲咖啡」。');
  await point(card.first());
  await at(4.76);
  await caption('点音频节点下方的音色名称，查看可选音色。');
  await point(q('[aria-label="音色"]'), true);
  await q('.dropdown-panel').waitFor();
  await snap('voices');
  await at(8.61);
  await page.keyboard.press('Escape');
  await caption('正式制作时，可以先用一句短文案试听音色。');
  await point(card.last());
  await advance(14.47);

  await at(1.04, 350);
  await point(appButton('合成视频与配音'), true);
  await caption('保持页面打开。本机合成会用旁白替换原声。');
  await snap('mix');
  await appButton('播放成片').waitFor();
  await caption('开声音看完，等面板自动跳到第 16 步。');
  await snap('ready');
  const preview = q('.tutorial-mix video');
  await at(11.34);
  await point(appButton('播放成片'));
  await at(12.76);
  const started = await listen(preview, appButton('播放成片'));
  await caption('成片放大预览　 /　 听听最后一个字落在哪一帧。');
  await closeUp();
  await snap('watch');
  await step(16);
  await wait(320);
  await stage(16);
  await at(1.07);
  const [file] = await Promise.all([page.waitForEvent('download'), point(appButton('下载成片'), true)]);
  const saved = '.local/voice-film/' + file.suggestedFilename();
  await file.saveAs(saved);
  const info = await preview.evaluate((v) => ({
    w: v.videoWidth,
    h: v.videoHeight,
    seconds: v.duration,
    ended: v.ended,
  }));
  console.log(saved, info);
  assert.equal(info.w, 1280);
  assert.equal(info.h, 720);
  assert.ok(info.ended);
  await caption(
    '已下载　 /　 ' + file.suggestedFilename() + '　　1280 × 720　　' + info.seconds.toFixed(2) + ' 秒',
  );
  auditions.push({ file: saved, start: started });
  await snap('download');
  await at(6.94);
  await caption('样片约 5.04 秒，旁白约 5.26 秒。最后一帧会多停一小会儿。');
  await at(11.32);
  await q('#record-close').evaluate((el) => el.remove());
  await caption('想缩短尾帧停留，可以先把台词缩成「一杯咖啡，让城市慢下来」。');
  await at(14.73);
  await caption('正式制作时，先保存成片，再改词、重新配音和合成。');
  await at(18.8);
  assert.deepEqual(jobs, []);
  assert.deepEqual(errors, []);
  assert.deepEqual(requests, []);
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
