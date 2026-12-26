// A local-only fixture for observing the main application's own controls.
import { narrator } from './record-lesson-narration.mjs';
import { chromium } from '../../tupu/node_modules/playwright/index.mjs';
import { createServer } from '../../tupu/node_modules/vite/dist/node/index.js';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
const scratch = resolve('.local/review-host');
async function rig(name, action) {
  await mkdir(scratch, { recursive: true });
  const server = await createServer({
    root: resolve('../tupu'),
    cacheDir: scratch + '/cache',
    configFile: false,
    envFile: false,
    esbuild: { jsx: 'automatic' },
    server: { host: '127.0.0.1', port: 0, hmr: false, watch: null },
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
    viewport: { width: 1536, height: 864 },
    deviceScaleFactor: 1.25,
    locale: 'zh-CN',
    serviceWorkers: 'block',
    colorScheme: 'dark',
    reducedMotion: 'reduce',
    acceptDownloads: false,
  });
  const p = await ctx.newPage();
  p.setDefaultTimeout(4400);
  const notes = [],
    blocked = [],
    errors = [],
    writes = [],
    rooms = [],
    copies = [],
    messages = [];
  const user = {
    id: 53,
    username: 'designer-test',
    displayName: '一禾设计',
    email: 'creator@example.test',
    avatarUrl: null,
    balance: 0,
    emailVerified: true,
    welcomeSeen: true,
    marketEnabled: false,
  };
  const make = (id, label, x, src) => ({
    id,
    type: 'image',
    position: { x, y: 0 },
    data: { name: label, content: src, status: 'idle', origin: 'upload', prompt: '' },
  });
  const files = {
    '/api/files/reading.jpg': await readFile('public/learn/media/speaker-reading.jpg'),
    '/api/files/evening.jpg': await readFile('public/learn/media/speaker-dinner.jpg'),
  };
  const canvas = {
    id: '00000000-0000-4000-8000-000000000099',
    owned: true,
    title: '听见日常 · 两版选稿',
    author: user.username,
    updatedAt: 1700000000000,
    canEdit: true,
    isPublic: false,
    reviewEnabled: false,
    reviewExpiresAt: null,
    data: {
      nodes: [
        make('day', 'A · 午后阅读', 0, Object.keys(files)[0]),
        make('night', 'B · 双人晚餐', 465, Object.keys(files)[1]),
      ],
      edges: [],
      comments: [],
    },
  };
  const data = {
    '/api/auth/me': { user, admin: false, adminRole: null, impersonating: null },
    '/api/auth/channels': { smsEnabled: false, emailEnabled: true },
    '/api/health': {
      ok: true,
      configured: true,
      capabilities: { text: true, image: true, video: true, upload: true },
    },
    '/api/company': { company: null },
    '/api/company/workspace-budget': { scope: 'personal' },
    '/api/models': { models: [] },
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
  const peer = {
    clientId: 'visitor',
    role: 'guest',
    userId: 0,
    name: '',
    displayName: '客户小林',
    avatarUrl: null,
    selection: [],
    cursor: null,
  };
  let host;
  const emit = m => host.send(JSON.stringify(m));
  p.on('pageerror', e => errors.push(e.message.slice(0, 140)));
  await ctx.exposeFunction('localCopy', s => {
    copies.push(s);
    return true;
  });
  await ctx.addInitScript(() => {
    for (const key of ['dock', 'inspire', 'controls']) localStorage.setItem('tapnow.hint.' + key, '1');
    for (const key of ['firstImage', 'autoName', 'review']) localStorage.setItem('tapnow.chint.' + key, '1');
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        writeText: async s => {
          if (!(await window.localCopy(s))) throw Error('local clipboard unavailable');
        },
        write: async () => {
          throw Error('no image clipboard');
        },
      },
    });
    document.execCommand = () => false;
    window.open = () => null;
  });
  await ctx.routeWebSocket('**/*', ws => {
    const u = new URL(ws.url());
    rooms.push(u.pathname);
    if (u.host !== new URL(origin).host || u.pathname !== '/ws/canvas') return ws.close();
    host = ws;
    ws.send(
      JSON.stringify({
        t: 'sync',
        clientId: 'creator',
        doc: { ...canvas.data, title: canvas.title },
        rev: 1,
        peers: [],
        locks: {},
        jobs: [],
        presenter: null,
      }),
    );
    ws.onMessage(raw => {
      const m = JSON.parse(String(raw));
      if (m.t !== 'cursor') messages.push(m);
      if (m.t === 'presenter.claim') emit({ t: 'presenter.state', presenter: 'creator' });
      if (m.t === 'presenter.release') emit({ t: 'presenter.state', presenter: null });
      if (m.t === 'presenter.respond' && m.grant) emit({ t: 'presenter.state', presenter: 'visitor' });
      if (m.t === 'presenter.transfer') emit({ t: 'presenter.state', presenter: m.toClientId });
      if (m.t === 'patch') emit({ t: 'patch.ack', rev: 2 });
    });
  });
  await ctx.route('**/*', async r => {
    const req = r.request(),
      u = new URL(req.url()),
      path = u.pathname;
    if (u.origin !== origin) {
      blocked.push('off-site');
      return r.abort();
    }
    if (req.method() === 'GET') {
      if (files[path]) return r.fulfill({ body: files[path], contentType: 'image/jpeg' });
      if (data[path]) return r.fulfill({ json: data[path] });
      if (path.startsWith('/api/')) return r.fulfill({ status: 404, json: { error: '未提供演练数据' } });
      return r.continue();
    }
    if (req.method() === 'POST' && path === '/api/workflows/' + canvas.id + '/review-share') {
      const enabled = req.postDataJSON().enabled;
      writes.push({ mock: 'review', enabled });

      const reviewExpiresAt = enabled ? new Date(Date.now() + 86400000).toISOString() : null;
      Object.assign(canvas, { reviewEnabled: enabled, reviewExpiresAt });
      return r.fulfill({ json: { reviewEnabled: enabled, reviewExpiresAt } });
    }
    if (path === '/api/replay/events' || path === '/api/workflows/' + canvas.id) {
      writes.push({ mock: path.split('/')[2] });
      return r.fulfill({ json: { ok: true, workflow: canvas } });
    }
    blocked.push(path);
    return r.abort();
  });
  const note = (note, value) => {
    notes.push({ note, value });
    console.log(note, value);
  };
  const by = s => p.getByRole('button', { name: s, exact: true });
  const text = s => p.getByText(s, { exact: true });
  const node = id => p.locator('.react-flow__node[data-id="' + id + '"]');
  const ttl = () =>
    p
      .locator('body')
      .innerText()
      .then(x => x.replaceAll('\n', ' | ').slice(0, 620));
  const shot = s => p.screenshot({ path: scratch + '/' + name + '-' + s + '.png', scale: 'css' });
  const wait = t => p.waitForTimeout(t);
  try {
    await p.goto(origin + '/canvas/' + canvas.id);
    try {
      await node('day').waitFor();
    } catch (e) {
      if (!errors.length || !errors.every(e => e.includes('useState'))) throw e;
      errors.length = 0;
      await p.reload();
      await node('day').waitFor();
    }
    await wait(630);
    await action({
      p,
      by,
      text,
      node,
      note,
      shot,
      wait,
      ttl,
      canvas,
      peer,
      emit,
      writes,
      messages,
      copies,
      rooms,
      origin,
    });
    assert.deepEqual(blocked, []);
    assert.deepEqual(errors, []);
  } catch (e) {
    await shot('failed');
    console.log('failed', await ttl());
    throw e;
  } finally {
    await browser.close();
    await server.close();
    await writeFile(
      scratch + '/' + name + '.json',
      JSON.stringify({ notes, writes, blocked, errors, rooms, messages, copyCount: copies.length }, null, 2),
    );
  }
}

const quick = process.argv.includes('--check');
const talk = [
  [
    '先选一张专用画布',
    '这是一次本机演练。设计师要请客户看两张音箱提案。',
    '只放允许客户看到的内容。检查画布名称和文字，别把内部便签放进来。',
  ],
  [
    '从左侧开启客户演示',
    '在左侧找到分享发布。这里用客户演示。',
    '点复制客户演示链接就会开启分享。先检查画布，再点击。',
  ],
  [
    '分清复制与续期',
    '新开的链接二十四小时后到期。左侧再点一次会续期。',
    '只想取回现有链接，可以打开右上角二维码，点击复制链接。',
  ],
  [
    '确认在线，开始带看',
    '客户进入后，点在线人数，看看谁在场。',
    '已经是演示中，直接讲。没人带看时，才需要点演示。',
  ],
  [
    '把客户带到晚餐版',
    '双击晚餐版，看音箱和桌面。跟随者也能看到这张大图。',
    '按退出键回画布。演示时，别打开不准备给客户看的历史稿。',
  ],
  [
    '留意演示权申请',
    '有人想接手。若申请一直有效，十秒不回应会自动同意。',
    '还没讲完，先选拒绝。想听对方讲时，才选交给他。',
  ],
  [
    '停止带看，保留访问',
    '点演示中，交出演示权。看，在线人数还在。',
    '如果客户需要晚点留言，可以先保持分享，约好收回时间。',
  ],
  [
    '关闭分享，核对影响',
    '要收回链接，点右上角的关闭演示分享。先看还有几位客户在线。',
    '确定关闭会移出在场访客。评论会保留。换客户时，另开一张画布。',
  ],
];
await rig(
  'host',
  async ({ p, by, text, node, note, wait, canvas, peer, emit, writes, messages, copies, origin }) => {
    const dir = scratch + '/';
    const {
      start,
      finish,
      close,
      line,
      point,
      wait: pace,
    } = await narrator({
      page: p,
      talk,
      dir,
      output: (process.argv.includes('--stage') ? dir : 'public/learn/kits/') + 'review-host',
      posterAt: c => c[3].seconds + 2.1,
      check: quick,
    });
    const stage = p.locator('.review-stage'),
      ctrl = p.locator('.review-stage-present'),
      qr = by('演示链接二维码'),
      members = p.locator('.review-stage-count');
    const last = t => messages.filter(e => e.t === t).at(-1);
    try {
      // Keep both proposals in the first view, leaving room above them for the QR popover.
      await p.mouse.move(770, 466);
      await p.keyboard.down('Control');
      await p.mouse.wheel(0, -39);
      await p.keyboard.up('Control');
      await wait(460);
      await start({
        labelStyle: `
  #lesson-info{left:34%;font-size:16px;top:9px;padding:7px 15px}
  .review-qr-frame{position:relative}
  .review-qr-frame>*{visibility:hidden!important}
  .review-qr-frame::after{content:"本机演练";position:absolute;inset:0;display:grid;place-items:center;color:#504f4b;background:#f6f4ee;border-radius:8px;font-size:18px}
  .pricing-preview,.run-btn-cost,.format-total{visibility:hidden!important}
  `,
      });
      await line(0, 1, async () => {
        await point(node('day'), false);
        await pace(950);
        await point(node('night'), false);
      });
      await line(0, 2, () => point(text(canvas.title), false));
      await line(1, 1, async () => {
        await point(by('分享发布'), false);
        await point(text('复制客户演示链接'), false);
      });
      await line(1, 2, async () => {
        await point(text('复制客户演示链接'));
        await by('知道了').waitFor();
        assert(canvas.reviewEnabled);
        assert.equal(copies[0], origin + '/review/' + canvas.id);
      });
      await line(2, 1, async () => {
        await point(p.getByText(/链接 24 小时后自动失效/).last(), false);
        await pace(1900);
        await point(by('知道了'));
      });
      await line(2, 2, async () => {
        await point(qr);
        await pace(720);
        await point(by('复制链接'));
        await pace(880);
        assert.equal(copies.at(-1), origin + '/#/review/' + canvas.id);
        assert.equal(writes.filter(v => v.mock === 'review').length, 1);
        note('二维码面板只复制', true);
        await point(qr);
      });
      await line(3, 1, async () => {
        // The first guest joins an idle room with one member already present.
        emit({ t: 'presenter.state', presenter: 'creator' });
        emit({ t: 'presence.join', peer });
        await text('有 2 人在线').waitFor();
        await point(members);
        await point(text(peer.displayName), false);
        await pace(1750);
        await point(members);
      });
      await line(3, 2, async () => {
        await text('演示中').waitFor();
        await point(ctrl, false);
        assert(!last('presenter.claim'));
        note('客户进入后确认自动带看，不重复点击', true);
        await pace(820);
        await point(node('night'), false);
      });
      await line(4, 1, async () => {
        await node('night').dblclick();
        await wait(430);
        assert.equal(last('focus')?.focus?.nodeId, 'night');
        note('大图跟随', last('focus'));
        await p.mouse.move(1030, 490, { steps: quick ? 2 : 22 });
      });
      await line(4, 2, async () => {
        await p.keyboard.press('Escape');
        await wait(390);
        assert.equal(last('focus')?.focus, null);
        await wait(590);
        await p.keyboard.press('Escape');
        await p.mouse.click(773, 222);
        await wait(280);
        assert.equal(await p.locator('.react-flow__node.selected').count(), 0);
        await pace(420);
      });
      await line(5, 1, async () => {
        emit({
          t: 'presenter.requested',
          fromClientId: 'visitor',
          fromName: peer.displayName,
          expiresAt: Date.now() + 10000,
        });
        await point(by('交给他'), false);
      });
      await line(5, 2, async () => {
        await point(by('拒绝'));
        await wait(185);
        assert.equal(last('presenter.respond').grant, false);
        assert.equal(await ctrl.innerText(), '演示中');
        note('拒绝后仍为演示者', true);
      });
      await line(6, 1, async () => {
        await point(ctrl);
        await text('跟随中').waitFor();
        assert(last('presenter.release'));
        assert(canvas.reviewEnabled);
        note('演示结束未关闭', true);
        await pace(790);
        await point(members, false);
      });
      await line(6, 2, async () => {
        await point(by('分享发布'), false);
        await point(text('关闭客户演示'), false);
        await pace(2000);
        await p.mouse.move(775, 305, { steps: quick ? 3 : 17 });
      });
      await line(7, 1, async () => {
        await point(by('关闭演示分享'));
        await text('关闭演示分享？').waitFor();
        await pace(970);
        await point(p.locator('#review-close-title'), false);
      });
      await line(7, 2, async () => {
        await point(by('确定关闭'));
        await stage.waitFor({ state: 'hidden' });
        assert(!canvas.reviewEnabled);
        note('关闭后已停止', true);
        await p.mouse.move(819, 322, { steps: quick ? 3 : 15 });
      });
      if (!quick) await finish();
    } finally {
      close();
    }
  },
);
