import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
import sharp from 'sharp';
import catalog from '../public/learn/catalog.json' with { type: 'json' };
import { md, renderPreview } from '../src/preview.ts';
import {
  sketchId,
  sketchRoute,
  boardHome,
  sheets,
  drawing,
  still,
  marked,
  sketchGuide,
  guide,
  phases,
  phaseAt,
  cropWidth,
  linkAt,
  needed,
  proposal,
  prepare,
  alternate,
  handoff,
} from '../reader/sketch.ts';
const course = catalog.find((x) => x.id === sketchId);
const drill = sketchRoute + '?drill=1';

test('画板课的 15 步、配音文件、练习阶段和一键示例对应同一套线稿', async () => {
  const local = sketchGuide(course);
  assert.equal(course.path, '/app/practice/tupu-commercial-design/design-sketch-board');
  assert.equal(local.steps.length, 15);
  assert.equal(guide.length, 15);
  assert.equal(local.steps[7].id, 'write-sketch-prompt');
  assert.match(local.steps[7].prompt, /香槟金拉丝金属灯罩/);
  assert.equal(local.steps[4].image, drawing);
  assert.equal(local.steps[9].image, still);
  assert.deepEqual(
    local.steps.map((s, i) => phaseAt(i)),
    [0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 2, 2, 3, 3, 4]
  );
  assert.deepEqual(
    phases.map((p) => phaseAt(p[1])),
    [0, 1, 2, 3, 4]
  );
  for (const [i, step] of local.steps.entries()) {
    assert.equal(step.id, course.steps[i].id);
    assert.equal(step.title, guide[i][0]);
    assert.equal(step.body, guide[i][1]);
    assert.ok((await stat('public' + step.audio)).size > 5000);
  }
  for (const file of [drawing, still, marked]) {
    const { width, height } = await sharp('public' + file).metadata();
    assert.deepEqual([width, height], [1280, 960]);
  }
});

test('画质、参考图和材质描述需要分别核对。初次跳入章节只准备好之前的步骤', () => {
  const example = course.steps[7].prompt;
  assert.deepEqual(
    [5, 6, 7, 8, 9].map((i) => needed(linkAt(i, example)).length),
    [3, 2, 2, 1, 0]
  );
  const ready = linkAt(9, example);
  assert.equal(needed({ ...ready, connected: false }).length, 1);
  assert.match(needed({ ...ready, frame: '3:4' })[0], /横版/);
  assert.match(needed({ ...ready, prompt: '   \t' })[0], /说明/);
  assert.deepEqual(['自适应', '4:3', '1:1', '3:4'].map(cropWidth), [100, 100, 75, 56.25]);
});

test('提案区分固定样片和未出图的 B 版，交接说明对应所选材质', () => {
  const plan = { ...proposal(), name: ' \u200b夜读\u202e\r\n ', finish: 0, note: '  核对接头\0 ' };
  assert.deepEqual(prepare(plan), { name: '夜读', finish: 0, note: '核对接头' });
  assert.equal(prepare({ ...plan, finish: -1 }).finish, 0);
  assert.equal(Array.from(prepare({ ...plan, name: '灯💡'.repeat(20) }).name).length, 10);
  assert.match(alternate(plan), /细砂银色铝材/);
  assert.match(handoff(plan), /尚未出图/);
  assert.match(handoff(plan), /核对接头/);
  assert.doesNotMatch(handoff(plan), /[\u202e\r\0]/u);
});

test('画板与批注链接只接受固定入口，草稿预览和本机录像对应', async () => {
  const inventory = JSON.parse(await readFile('public/learn/recordings-index.json'));
  const recording = inventory.find((f) => f.path === course.path);
  const html = renderPreview(
    { title: '材质提案', body: '台灯练习', section: 'academy', practicePath: course.path },
    inventory
  );
  assert.equal(recording.chapters.length, 15);
  assert.deepEqual(
    recording.chapters.map((ch) => ch.step),
    Array.from({ length: 15 }, (_, i) => i + 1)
  );
  for (const link of [drill, boardHome, recording.url, recording.captions])
    assert.ok(html.includes(link), link);
  for (const value of [drill, boardHome, ...Object.values(sheets)])
    assert.ok(md.render('[试做](' + value + ')').includes('href="' + value + '"'));
  for (const value of [
    boardHome + '?sheet=other',
    sheets.trace + '&upload=yes',
    boardHome + 'private',
    drill + '&goto=other',
  ])
    assert.ok(!md.render('[试做](' + value + ')').includes('href='));
  const page = await readFile('public' + boardHome + 'index.html', 'utf8');
  assert.match(page, /connect-src 'none'/);
  assert.equal([...page.matchAll(/(src|href)="(?!\/)/g)].length, 0);
});
