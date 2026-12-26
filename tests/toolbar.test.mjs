import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
import JSZip from 'jszip';
import sharp from 'sharp';
import { inspectPracticeLinks } from '../src/preview.ts';
import { kitFor, kitArchive } from '../reader/canvas-kit.ts';
import {
  tools,
  toolbarPlan,
  checkRole,
  changeTool,
  roles,
  toolbarGuide,
  toolbarId,
  toolbarDrill,
  toolbarFilmUrl,
  toolbarFrame,
  centerCup,
  squareSize,
} from '../reader/toolbar-model.ts';
import { toolbarGuides, toolbarAnswers, toolbarLinks } from '../reader/toolbar-topics.ts';
const course = JSON.parse(await readFile('public/learn/catalog.json', 'utf8')).find(
  (l) => l.id === toolbarId,
);

test('工具栏课使用勘误后的文案和配音，主课换序需要重新审校', async () => {
  assert.deepEqual(toolbarGuide(course), course);
  assert.equal(course.steps.length, 7);
  assert.equal(course.steps[3].id, 'wn7-account-memory');
  assert.match(course.steps[3].body, /当前浏览器/);
  assert.doesNotMatch(JSON.stringify(course), /按账号|永久同步/);
  assert.throws(() => toolbarGuide({ ...course, steps: course.steps.slice().reverse() }), /核对/);
  for (const s of course.steps) assert.ok((await stat('public' + s.audio)).size > 24000);
});

test('七个工具的 128 种组合均保持固定顺序，可单项收放，岗位目标互不混淆', () => {
  assert.equal(tools.length, 7);
  for (let mask = 0; mask < 128; mask++) {
    const on = tools.filter((t, i) => mask & (1 << i));
    const plan = toolbarPlan([...on].reverse());
    assert.deepEqual(plan.primary, on);
    assert.deepEqual(
      plan.more,
      tools.filter((t) => !on.includes(t)),
    );
    assert.equal(new Set([...plan.primary, ...plan.more]).size, 7);
    for (const t of tools) {
      const next = changeTool(on, t);
      assert.equal(next.includes(t), !on.includes(t));
      assert.deepEqual(changeTool(next, t), on);
    }
    for (const [i, r] of roles.entries()) {
      const { ready, missing, extra } = checkRole(on, i);
      assert.equal(ready, on.join() === r.goal.join());
      assert.deepEqual(toolbarPlan([...on.filter((t) => !extra.includes(t)), ...missing]).primary, r.goal);
    }
  }
});
test('工具栏帮助条目允许精确的课堂步骤和实录章节，拦截不存在的章节', () => {
  const rows = [...toolbarGuides, ...toolbarAnswers];
  assert.equal(rows.length, 10);
  assert.equal(new Set(toolbarLinks.map(([id]) => id)).size, rows.length);
  for (const [id, step, ch, label] of toolbarLinks) {
    const t = rows.find((r) => r.id === id);
    assert.equal(t.lessonStep, step);
    assert.equal(t.lessonId, toolbarId);
    assert.ok(rows.some((x) => x.id === t.relatedId));
    assert.ok(label && step >= 1 && step <= 7 && (!ch || (ch >= 1 && ch <= 7)));
  }
  const active = (url) => inspectPracticeLinks('[练习](' + url + ')').active;
  for (const path of [toolbarDrill + '&step=', toolbarFilmUrl + '&chapter=']) {
    for (let n = 0; n <= 8; n++) assert.equal(active(path + n), n > 0 && n < 8 ? 1 : 0);
    assert.equal(active(path + '3&extra=1'), 0);
  }
});
test('随课画布有独立图片、三维灯和短片，方图逐像素等于尾帧右移取景', async () => {
  const kit = kitFor(course);
  const bytes = await kitArchive(kit, async (url) => readFile('public' + url));
  const z = await JSZip.loadAsync(bytes, { checkCRC32: true });
  const {
    workflow: { nodes, edges },
  } = JSON.parse(await z.file('canvas.json').async('string'));
  assert.equal(edges.length, 0);
  assert.deepEqual(
    nodes.map((n) => n.type),
    ['image', 'image', 'model3d', 'video', 'text', 'image', 'image'],
  );
  for (const item of [...kit.sources, ...kit.examples])
    assert.ok(nodes.some((n) => n.data.name === item.label));
  const png = await z.file(nodes.at(-1).data.content).async('nodebuffer');
  const { data, info } = await sharp(png).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const actual = await sharp('public' + toolbarFrame)
    .extract({ top: 0, left: centerCup, width: squareSize, height: squareSize })
    .ensureAlpha()
    .raw()
    .toBuffer();
  assert.equal(info.width, 720);
  assert.equal(info.height, 720);
  assert.ok(actual.equals(data));
});

test('工作台标注发布前需核对的旧说法，区分问题与断言，只引用可见字段名', async () => {
  const { toolbarReview, notesFor } = await import('../src/admin/extensions/editorial.ts');
  const practicePath = course.path;
  const summary = '图片、视频和 3D 节点的工具栏支持自定义。';
  const body = '工具栏偏好会随账号同步。换设备登录后，可以沿用这套布局。';
  assert.equal(toolbarReview({ summary, body }).length, 2);
  assert.match(toolbarReview({ summary })[0], /摘要的自定义范围/);
  assert.match(toolbarReview({ body })[0], /正文的顶栏同步说法/);
  assert.equal(toolbarReview({ practicePath, title: '一次配置，按账号永久同步到所有画布' }).length, 1);
  assert.match(toolbarReview({ title: '工具栏偏好会随账号同步', body })[0], /标题、正文/);
  assert.equal(toolbarReview({ title: '工具栏会随账号同步吗？' }).length, 0);
  assert.equal(toolbarReview({ title: '工具栏不能保证跨设备同步' }).length, 0);
  assert.equal(toolbarReview({ body: '项目里的偏好按账号保存。' }).length, 0);
  assert.equal(toolbarReview({ practicePath }).length, 0);
  assert.ok(notesFor({ summary, body }, null).filter((x) => x.state === 'check').length === 2);
  for (const item of [...toolbarGuides, ...toolbarAnswers])
    assert.deepEqual(toolbarReview({ ...item, practicePath }), []);
});
