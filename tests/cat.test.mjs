import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
import { inspectPracticeLinks } from '../src/preview.ts';
import {
  catGuide,
  catBrief,
  catId,
  catDrill,
  catFilmUrl,
  setup,
  reference,
  explain,
  replay,
} from '../reader/cat-model.ts';
import {
  catPoster,
  compactShop,
  catChecks,
  defaultOrder,
  noon,
  gold,
  sheet,
  catPractice,
} from '../reader/cat-poster.ts';
import { catLinks, catGuides, catAnswers } from '../reader/cat-topics.ts';
import { kitFor } from '../reader/canvas-kit.ts';

test('起稿、选稿、连接和交稿的 18 步一一对应，单独保留白窗试稿', async () => {
  const lesson = JSON.parse(await readFile('public/learn/catalog.json', 'utf8')).find((l) => l.id === catId);
  const course = catGuide(lesson);
  assert.equal(course.steps.length, 18);
  assert.deepEqual(
    course.steps.map((s) => s.id),
    lesson.steps.map((s) => s.id),
  );
  assert.equal(new Set(course.steps.map((s) => s.title)).size, 18);
  for (const [i, s] of course.steps.entries()) {
    assert.ok(s.title && s.body && s.image);
    assert.equal(s.audio, '/learn/kits/' + catId + '-step-' + (i + 1) + '.mp3');
    assert.ok((await stat('public' + s.audio)).size > 24000);
  }
  const kit = kitFor(course);
  assert.equal(kit.prompt, catBrief);
  assert.deepEqual(
    kit.sources.map((s) => s.url),
    [noon],
  );
  assert.deepEqual(
    kit.examples.map((s) => s.url),
    ['/learn/media/lesson01-t2i-basic.jpg', gold],
  );
});
test('上游主图变化只影响下一次输入，断开后 @image1 不能当图片，改接副本后独立', () => {
  const empty = setup(13);
  assert.equal(reference(empty), undefined);
  const good = { ...empty, wire: 'original', text: '改成冬夜' };
  const previous = replay(good);
  assert.ok(previous.shown);
  assert.equal(previous.replay, '改成冬夜');
  const altered = { ...previous, main: 0, text: '改成雨夜' };
  assert.equal(reference(altered), 0);
  assert.match(explain(altered), /白窗/);
  assert.equal(replay(altered).replay, '改成冬夜');
  const disconnect = { ...altered, wire: 'none', text: '@image1 只换光' };
  assert.match(explain(disconnect), /只剩文字/);
  const copy = { ...disconnect, wire: 'copy', copy: 1 };
  assert.equal(reference(copy), 1);
  assert.equal(explain(copy), '');
  assert.match(explain({ ...copy, text: '    ' }), /写一句/);
  assert.equal(replay(copy).replay, copy.text);
  assert.equal(reference({ ...copy, copy: undefined }), undefined);
});
test('两份橱窗稿保持相同网格，放大只裁照片，图层和来源可追溯', () => {
  for (const light of ['day', 'night'])
    for (const full of [true, false]) {
      const o = { ...defaultOrder, shop: '木窗猫咖', hideIssue: true, lockPhoto: true, full };
      const doc = catPoster(o, light);
      assert.deepEqual(doc.base, { src: sheet, w: 1080, h: 1350 });
      const cat = doc.layers.find((l) => l.id === 'cat');
      assert.equal(cat.src, light === 'day' ? noon : gold);
      assert.equal(doc.sources[1].url, cat.src);
      assert.equal(doc.layers.filter((l) => l.kind === 'text').length, 6);
      assert.deepEqual(catChecks(doc), [true, true, true]);
      const c = cat.crop ?? { x: 0, y: 0, w: 1200, h: 896 };
      const left = cat.x + (c.x * cat.w) / 1200,
        right = left + (c.w * cat.w) / 1200;
      assert.ok(Math.abs(left - (full ? 60 : 0)) < 0.001);
      assert.ok(Math.abs(right - (full ? 1020 : 1080)) < 0.001);
      assert.equal(c.x < 32, full);
      assert.ok(c.x <= 694 && c.x + c.w >= 826 && c.y <= 653 && c.y + c.h >= 740);
      cat.hidden = true;
      assert.deepEqual(catChecks(doc), [true, false, true]);
    }
  assert.equal(compactShop('  木\t窗\n猫咖\u202e  '), '木窗猫咖');
  assert.equal(compactShop('一二三四五六七八九十额外'), '一二三四五六七八九十');
});
test('旧链接与错章不冒充可用练习，13 篇帮助和 FAQ 对到选中的课和对应实录', () => {
  const supported = (url) => inspectPracticeLinks('[动手](' + url + ')').active;
  for (const url of [
    catDrill,
    catFilmUrl,
    catPractice,
    catPractice + '&time=day',
    catPractice + '&time=night',
    ...Array.from({ length: 18 }, (_, i) => catDrill + '&step=' + (i + 1)),
    ...Array.from({ length: 9 }, (_, i) => catFilmUrl + '&chapter=' + (i + 1)),
  ])
    assert.equal(supported(url), 1, url);
  for (const extra of [
    catDrill + '&step=19',
    catFilmUrl + '&chapter=0',
    catFilmUrl + '&chapter=10',
    catPractice + '&time=test',
  ])
    assert.equal(supported(extra), 0);
  const rows = [...catGuides, ...catAnswers];
  assert.equal(rows.length, 13);
  assert.equal(rows.length, new Set(catLinks.map((r) => r[0])).size);
  for (const [id, step, chapter] of catLinks) {
    const e = rows.find((r) => r.id === id);
    assert.equal(e.lessonId, catId);
    assert.equal(e.lessonStep, step);
    assert.ok(!chapter || chapter <= 9);
    assert.ok(rows.some((x) => x.id === e.relatedId));
  }
});
