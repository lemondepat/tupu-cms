import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { kitFor } from '../reader/canvas-kit.ts';
import { inspectPracticeLinks } from '../src/preview.ts';
import {
  facadeId,
  facadeGuide,
  facadeDrill,
  facadeEditor,
  facadeFilmUrl,
  finalShot,
  raw,
  sunset,
  printCheck,
  facadeChecks,
  measure,
  house,
  curveStudy,
  stageOf,
  lightBrief,
} from '../reader/facade-model.ts';
import { facadeGuides, facadeAnswers, facadeLinks } from '../reader/facade-topics.ts';
const catalog = JSON.parse(await readFile('public/learn/catalog.json', 'utf8'));
test('建筑课保留真实14步顺序，换光样片和两个交付用途分开', async () => {
  const source = catalog.find((l) => l.id === facadeId);
  const lesson = facadeGuide(source);
  assert.deepEqual(
    lesson.steps.map((s) => s.id),
    source.steps.map((s) => s.id),
  );
  assert.deepEqual(
    lesson.steps.map((_, i) => stageOf(i)),
    [0, 0, 1, 0, 1, 2, 3, 2, 2, 3, 3, 3, 3, 3],
  );
  assert.doesNotMatch(JSON.stringify(lesson), /直接满足|一键升级|一键高清定稿|零破坏|必备|直接粘贴即可/);
  for (const step of lesson.steps) assert.ok((await readFile('public' + step.audio)).length > 24000);
  const kit = kitFor(lesson);
  assert.equal(kit.prompt, lightBrief);
  assert.deepEqual(
    [...kit.sources, ...kit.examples].map((f) => f.url),
    [raw, finalShot, sunset],
  );
});
test('按实际宽度算印刷像素，边界向上取整，不把尺寸标记当图片内容', () => {
  const a = printCheck(1280, 960, 100, 300);
  assert.equal(a.need, 1182);
  assert.equal(a.pass, true);
  assert.equal(a.h, 75);
  assert.equal(printCheck(1280, 960, 210, 300).need - 1280, 1201);
  assert.equal(printCheck(1280, 960, 108, 300).pass, true);
  assert.equal(printCheck(1280, 960, 109, 300).pass, false);
  assert.equal(printCheck(300, 240, 25.4, 300).need, 300);
  for (const v of [-1, 0, 0.00001, NaN, Infinity, undefined, '300', 10000]) {
    assert.equal(printCheck(1280, 960, v, 300), undefined);
    assert.equal(printCheck(1280, 960, 100, v), undefined);
  }
});
test('全图调色和两组实际笔迹独立，局部完全擦除后取消完成标记', () => {
  const blank = () => ({ curves: {}, temperature: 0 });
  const first = house(blank, true),
    second = house(blank),
    third = curveStudy(blank);
  assert.equal(first.localGrade.strokes.length, 1);
  assert.equal(second.localGrade.strokes.length, 2);
  assert.deepEqual(facadeChecks(second, true), [true, true, true]);
  assert.deepEqual(facadeChecks(second, false), [true, false, false]);
  assert.deepEqual(third.grade.curves.rgb, [
    { x: 0, y: 16 },
    { x: 128, y: 128 },
    { x: 255, y: 236 },
  ]);
  assert.equal(third.localGrade, undefined);
  const d = { width: 1280, data: new Uint8ClampedArray(1280 * 960 * 4) };
  assert.equal(measure(d, 1).black, 100);
  d.data.fill(255);
  assert.equal(measure(d, 0).white, 100);
  assert.equal(measure(d, 1).black, 0);
});
test('草稿中调色实录和本机练习只接受本课有限章号，静态帮助与答疑均有对应动作', () => {
  const valid = [
    facadeDrill,
    facadeEditor,
    facadeFilmUrl,
    ...Array.from({ length: 14 }, (_, i) => facadeDrill + '&step=' + (i + 1)),
    ...Array.from({ length: 9 }, (_, i) => facadeFilmUrl + '&chapter=' + (i + 1)),
  ];
  const inspect = (target) => inspectPracticeLinks('[看一看](' + target + ')');
  for (const link of valid) assert.equal(inspect(link).active, 1, link);
  for (const link of [
    facadeDrill + '&step=0',
    facadeFilmUrl + '&chapter=10',
    facadeEditor + '&next=other',
    facadeDrill + '&step=15',
  ])
    assert.equal(inspect(link).active, 0, link);
  const rows = [...facadeGuides, ...facadeAnswers];
  assert.equal(rows.length, facadeLinks.length);
  for (const [id, step, film] of facadeLinks) {
    const r = rows.find((r) => r.id === id);
    assert.equal(r.lessonStep, step);
    assert.equal(r.lessonId, facadeId);
    assert.ok(rows.some((o) => o.id === r.relatedId));
    if (film) assert.ok(film >= 1 && film <= 9);
  }
});
