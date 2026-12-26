// See scripts/record-lesson-narration.mjs for the recording dependencies.
import { narrator } from './record-lesson-narration.mjs';
// Offline main-app drill. Use --check for a fast UI audit or --stage for a
// review copy in .local/agent-field. Requires macOS say, Chrome and FFmpeg.
import { chromium } from '../../tupu/node_modules/playwright/index.mjs';
import { createServer } from '../../tupu/node_modules/vite/dist/node/index.js';
import { mockApi, workflow } from '../../tupu/scripts/test/layerSplitMenu.browser.mjs';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { mkdir, readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';

const check = process.argv.includes('--check');
await mkdir('.local/agent-field', { recursive: true });
const catalog = JSON.parse(await readFile('public/learn/catalog.json'));
const lesson = catalog.find(l => l.id === 'whatsnew-agent-v2');
if (lesson?.steps.length !== 8 || lesson.steps.some(s => !s.audio || !existsSync('public' + s.audio))) {
  throw Error('Agent 引用跟练需要与步骤对应的 8 段本地讲解。');
}
// A separate Vite instance and a clean profile ensure only the practice fixture can run.
const root = resolve('../tupu');
const server = await createServer({
  root,
  cacheDir: resolve('.local/agent-field/cache'),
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

const events = [];

const button = (name, root = page) => root.getByRole('button', { name, exact: true });
const panel = page.locator('.tutorial-panel'),
  next = () => button('下一步', panel).click();

const tiers = ['standard', 'advanced', 'flagship'].map((tierKey, i) => ({
  tierKey,
  label: ['标准', '高级', '旗舰'][i],
  vision: true,
  perMTokYuan: { input: 1, output: 1, cacheHit: 0 },
}));
await page.route('**/api/agent/tiers', r => r.fulfill({ json: { tiers } }));
await page.route('**/api/agent/sessions**', r => r.fulfill({ json: { sessions: [] } }));
await page.route('**/*', r => {
  const url = new URL(r.request().url());
  if (!r.request().url().startsWith(origin)) return r.abort();
  if (url.pathname.startsWith('/api/')) events.push([r.request().method(), url.pathname]);
  if (url.pathname.startsWith('/api/agent/') && r.request().method() !== 'GET') return r.abort();
  return r.fallback();
});
page.setDefaultTimeout(5000);
const dir = '.local/agent-field/';
const talk = [
  [
    '同样的名字，为什么引用没生效？',
    '同样写着海报的名字，为什么一份指令选中了素材，另一份却没有？',
    '我们用花展海报做一次演练。',
  ],
  ['打开灵感 Agent', '点左边的打开按钮。', '右侧是对话框，发送前先检查底部的两个选项。'],
  [
    '分清模型档位和生成方式',
    '先看标准、高级和旗舰。这里选择的是对话模型。',
    '换一个档位，并不会关闭自动生成。',
  ],
  ['先切换到手动确认', '如果只想先审方案，请把自动生成切换到手动确认。', '对话仍可能计费，画布也可能改变。'],
  [
    '从标题查看历史对话',
    '点面板顶部的标题，可以查看这张画布的对话历史。',
    '这是一次空白演练，我们把精力放在输入框上。',
  ],
  ['检查示范指令里的素材名', '点左边的示范按钮。虽然文案写着海报的名字，', '但输入框上方还没有素材标签。'],
  ['从候选列表选择海报', '重新输入艾特符号，在列表里选中海报。', '看到输入框上方多出来的素材标签了吗？'],
  [
    '补齐横幅、开屏和交付顺序',
    '写清横幅和开屏的尺寸、需要保留的细节，再说明第一轮只要方案。',
    '最后，检查素材标签和手动确认。演练到这里就可以了。',
  ],
];
const { start, finish, close, line, point, wait } = await narrator({
  page,
  talk,
  dir,
  check,
  output: (process.argv.includes('--stage') ? dir : 'public/learn/recordings/') + lesson.id,
  posterAt: chapters => chapters[7].seconds + 5.7,
});
const box = page.locator('textarea.inspire-input'),
  chip = page.locator('.inspire-input-images');
const mode = page.locator('button[title^="选择灵感 Agent 是"]'),
  tier = page.locator('.agent-tier-dd button');
const pencil = async text => {
  for (const c of text) {
    await page.keyboard.insertText(c);
    if (!check) await wait(57);
  }
};
try {
  await page.goto(origin.slice(0, -1) + lesson.path);
  await panel.waitFor();
  await start();
  await line(0, 1);
  await line(0, 2, () => point(button('下一步', panel)));
  await line(1, 1, () => point(panel.locator('[data-tutorial=agent-toggle]')));
  await button('下一步', panel).waitFor();
  assert.equal(await mode.innerText(), '自动生成');
  await line(1, 2, () => point(tier, false));
  await line(2, 1, () => point(tier));
  await line(2, 2, () => point(page.getByText('高级', { exact: true }).last()));
  assert.equal(await mode.innerText(), '自动生成');
  await next();
  await line(3, 1, async () => {
    await point(mode);
    await wait(900);
    await point(page.getByText('手动确认', { exact: true }).last());
  });
  assert.equal(await mode.innerText(), '手动确认');
  await line(3, 2, () => point(mode, false));
  await next();
  const title = page.getByTitle('切换历史对话');
  await line(4, 1, () => point(title));
  await page.locator('.inspire-history-empty').waitFor();
  await line(4, 2, async () => {
    await point(title);
    await next();
  });
  await line(5, 1, () => point(button('一键填入多步编排示范指令', panel)));
  assert.match(await box.inputValue(), /@品牌参考/);
  assert.equal(await chip.count(), 0);
  await line(5, 2, () => point(box, false));
  await line(6, 1, async () => {
    await point(box);
    await box.fill('请参考 ');
    await box.pressSequentially('@');
    const ref = page.locator('.inspire-mention-item').first();
    await point(ref, false);
    await wait(850);
    await ref.click();
    await chip.waitFor();
  });
  await line(6, 2, () => point(chip, false));
  await line(7, 1, async () => {
    await box.press('End');
    await pencil(
      '做官网横幅 16:9 和手机开屏 9:16 各一张。保留花瓣与蓝色标题，横版右侧留白。第一轮只写构图清单，不出图。',
    );
  });
  await line(7, 2, async () => {
    await point(chip, false);
    await wait(800);
    await point(mode, false);
  });
  assert.equal(await chip.count(), 1);
  assert.ok(await page.locator('.inspire-send').isDisabled());
  assert.equal(await mode.innerText(), '手动确认');
  assert.ok(
    !events.some(
      ([method, path]) =>
        method !== 'GET' && (/^\/api\/agent\//.test(path) || ['/api/upload', '/api/image'].includes(path)),
    ),
  );
  assert.deepEqual(errors, []);
  await page.screenshot({ path: dir + 'final.png' });
  if (!check) await finish();
  else console.log('演练核对通过');
} finally {
  close();
  await page.close();
  await b.close();
  await server.close();
}
