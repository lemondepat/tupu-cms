import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
import sharp from 'sharp';
import catalog from '../public/learn/catalog.json' with { type: 'json' };
import { md, renderPreview } from '../src/preview.ts';
import { kitArchive, kitFor } from '../reader/canvas-kit.ts';
import JSZip from 'jszip';
import {
  framesId,
  framesPractice,
  stillsUrl,
  extraUrl,
  coffeeUrl,
  frameGuide,
  guide,
  partAt,
  cameraAt,
  cameraTips,
  orderAt,
  classify,
  wireTip,
  checkClip,
  frameNum,
  lastMoment,
  seekFrame,
  printable,
} from '../reader/frames.ts';
const course = catalog.find((x) => x.id === framesId);

test('咖啡镜头的四段练习、两张原图、15 章和独立配音均对应主站步骤', async () => {
  const plan = frameGuide(course);
  assert.equal(plan.path, '/app/practice/tupu-basics/basics-video-frames');
  assert.equal(plan.video, coffeeUrl);
  assert.equal(plan.steps.length, 15);
  assert.equal(plan.steps[8].id, 'write-video-prompt');
  assert.match(plan.steps[8].prompt, /蒸汽/);
  assert.deepEqual(
    plan.steps.map((s, i) => partAt(i)),
    [0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 3],
  );
  for (const [i, s] of plan.steps.entries()) {
    assert.equal(s.title, guide[i][0]);
    assert.ok((await stat('public' + s.audio)).size > 10_000);
  }
  const kit = kitFor(plan);
  assert.equal(kit.prompt, plan.steps[8].prompt);
  assert.equal(kit.sources.length, 2);
  for (const src of kit.sources) {
    const { width, height } = await sharp('public' + src.url).metadata();
    assert.deepEqual([width, height], [1920, 1080]);
  }
  const zip = await JSZip.loadAsync(await kitArchive(kit, async (url) => readFile('public' + url)));
  const { workflow } = JSON.parse(await zip.file('canvas.json').async('string'));
  assert.deepEqual(workflow.nodes.find((x) => x.id === 'exercise').data.params, {
    duration: 5,
    size: '1280x720',
    audio: false,
  });
});
test('单图起拍、接反、多图、参考音频和 Mini 各自给出明确纠正方式', () => {
  const s = orderAt(7);
  assert.equal(classify(orderAt(4)), 'none');
  assert.equal(classify(orderAt(6)), 'one');
  assert.equal(classify(s), 'pair');
  assert.equal(wireTip(s), '');
  for (const [patch, re] of [
    [{ links: [1, 0] }, /特写排在/],
    [{ links: [0, 1, 2] }, /中段/],
    [{ audio: true }, /音频/],
    [{ mini: true }, /Mini/],
  ]) {
    const state = { ...s, ...patch };
    assert.match(wireTip(state), re);
    assert.equal(classify(state), patch.links?.length === 2 ? 'pair' : 'reference');
  }
  const setup = cameraAt(10, '围绕杯口推近');
  assert.deepEqual(cameraTips(setup), []);
  assert.equal(cameraTips(cameraAt(8, '')).length, 4);
  assert.equal(cameraTips({ ...setup, description: ' ', seconds: 5.5, ratio: '9:16', sound: true }).length, 4);
});
test('五秒整还有第 121 帧，末帧取点不会落入空白结束状态', async () => {
  const end = 121 / 24;
  assert.ok(lastMoment(end) < end);
  assert.equal(frameNum(lastMoment(end)), 120);
  assert.equal(frameNum(end - 0.05), 119);
  assert.equal(frameNum(2.5), 60);
  for (let n = 0; n < 121; n++) assert.equal(frameNum(seekFrame(n)), n);
  for (let i = 0; i <= 4; i++) {
    const { width, height } = await sharp('public/learn/kits/coffee-frame-' + i + '.jpg').metadata();
    assert.deepEqual([width, height], [1280, 720]);
  }
  assert.equal(checkClip(1280, 720, 60), '');
  for (const [w, h, t] of [
    [0, 2, 1],
    [1280, 720, Infinity],
    [1, 1, 0],
    [1, 1, 61],
    [4097, 2, 1],
    [4000, 3000, 3],
  ])
    assert.ok(checkClip(w, h, t));
  assert.equal(printable(' \r\u202e杯口🍵上方\u200b ', 3), '杯口🍵');
});
test('预览提供课堂、提帧和接镜实录入口。正文只允许已知练习链接', async () => {
  const inventory = JSON.parse(await readFile('public/learn/recordings-index.json'));
  const film = inventory.find((f) => f.path === course.path);
  assert.deepEqual(
    film.chapters.map((ch) => ch.step),
    Array.from({ length: 15 }, (_, i) => i + 1),
  );
  const html = renderPreview(
    { title: '咖啡馆', section: 'academy', body: '练习', practicePath: course.path },
    inventory,
  );
  for (const link of [framesPractice, stillsUrl, extraUrl, film.url, film.captions])
    assert.ok(html.includes(link.replaceAll('&', '&amp;')), link);
  for (const link of [
    framesPractice,
    stillsUrl,
    extraUrl,
    ...[6, 10, 12].map((i) => framesPractice + '&step=' + i),
  ])
    assert.ok(md.render('[练习](' + link + ')').includes('href='));
  for (const link of [
    extraUrl + '&next=http://example.org',
    framesPractice + '&step=16',
    stillsUrl + '&file=local',
  ])
    assert.ok(!md.render('[练习](' + link + ')').includes('href='));
  const extra = JSON.parse(await readFile('public/learn/kits/coffee-handoff.json'));
  assert.deepEqual(
    extra.map((ch) => ch.step),
    [1, 2, 3, 4, 5, 6, 7],
  );
  for (const [prefix, expected] of [
    ['public/learn/kits/coffee-handoff', 14],
    ['public/learn/recordings/' + framesId, 30],
  ]) {
    assert.equal((await readFile(prefix + '.zh-CN.vtt', 'utf8')).match(/ --> /g).length, expected);
    for (const ext of ['jpg', 'mp4']) assert.ok((await stat(prefix + '.' + ext)).size > 10_000);
  }
});
