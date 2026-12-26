// Isolated review guest only. Vite serves static application assets on loopback.
// The workflow, identity, presentation events and comment stay in memory.
import { chromium } from '@playwright/test';
import { createServer } from '../../tupu/node_modules/vite/dist/node/index.js';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';

const id = '00000000-0000-4000-8000-000000000087';
const path = '/api/workflows/' + id;
const guest = '客户小林';
const images = ['/api/files/810-reading.jpg', '/api/files/811-dinner.jpg'];
const workflow = {
  id,
  title: '听见日常 · 两版选稿',
  author: '一禾设计',
  canEdit: false,
  reviewEnabled: true,
  isPublic: false,
  updatedAt: 1700000000000,
  data: {
    nodes: images.map((content, i) => ({
      id: i ? 'b' : 'a',
      type: 'image',
      position: { x: 445 * i, y: 0 },
      data: {
        name: i ? 'B · 双人晚餐' : 'A · 午后阅读',
        content,
        status: 'idle',
        origin: 'uploaded',
        prompt: '',
      },
    })),
    edges: [],
  },
};
const member = {
  clientId: 'designer',
  role: 'member',
  userId: 87,
  name: 'designer',
  displayName: '一禾设计',
  cursor: { x: 390, y: -27 },
  selection: [],
  avatarUrl: null,
};
const overview = { x: 402, y: 100, w: 1012, h: 569, zoom: 1.5 };
const closeup = { x: 673, y: 100, w: 677, h: 380, zoom: 2.25 };
export async function guestWalkthrough(dir, actions) {
  await mkdir(dir, { recursive: true });
  const files = new Map();
  for (const [index, file] of ['speaker-reading', 'speaker-dinner'].entries()) {
    files.set(images[index], await readFile('public/learn/media/' + file + '.jpg'));
  }
  const server = await createServer({
    root: resolve('../tupu'),
    cacheDir: resolve(dir, 'film-cache'),
    configFile: false,
    envFile: false,
    esbuild: { jsx: 'automatic' },
    server: { host: '127.0.0.1', port: 0, hmr: false, watch: null },
    logLevel: 'error',
  });
  await server.listen();
  const blocked = [],
    errors = [],
    notes = [],
    comments = [];
  let browser, page;
  try {
    const origin = server.resolvedUrls.local[0];
    assert.equal(new URL(origin).hostname, '127.0.0.1');
    browser = await chromium.launch({
      channel: 'chrome',
      args: [
        '--force-device-scale-factor=1.25',
        '--mute-audio',
        '--disable-background-networking',
        '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1',
      ],
    });
    const context = await browser.newContext({
      viewport: { width: 1536, height: 864 },
      deviceScaleFactor: 1.25,
      serviceWorkers: 'block',
      locale: 'zh-CN',
      colorScheme: 'light',
      reducedMotion: 'reduce',
      acceptDownloads: false,
    });
    const routes = new Map(
      Object.entries({
        '/api/auth/me': { user: null, admin: false, adminRole: null, impersonating: null },
        '/api/auth/channels': { smsEnabled: false, emailEnabled: true },
        '/api/health': { ok: true, configured: true, capabilities: {} },
        '/api/version': { version: 'v0.1.23' },
        '/api/models': { models: [] },
        '/api/workspaces': { workspaces: [] },
        [path]: { workflow },
        [path + '/review-comments']: { comments },
      }),
    );
    await context.route('**/*', r => {
      const req = r.request(),
        u = new URL(req.url()),
        k = u.pathname;
      if (u.origin + '/' === origin) {
        if (req.method() === 'GET') {
          if (!k.startsWith('/api/')) return r.continue();
          if (files.has(k)) return r.fulfill({ body: files.get(k), contentType: 'image/jpeg' });
          if (routes.has(k)) return r.fulfill({ json: routes.get(k) });
        }
        if (req.method() === 'POST' && k === '/api/replay/events') return r.fulfill({ json: { ok: true } });
        if (req.method() === 'POST' && k === path + '/review-comments' && !comments.length) {
          const { authorName, content, x, y } = req.postDataJSON();
          if (authorName === guest && content && Number.isFinite(x) && Number.isFinite(y)) {
            const comment = {
              id: 'demo-pin',
              authorName,
              authorUserId: null,
              content,
              x,
              y,
              ts: Date.now(),
              replies: [],
            };
            comments.push(comment);
            return r.fulfill({ json: { comment, authorToken: 'only-an-in-memory-example' } });
          }
        }
      }
      blocked.push(req.method() + ' ' + k);
      return r.abort();
    });
    await context.routeWebSocket('**/*', r => {
      blocked.push('unexpected connection');
      return r.close();
    });
    await context.addInitScript(
      ({ overview, member }) => {
        // All inbound events here are synthetic. No WebSocket handshake, clipboard
        // access, other tab or sharing is required to demonstrate guest controls.
        const room = { unexpected: [], renamed: [], socket: null };
        window.localReview = room;
        const reject = () => room.unexpected.push('clipboard or share');
        window.open = () => {
          reject();
          return null;
        };
        navigator.share = async () => reject();
        Object.defineProperty(navigator, 'clipboard', {
          value: { write: async () => reject(), writeText: async () => reject() },
        });
        class LocalRoom extends EventTarget {
          static CONNECTING = 0;
          static OPEN = 1;
          static CLOSING = 2;
          static CLOSED = 3;
          readyState = 0;
          constructor(address) {
            super();
            const u = new URL(address);
            if (u.host !== location.host) {
              room.unexpected.push('non-local socket');
              return;
            }
            if (u.pathname === '/') return; // Vite development client
            if (u.pathname !== '/ws/canvas' || u.searchParams.get('as') !== 'guest') {
              room.unexpected.push('unexpected role');
              return;
            }
            room.socket = this;
            setTimeout(() => {
              if (this.readyState !== 0) return;
              this.readyState = 1;
              this.onopen?.(new Event('open'));
              this.receive({
                t: 'sync.review',
                clientId: 'demo-guest',
                peers: [member],
                presenter: member.clientId,
                view: overview,
                focus: null,
                updatedAt: 1700000000000,
              });
            }, 100);
          }
          receive(data) {
            if (this.readyState === 1)
              this.onmessage?.(new MessageEvent('message', { data: JSON.stringify(data) }));
          }
          send(raw) {
            const message = JSON.parse(raw);
            if (message.t === 'guest.rename') room.renamed.push(message.name);
            else if (!['focus', 'cursor'].includes(message.t)) room.unexpected.push(message.t);
          }
          close(code = 1000, reason = '') {
            if (this.readyState === 3) return;
            this.readyState = 3;
            this.onclose?.(new CloseEvent('close', { code, reason }));
          }
        }
        Object.defineProperty(window, 'WebSocket', { value: LocalRoom });
      },
      { overview, member },
    );
    page = await context.newPage();
    page.setDefaultTimeout(10000);
    page.on('pageerror', e => errors.push(e.message.slice(0, 150)));
    page.on('download', () => blocked.push('unexpected download'));
    await page.goto(origin + 'review/' + id);
    await page.getByRole('dialog').waitFor();
    await page.getByRole('button', { name: '有 2 人在线' }).waitFor();
    await page.locator('.react-flow__node img').evaluateAll(imgs => Promise.all(imgs.map(el => el.decode())));
    await page.waitForTimeout(600);
    const send = data => page.evaluate(d => window.localReview.socket.receive(d), data);
    const end = () => page.evaluate(() => window.localReview.socket.close(1008, 'review closed'));
    const verify = async () => {
      assert.deepEqual(blocked, []);
      assert.deepEqual(errors, []);
      assert.deepEqual(await page.evaluate(() => window.localReview.unexpected), []);
      assert.equal(await page.evaluate(() => window.localReview.renamed.at(-1)), guest);
      assert.equal(comments.length, 1);
      assert.equal(comments[0].authorName, guest);
      assert.ok(comments[0].x > 445 + 360, '图钉应在晚餐版右侧空白处');
    };
    await actions({ page, send, end, verify, guest, overview, closeup, member, notes, comments });
  } catch (e) {
    await page?.screenshot({ path: dir + 'guest-failure.png', scale: 'css' }).catch(() => {});
    throw e;
  } finally {
    await browser?.close();
    await server.close();
    await writeFile(dir + 'recording.json', JSON.stringify({ blocked, errors, notes, comments }, null, 2));
  }
}
