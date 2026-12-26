// Record the desktop editor from the trusted adjacent checkout using Chrome.
// Static files come from an isolated local Vite server. All APIs, uploads and
// project sockets remain in memory. Image jobs replay fixed lesson samples.
// --check tests actions, no flag stages the narrated film, --install writes the reader assets.
import { chromium } from '../../tupu/node_modules/playwright/index.mjs';
import { createServer } from '../../tupu/node_modules/vite/dist/node/index.js';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import sharp from 'sharp';
import JSZip from 'jszip';
import { findModel } from '../../tupu/server/ai/models.mjs';
import { narrator } from './record-lesson-narration.mjs';
const scratch = resolve('.local/cat-film');
await mkdir(scratch, { recursive: true });
const check = process.argv.includes('--check');
const dir = scratch + '/';
const output = (process.argv.includes('--install') ? 'public/learn/kits/' : dir) + 'cat-studio';
const width = 1536,
  height = 864;
async function run(action) {
  const server = await createServer({
    root: resolve('../tupu'),
    cacheDir: scratch + '/cache',
    configFile: false,
    envFile: false,
    resolve: { alias: { 'ag-psd': resolve('node_modules/ag-psd') } },
    optimizeDeps: { include: ['ag-psd'] },
    plugins: [
      {
        name: 'block-local-api',
        configureServer(v) {
          v.middlewares.use('/api', (_q, s) => s.writeHead(404).end());
        },
      },
    ],
    esbuild: { jsx: 'automatic' },
    server: {
      fs: { allow: [resolve('../tupu'), resolve('node_modules/ag-psd'), scratch] },
      host: '127.0.0.1',
      port: 0,
      hmr: false,
      watch: null,
    },
    logLevel: 'error',
  });
  await server.listen();
  const origin = new URL(server.resolvedUrls.local[0]).origin;
  assert.equal(new URL(origin).hostname, '127.0.0.1');
  const browser = await chromium.launch({
    channel: 'chrome',
    args: [
      '--mute-audio',
      '--disable-background-networking',
      '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1',
    ],
  });
  const ctx = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: 1.25,
    locale: 'zh-CN',
    serviceWorkers: 'block',
    colorScheme: 'dark',
    reducedMotion: 'reduce',
    acceptDownloads: true,
  });
  const p = await ctx.newPage();
  p.setDefaultTimeout(7000);
  const notes = [],
    blocked = [],
    errors = [],
    rooms = [],
    patches = [];
  const user = {
    id: 53,
    username: 'sample',
    displayName: '橘猫练习',
    email: 'local@example.test',
    avatarUrl: null,
    balance: 10000,
    emailVerified: true,
    welcomeSeen: true,
    marketEnabled: false,
  };

  const photos = ['t2i-basic', 't2i', 'i2i'].map((tag) => '/api/files/lesson01-' + tag + '.jpg');
  const files = {};
  for (const path of photos) files[path] = await readFile('public/learn/media/' + path.split('/').pop());
  const tasks = [],
    jobs = new Map();
  const dataNodes = [
    {
      id: 'draft',
      type: 'image',
      position: { x: 0, y: 0 },
      data: {
        name: '窗边橘猫',
        status: 'idle',
        origin: 'manual',
        model: 'doubao-seedream-5-5-261028',
        content: '',
        prompt: '',
      },
    },
  ];
  const canvas = {
    id: '00000000-0000-4000-8000-000000000121',
    owned: true,
    title: '猫咖橱窗 · 午后和落日',
    author: user.username,
    updatedAt: 1700000000000,
    canEdit: true,
    isPublic: false,
    reviewEnabled: false,
    reviewExpiresAt: null,
    data: { nodes: dataNodes, edges: [], comments: [] },
  };
  const models = ['doubao-seedream-5-5-261028'].map(findModel).filter(Boolean);
  const data = {
    '/api/auth/me': { user, admin: false, adminRole: null, impersonating: null },
    '/api/auth/channels': { smsEnabled: false, emailEnabled: true },
    '/api/health': {
      ok: true,
      configured: true,
      capabilities: { text: true, image: true, video: true, upload: true, layerSplit: false },
    },
    '/api/company': { company: null },
    '/api/company/workspace-budget': { scope: 'personal' },
    '/api/models': { models },
    '/api/workspaces': {
      workspaces: [
        {
          id: '00000000-0000-4000-8000-000000000052',
          name: '我的空间',
          isPersonal: true,
          isOwnPersonal: true,
          companyId: null,
          role: 'owner',
        },
      ],
    },
    '/api/navigation-order': { teams: null, folders: {} },
    '/api/workflow-folders': { folders: [] },
    '/api/services': { services: [] },
    '/api/collections': { collections: [] },
    '/api/providers': { designers: [], companies: [] },
    '/api/tags': { tags: [] },
    '/api/banners': { banners: [] },
    '/api/library': { items: [], folders: [] },
    '/api/workflows': { workflows: [canvas], folders: [] },
    ['/api/workflows/' + canvas.id]: { workflow: canvas },
    ['/api/workflows/' + canvas.id + '/review-comments']: { comments: [] },
  };
  p.on('pageerror', (e) => errors.push(e.message.slice(0, 140)));
  await ctx.addInitScript(() => {
    for (const key of ['dock', 'inspire', 'controls']) localStorage.setItem('tapnow.hint.' + key, '1');
    for (const key of ['firstImage', 'autoName', 'review']) localStorage.setItem('tapnow.chint.' + key, '1');

    for (const key of ['tapnow.alignGuideHintSeen', 'tapnow.emptyNodeHintSeen']) localStorage.setItem(key, '1');
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        writeText: async () => {
          throw Error('no clipboard');
        },
        readText: async () => {
          throw Error('no clipboard');
        },
        write: async () => {
          throw Error('no clipboard');
        },
      },
    });
    document.execCommand = () => false;
    window.open = () => null;
    Object.defineProperty(window, 'Notification', {
      value: class {
        static permission = 'denied';
        static async requestPermission() {
          return 'denied';
        }
      },
    });
  });
  let revision = 1;
  await ctx.routeWebSocket('**/*', (ws) => {
    const u = new URL(ws.url());
    rooms.push([u.host, u.pathname]);
    if (u.pathname === '/' && ['127.0.0.1', 'localhost'].includes(u.hostname)) return ws.close();
    if (u.host !== new URL(origin).host) {
      blocked.push('external-websocket');
      return ws.close();
    }
    if (['/', '/ws/rollouts'].includes(u.pathname)) return ws.close(); // reject Vite hot updates and feature subscriptions
    if (u.pathname !== '/ws/canvas') {
      blocked.push('websocket');
      return ws.close();
    }
    const emit = (m) => ws.send(JSON.stringify(m));
    emit({
      t: 'sync',
      clientId: 'host',
      doc: { ...canvas.data, title: canvas.title },
      rev: revision,
      peers: [],
      locks: {},
      jobs: [],
      presenter: null,
    });
    ws.onMessage((raw) => {
      const m = JSON.parse(String(raw));
      if (m.t === 'patch') {
        patches.push(m);
        emit({ t: 'patch.ack', rev: ++revision });
      }
    });
  });
  const note = (note, value) => {
    notes.push({ note, value });
    console.log(note, JSON.stringify(value).slice(0, 910));
  };

  await ctx.route('**/*', async (r) => {
    const req = r.request(),
      u = new URL(req.url()),
      path = u.pathname;
    if (u.origin !== origin) {
      blocked.push('off-site');
      return r.abort();
    }
    if (req.method() === 'GET') {
      if (files[path]) {
        return r.fulfill({ body: files[path], contentType: 'image/jpeg' });
      }
      if (path === '/api/jobs' && u.searchParams.has('ids')) {
        const ids = u.searchParams.get('ids').split(',');
        return r.fulfill({ json: { jobs: ids.map((id) => jobs.get(id)).filter(Boolean) } });
      }
      if (path === '/api/jobs/active' || path === '/api/jobs/completed')
        return r.fulfill({ json: { jobs: [] } });
      if (data[path]) return r.fulfill({ json: data[path] });
      if (path.startsWith('/api/')) {
        return r.fulfill({ status: 404, json: { error: '未提供演练数据' } });
      }
      if (path.startsWith('/fonts/poster/')) return r.fulfill({ contentType: 'text/css', body: '' });
      return r.continue();
    }

    if (req.method() === 'POST' && path === '/api/image' && tasks.length < photos.length) {
      const src = photos[tasks.length];
      tasks.push(req.postDataJSON());
      const jobId = 'lesson-cat-' + tasks.length;
      jobs.set(jobId, { id: jobId, jobId, status: 'succeeded', result: { src } });
      return r.fulfill({ json: { jobId } });
    }
    if (path === '/api/replay/events' || path === '/api/workflows/' + canvas.id) {
      return r.fulfill({ json: { ok: true, workflow: canvas } });
    }
    blocked.push([req.method(), path]);
    return r.abort();
  });
  const by = (name, root = p) => root.getByRole('button', { name, exact: typeof name === 'string' });
  const node = (id) => p.locator('.react-flow__node[data-id="' + id + '"]');
  const state = () =>
    p.evaluate(async () => {
      const x = (await import('/src/state/store.ts')).useCanvasStore.getState();
      return {
        nodes: x.nodes.map((n) => ({
          id: n.id,
          type: n.type,
          pos: n.position,

          prompt: n.data.prompt,
          name: n.data.name,
          src: n.data.content,
          status: n.data.status,
          history: n.data.history?.map((item) => item.content),
          selected: !!n.selected,
        })),
        edges: x.edges.map((e) => [e.source, e.target]),
      };
    });

  try {
    await p.goto(origin + '/canvas/' + canvas.id);
    const src = node('draft');
    try {
      await src.waitFor();
    } catch (e) {
      if (!errors.length || !errors.every((e) => e.includes('useState'))) throw e;
      errors.length = 0;
      await p.reload();
      await src.waitFor();
    }
    await p.waitForTimeout(640);
    await action({ p, by, node, src, files, state, note, photos, tasks });
    assert.deepEqual(blocked, []);
    assert.deepEqual(errors, []);
  } catch (err) {
    await p.screenshot({ path: dir + 'interrupted.png' });
    throw err;
  } finally {
    await browser.close();
    await server.close();
    await writeFile(
      dir + (check ? 'check' : 'film') + '.json',
      JSON.stringify({ notes, tasks, blocked, errors, rooms, patchCount: patches.length }, null, 2),
    );
  }
}

const talk = [
  [
    '白窗台初稿',
    '给猫咖交午后和落日两张图。本机普通画布，任务回放固定样片。',
    '写下橘猫趴在窗台上，点右下角的箭头。第一版，白窗台。',
  ],
  [
    '在原节点改写午后',
    '在原来的输入框里改写。加上木窗台、树影和午后的暖光。',
    '再次点生成。两次都只用了文字，猫的姿势也变了。',
  ],
  [
    '看旧稿，保留新稿',
    '点图右上角的两张，再点左下角的白窗台。尾巴垂在窗边。',
    '按 Esc 回画布。刚才只是看图，主图还是木窗台。',
  ],
  [
    '从右侧加号接出图片',
    '想让猫保持这个睡姿。点午后图右侧的加号，选图片。',
    '把新节点向右拖开。输入框上方的小图，就是连进来的午后图。',
  ],
  [
    '换主图，参考也会换',
    '试试换一张。打开左边的历史，点白窗台，再点设为主图。',
    '选中右边。名字还是窗边橘猫，参考图却换成了白窗台。',
  ],
  [
    '找回木窗午后',
    '先别生成。回左边的历史，选那张有绿叶的，设为主图。',
    '再点右边。对照左边的绿叶和木窗框，检查小图也换回来了。',
  ],
  [
    '用午后图改落日',
    '保留橘猫的姿势和木窗框，只把光线改成金色的落日余晖。',
    '实际创作先看费用。这里回放固定样片，提交时只带了木窗图。',
  ],
  [
    '上游对比，盯住前爪',
    '双击落日图，点上游对比。左边取的是上游当前的主图。',
    '来回移动鼠标，看窗闩和蜷起的前爪。点击画面可以定住。',
  ],
  [
    '按用途命名再下载',
    '按 Esc 回画布。给两个节点改名，分别写上午后和落日。先点午后图。',
    '在苹果电脑上，按住 Command 加选落日。点批量下载，核对压缩包里的两张图。',
  ],
];
const prompts = [
  '一只橘猫趴在窗台上',
  '橘猫午睡，木窗台上有斑驳的树影，窗外绿叶虚化，午后暖光。',
  '保留橘猫的姿势和木窗框，改成金色的落日余晖。',
];
const style = `
 #lesson-info{font-size:17px;top:8px;white-space:pre;padding:6px 16px;border-radius:10px}
 body:has(.hgal-panel) #lesson-info{left:43%}
 #lesson-info::before{content:'普通画布   /   本机模拟   ·   固定样片      ';color:#ffcf85;font-size:15px}
 #lesson-info:empty::after{content:'01   白窗台初稿'}
 .gen-cost,.canvas-topbar .user,.canvas-status,.canvas-topbar-right,.user-avatar,.hgal-infobar-item:nth-last-child(-n+2){visibility:hidden!important}
 #cat-note,#cat-ring{position:fixed;pointer-events:none;z-index:2147483638;box-sizing:border-box}
 #cat-note{left:917px;top:251px;min-width:304px;max-width:390px;padding:19px 22px;border-radius:18px;
   background:#1d1f24f7;border:1px solid #ffffff25;box-shadow:0 8px 20px #04070a20;display:grid;gap:11px;
   color:#f6f6f6;font:550 21px/1.5 "PingFang SC",sans-serif;letter-spacing:0.01em;white-space:pre}
 #cat-note[hidden]{display:none}
 #cat-note[data-view="chip"]{left:311px;top:545px;font-size:18px;width:362px;min-height:114px;grid-template-columns:115px 1fr;align-items:center;gap:15px;padding:14px 16px}
 #cat-note[data-view="key"]{left:856px;top:546px;max-width:362px;}
 #cat-note[data-view="file"]{left:311px;top:546px;max-width:362px;}
 #cat-note img{width:115px;aspect-ratio:4/3;border-radius:9px;object-fit:contain}
 #cat-note strong{color:#ffcf85;font-size:16px;font-weight:600;display:block;margin-bottom:7px}
 #cat-ring{border:2px solid #ffe194;box-shadow:0 0 0 3px #fbba3626;border-radius:10px}
`;
await run(async ({ p, by, node, src, files, state, note, photos, tasks }) => {
  const rec = await narrator({
    page: p,
    talk,
    dir,
    output,
    posterAt: (chapters) => chapters[8].seconds - 1.25,
    check,
  });
  const { point, wait, line } = rec;
  const prompt = p.getByRole('textbox', { name: /生成指令/ });
  const ref = p.locator('.node-prompt-box .input-chip');
  const chip = ref.locator('.chip-thumb');
  const album = p.locator('.hgal-panel');
  const thumb = album.locator('.hgal-thumb');
  const commit = album.locator('.hgal-set-main');
  const counter = src.locator('.frame-btn--count');
  const wipe = album.locator('.hgal-compare');
  const keys = async (str, ms = 84) => {
    for (const ch of str) {
      await p.keyboard.insertText(ch);
      await wait(check ? 5 : ms);
    }
  };
  const shot = async (n) => {
    if (check) {
      await wait(165);
      await p.screenshot({ path: dir + 'check-' + n + '.png', scale: 'css' });
    }
  };
  const move = (x, y, n = 17) => p.mouse.move(x, y, { steps: check ? 2 : n });
  const focus = async (el) =>
    p.evaluate(
      (rect) => {
        let ring = document.getElementById('cat-ring');
        if (!ring) {
          ring = document.createElement('div');
          ring.id = 'cat-ring';
          document.body.appendChild(ring);
        }
        ring.hidden = !rect;
        if (rect)
          Object.assign(ring.style, {
            left: rect.x - 4 + 'px',
            top: rect.y - 4 + 'px',
            width: rect.width + 8 + 'px',
            height: rect.height + 8 + 'px',
          });
      },
      el ? await el.boundingBox() : null,
    );
  const act = async (el) => {
    await el.waitFor();
    await focus(el);
    await wait(330);
    await point(el);
    await wait(175);
    await focus();
  };
  // The magnifier reads the source on the actual live reference chip. It never
  // hardcodes the expected image or modifies the product controls.
  const cue = async (title = '', body = '', view = 'brief') =>
    p.evaluate(
      ([title, body, view]) => {
        let panel = document.getElementById('cat-note');
        if (!panel) {
          panel = document.createElement('div');
          panel.id = 'cat-note';
          document.body.appendChild(panel);
        }
        panel.hidden = !title;
        panel.dataset.view = view;
        panel.replaceChildren();
        if (view === 'chip') {
          const img = document.createElement('img');
          img.src = document.querySelector('.node-prompt-box .input-chip .chip-thumb').src;
          panel.appendChild(img);
        }
        const txt = document.createElement('div'),
          top = document.createElement('strong');
        top.textContent = title;
        txt.append(top, body);
        panel.appendChild(txt);
      },
      [title, body, view],
    );
  const dragTo = async (el, x, y) => {
    const b = await el.boundingBox();
    await move(b.x + b.width * 0.4, b.y + b.height * 0.55);
    await wait(210);
    await p.mouse.down();
    await wait(90);
    await p.mouse.move(x + b.width * 0.4, y + b.height * 0.55, { steps: 30 });
    await p.waitForTimeout(180);
    await p.mouse.up();
    await p.waitForTimeout(380);
  };
  const type = async (n) => {
    await point(prompt);
    await prompt.fill('');
    await wait(190);
    await keys(prompts[n], n ? 94 : 165);
    assert.equal(await prompt.evaluate((f) => f.value ?? f.innerText), prompts[n]);
  };
  const shoot = async (n) => {
    const btn = by('生成');
    const box = await btn.boundingBox();
    assert.ok(box.y + box.height < height - 24);
    await act(btn);
    await move(790, 495);
    const img = p.locator('.image-frame img[src*="' + photos[n] + '"]').first();
    await img.waitFor({ timeout: 9600 });
    await p.waitForTimeout(520);
    const task = tasks[n];
    assert.equal(tasks.length, n + 1);
    assert.equal(task.prompt, prompts[n]);
    if (n < 2) {
      assert.equal(task.inputImage, undefined);
      assert.equal(task.inputImages, undefined);
      assert.equal(task.nodeId, 'draft');
    } else {
      assert.equal(task.inputImage, photos[1]);
      assert.deepEqual(task.inputImages, [photos[1]]);
      assert.equal(task.nodeId, id);
    }
    note('output-' + n, await state());
  };
  const gallery = async () => {
    await point(src, false);
    await wait(230);
    await act(counter);
    await album.waitFor();
    await p.waitForTimeout(410);
    assert.equal(await thumb.count(), 2);
    assert.deepEqual(
      await thumb.evaluateAll((ts) => ts.map((t) => t.querySelector('img').getAttribute('src'))),
      photos.slice(0, 2),
    );
  };
  const choose = async (n) => {
    await act(thumb.nth(n));
    await wait(390);
    assert.equal(await commit.isEnabled(), true);
    await shot('to-' + n);
    await act(commit);
    await album.waitFor({ state: 'hidden' });
    await p.waitForTimeout(490);
    const upstream = (await state()).nodes[0];
    assert.equal(upstream.src, photos[n]);
    assert.equal(upstream.prompt, prompts[1]);
    assert.deepEqual(upstream.history, photos.slice(0, 2));
    note('switch-' + n, upstream);
  };
  const showChip = async (n) => {
    await chip.waitFor();
    const pic = await chip.getAttribute('src'),
      name = await ref.locator('.chip-name').innerText();
    assert.equal(await ref.count(), 1);
    assert.equal(pic, photos[n]);
    assert.equal(name, '@窗边橘猫');
    note('reference', { pic, name });
    await focus(ref);
    await point(chip, false);
    await cue('参考缩略图  /  放大', n ? '木窗台   ·   午后' : '白窗台   ·   初稿', 'chip');
  };
  const exit = async () => {
    await p.keyboard.press('Escape');
    await album.waitFor({ state: 'hidden' });
    await p.waitForTimeout(410);
  };
  const swipe = async (x, y, n) => {
    const b = await wipe.boundingBox();
    await move(b.x + b.width * x, b.y + b.height * y, n);
  };
  const divider = () => album.locator('.hgal-compare-divider').evaluate((el) => el.style.left);
  let id, next;
  try {
    // Reposition the blank node before filming so its expanded composer,
    // the generate button and a later downstream image all fit on screen.
    await dragTo(src, 295, 205);
    await p.mouse.click(1220, 344);
    await p.waitForTimeout(460);
    await rec.start({ labelStyle: style });
    await line(0, 1, async () => {
      await cue('猫咖  /  交稿要求', '同一只猫，同一扇窗\n午后  →  落日');
      await wait(1210);
      await point(src);
      await wait(670);
      await point(prompt, false);
      await shot('01a');
    });
    await line(0, 2, async () => {
      await type(0);
      await shot('01b');
      await shoot(0);
      await cue('第 1 版  /  文生图', '白窗台，尾巴垂下\n没有参考图');
      await shot('01c');
    });
    await line(1, 1, async () => {
      await cue('第 2 版  /  文生图', '午睡，木质窗台\n虚化的绿叶，树影');
      await wait(610);
      await type(1);
      await shot('02a');
    });
    await line(1, 2, async () => {
      await shoot(1);
      const up = (await state()).nodes[0];
      assert.deepEqual(up.history, photos.slice(0, 2));
      await cue('同一个节点  /  两个版本', '只改了文字\n两次都没带参考图');
      await move(531, 431);
      await shot('02b');
    });
    await line(2, 1, async () => {
      await cue();
      await gallery();
      await shot('03a');
      await wait(460);
      await act(thumb.nth(0));
      await wait(510);
      await move(862, 581);
      assert.equal((await state()).nodes[0].src, photos[1]);
      await shot('03b');
    });
    await line(2, 2, async () => {
      await focus(commit);
      await wait(1150);
      await focus();
      await exit();
      await cue('仅浏览  /  Esc 返回', '木窗台仍是主图\n白窗台留在历史');
      await point(src, false);
      assert.equal((await state()).nodes[0].src, photos[1]);
      await shot('03c');
    });
    await line(3, 1, async () => {
      await cue();
      await wait(1060);
      const plus = src.locator('.node-add-wrap.right .react-flow__handle');
      await focus(plus);
      await point(plus, false);
      await wait(640);
      await plus.click({ force: true });
      await focus();
      const menu = p.locator('.node-add-pick-item').filter({ hasText: '图片' }).first();
      await menu.waitFor();
      await wait(650);
      await shot('04a');
      await act(menu);
      await p.waitForTimeout(590);
      const doc = await state();
      id = doc.nodes[1].id;
      next = node(id);
      assert.deepEqual(doc.edges, [['draft', id]]);
      await shot('04b');
    });
    await line(3, 2, async () => {
      await dragTo(next, 870, 205);
      await point(next);
      await p.waitForTimeout(320);
      await showChip(1);
      await shot('04c');
    });
    await line(4, 1, async () => {
      await focus();
      await cue();
      await gallery();
      await wait(550);
      await choose(0);
      await shot('05a');
    });
    await line(4, 2, async () => {
      await point(next);
      await p.waitForTimeout(480);
      await showChip(0);
      await shot('05b');
    });
    await line(5, 1, async () => {
      await focus();
      await cue();
      await wait(460);
      await gallery();
      await wait(480);
      await choose(1);
      await shot('06a');
    });
    await line(5, 2, async () => {
      await point(next);
      await p.waitForTimeout(430);
      await showChip(1);
      await wait(800);
      await move(439, 280);
      await wait(720);
      await point(chip, false);
      await shot('06b');
    });
    await line(6, 1, async () => {
      await focus();
      await wait(400);
      await type(2);
      await shot('07a');
    });
    await line(6, 2, async () => {
      await cue('本机模拟  /  固定样片', '正式操作前先核对费用', 'file');
      await wait(1710);
      await shoot(2);
      await cue('本次提交  /  核对输入', '1 张参考图   ·   木窗午后', 'file');
      await shot('07b');
    });
    await line(7, 1, async () => {
      await cue();
      await point(next, false);
      await next.dblclick();
      await album.waitFor();
      await p.waitForTimeout(490);
      await shot('08a');
      await act(by('上游对比'));
      await wipe.waitFor();
      await wait(380);
      const pair = await wipe.locator('img').evaluateAll((imgs) => imgs.map((i) => new URL(i.src).pathname));
      assert.deepEqual(pair, photos.slice(1));
      note('compare', pair);
      await swipe(0.28, 0.49, 28);
      await shot('08b');
    });
    await line(7, 2, async () => {
      await swipe(0.154, 0.44, 24);
      await wait(530);
      await swipe(0.707, 0.52, 61);
      await wait(410);
      await swipe(0.54, 0.42, 36);
      await wait(400);
      await p.mouse.down();
      await p.mouse.up();
      await wait(240);
      const paused = await divider();
      await swipe(0.66, 0.46, 22);
      await wait(330);
      assert.equal(await divider(), paused);
      assert.ok(Math.abs(parseFloat(paused) - 54) < 1);
      await move(1304, 407);
      await shot('08c');
    });
    const title = async (el, copy) => {
      const label = el.locator('input.node-name-input');
      await focus(label);
      await point(label);
      await label.fill('');
      await keys(copy, 100);
      await wait(200);
      await label.press('Enter');
      await wait(260);
      await focus();
    };
    await line(8, 1, async () => {
      await exit();
      await title(src, '窗边橘猫-午后');
      await title(next, '窗边橘猫-落日');
      await point(src);
      await p.waitForTimeout(360);
      await shot('09a');
    });
    await line(8, 2, async () => {
      await cue('苹果电脑  /  多选', '按住 ⌘ 再点落日图', 'key');
      await wait(820);
      await point(next, false);
      await wait(960);
      await next.click({ modifiers: ['Meta'] });
      const btn = by('批量下载（2）');
      await btn.waitFor();
      await p.waitForTimeout(510);
      await cue();
      await shot('09pair');
      await wait(1050);
      const [dl] = await Promise.all([p.waitForEvent('download'), act(btn)]);
      const name = '猫咖-午后与落日.zip';
      await dl.saveAs(dir + name);
      const zip = await JSZip.loadAsync(await readFile(dir + name), { checkCRC32: true });
      const names = Object.keys(zip.files).sort();
      assert.deepEqual(names, ['窗边橘猫-午后.jpg', '窗边橘猫-落日.jpg']);
      const parts = [];
      for (const [i, key] of names.entries()) {
        const bytes = await zip.file(key).async('nodebuffer');
        assert.ok(bytes.equals(files[photos[i + 1]]));
        const meta = await sharp(bytes).metadata();
        assert.deepEqual([meta.width, meta.height, meta.format], [1200, 896, 'jpeg']);
        parts.push([key, meta.width, meta.height, bytes.length]);
      }
      note('download', { name: dl.suggestedFilename(), parts });
      await move(1326, 517);
      await cue('压缩包  /  两张 1200 × 896', names.join('\n'), 'file');
      await shot('09b');
      assert.equal(tasks.length, 3);
    });
    if (check) {
      // A comparison can later show a different upstream image from the one
      // sent with this result. Confirm both the old submission and the new view.
      await cue();
      await p.keyboard.press('Escape');
      await p.waitForTimeout(460);
      await gallery();
      await choose(0);
      await point(next);
      await p.waitForTimeout(420);
      assert.equal(await chip.getAttribute('src'), photos[0]);
      await next.dblclick();
      await album.waitFor();
      await p.waitForTimeout(310);
      await act(by('上游对比'));
      await wipe.waitFor();
      const seen = await wipe.locator('img').evaluateAll((ns) => ns.map((n) => new URL(n.src).pathname));
      await shot('audit-after');
      assert.deepEqual(seen, [photos[0], photos[2]]);
      assert.deepEqual(tasks[2].inputImages, [photos[1]]);
      await exit();
      await point(next);
      await p.waitForTimeout(420);
      const [saved] = await Promise.all([p.waitForEvent('download'), act(by('下载'))]);
      const bytes = await readFile(await saved.path());
      assert.ok(bytes.equals(files[photos[2]]));
      assert.equal(tasks.length, 3);
      note('audit-after', {
        seen,
        submitted: tasks[2].inputImages,
        name: saved.suggestedFilename(),
        bytes: bytes.length,
        identical: true,
      });
    } else {
      await rec.finish();
      const chapters = JSON.parse(await readFile(output + '.json'));
      for (const row of chapters.slice(1)) row.seconds = Number((row.seconds + 0.11).toFixed(2));
      await writeFile(output + '.json', JSON.stringify(chapters, null, 2) + '\n');
      const path = output + '.zh-CN.vtt';
      await writeFile(path, captionLayout(await readFile(path, 'utf8')));
    }
  } finally {
    rec.close();
  }
});
function captionLayout(raw) {
  const [head, ...items] = raw.trim().split('\n\n');
  assert.equal(head, 'WEBVTT');
  assert.equal(items.length, talk.length * 2);
  return (
    [
      head,
      ...items.map((block, i) => {
        const [time, ...text] = block.split('\n');
        const words = text.join('');
        const cuts = [...words.matchAll(/[，。、？]/g)].map((m) => m.index + 1).filter((k) => k < words.length);
        const mid =
          cuts.sort((a, b) => Math.abs(words.length - 2 * a) - Math.abs(words.length - 2 * b))[0] ||
          Math.round(words.length / 2);
        const lines = words.slice(0, mid) + '\n' + words.slice(mid);
        const pos =
          i === 6
            ? 'line:14% position:76% size:48%'
            : [16, 17].includes(i)
              ? 'line:78% position:52% size:73%'
              : [0, 1, 2, 3, 5, 6].includes(i)
                ? 'line:64% position:74% size:50%'
                : [4, 8, 10, 14, 15].includes(i)
                  ? 'line:75% position:50% size:72%'
                  : 'line:79% position:27% size:52%';
        return time + ' ' + pos + '\n' + lines;
      }),
    ].join('\n\n') + '\n'
  );
}
