import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { kitFor } from '../reader/canvas-kit.ts';
import {
  restore,
  push,
  undo,
  redo,
  coords,
  emptyWork,
  difference,
  assess,
  diagnosis,
  width,
  zones,
} from '../reader/tulip-logic.ts';
import {
  tulipGuide,
  tulipId,
  guide,
  stageOf,
  inspectBrief,
  marked,
  swap,
  remove,
  readReceipt,
  before,
  after,
  notes,
} from '../reader/tulip.ts';
const lesson = JSON.parse(await readFile('public/learn/catalog.json', 'utf8')).find((l) => l.id === tulipId);
test('保留主站十四步定位，手动圈选、固定回放与实际生成分清，音频对应新说明', async () => {
  const update = tulipGuide(lesson);
  assert.deepEqual(
    update.steps.map((s) => s.id),
    lesson.steps.map((s) => s.id),
  );
  assert.equal(guide.length, 14);
  assert.doesNotMatch(
    JSON.stringify(update),
    /严格冻结|未涂抹区域像素丝毫不动|淡黄色|单次成本|无痕替换|严丝合缝/,
  );
  assert.deepEqual(
    update.steps.map((s, i) => stageOf(i)),
    [0, 0, 1, 0, 1, 2, 2, 2, 2, 1, 2, 3, 3, 3],
  );
  for (const s of update.steps) assert.ok((await readFile('public' + s.audio)).length > 24000);
  const kit = kitFor(update);
  assert.equal(kit.mode, 'image');
  assert.equal(kit.prompt, swap);
  assert.equal(kit.sources[0].url, before);
  assert.deepEqual(
    kit.examples.map((s) => s.url),
    [notes, after],
  );
});
test('当前选区可撤销重做、清空后找回、换工具后截断旧重做记录', () => {
  const one = push(emptyWork(), { tool: 'wand', points: [[1040, 176]], size: 6 });
  const two = push(one, { tool: 'bottle' });
  const three = push(two, { tool: 'shadow' });
  assert.deepEqual(redo(undo(three)), three);
  assert.deepEqual(undo(push(three, { tool: 'clear' })).past, three.past);
  const changed = push(undo(three), { tool: 'erase', size: 30, points: [[100, 200]] });
  assert.equal(changed.future.length, 0);
  assert.deepEqual(restore(JSON.stringify(changed)), changed);
  assert.equal(redo(changed), changed);
});
test('恢复课堂只读取有限的形状、尺寸、说明与画板检查结果', () => {
  for (const raw of [
    '{',
    'false',
    'null',
    '[]',
    JSON.stringify({ past: [{ tool: 'image', src: 'invalid' }], future: [] }),
    JSON.stringify({ past: Array(61).fill({ tool: 'shadow' }), future: [] }),
  ])
    assert.deepEqual(restore(raw), emptyWork());
  assert.deepEqual(coords(-9, 1e5), [0, 959]);
  const w = restore(
    JSON.stringify({
      past: [{ tool: 'wand', points: [[7000, -50]], size: 300 }],
      future: [],
      source: 'foreign',
      text: 'x'.repeat(900),
      linked: 9,
    }),
  );
  assert.deepEqual(w.past[0], { tool: 'wand', points: [[1279, 0]], size: 100 });
  assert.equal(w.linked, false);
  assert.equal(w.source, 'water');
  assert.equal(w.text.length, 500);
  assert.equal(readReceipt('{"copy":true}'), undefined);
  const receipt = { prompt: '给杯子加阴影', region: true, copy: false, count: 1 };
  assert.deepEqual(readReceipt(JSON.stringify(receipt)), receipt);
});
test('检查说明关键词，消除、替换与按颜色分区均有适用示例', () => {
  for (const text of [remove, marked, swap]) assert.ok(inspectBrief(text).every(([, ok]) => ok));
  assert.equal(inspectBrief('删掉').filter(([, ok]) => ok).length, 0);
  assert.equal(inspectBrief('把右边水瓶换成花瓶')[2][1], false);
});
test('只按指定裁片计算 RGB 绝对差，投影和误选独立反馈', () => {
  const a = new Uint8ClampedArray(4 * width * 2),
    b = a.slice();
  b[0] = 255;
  b[4 * width] = 30;
  b[4 * width + 3] = 255;
  assert.equal(difference(a, b, { x: 0, y: 1, w: 2, h: 1 }), 5);
  const check = (bits) => assess(Uint8Array.from(bits), Uint8Array.from([1, 1, 2, 3, 0, 0, 0, 0, 0, 0, 0]));
  assert.match(diagnosis(check([1, 1, 0, 0])), /长影/);
  assert.match(diagnosis(check([1, 1, 1, 1])), /餐具/);
  assert.match(diagnosis(check([1, 1, 1, 0])), /接缝/);
  assert.equal(zones[1].name, '反光');
});
import { md, renderPreview } from '../src/preview.ts';
import { tulipDrill, tulipBoard, tulipFilmUrl } from '../reader/tulip.ts';
test('预览和文章只允许早餐课已知练习、画板和两组章标，拒绝越界和额外参数', async () => {
  const inventory = JSON.parse(await readFile('public/learn/recordings-index.json', 'utf8'));
  const main = inventory.find((item) => item.path === lesson.path);
  const extra = JSON.parse(await readFile('public/learn/kits/tulip-board.json', 'utf8'));
  const html = renderPreview(
    { title: '早餐', section: 'academy', body: '试圈', practicePath: lesson.path },
    inventory,
  );
  for (const url of [tulipDrill, tulipBoard, tulipFilmUrl, main.url, main.captions])
    assert.ok(html.includes(url.replaceAll('&', '&amp;')), url);
  for (const url of [
    tulipBoard,
    tulipFilmUrl,
    ...main.chapters.map((ch) => tulipDrill + '&step=' + ch.step),
    ...extra.map((ch) => tulipFilmUrl + '&chapter=' + ch.step),
  ])
    assert.ok(md.render('[试圈](' + url + ')').includes('href='), url);
  for (const url of [
    tulipDrill + '&step=0',
    tulipDrill + '&step=15',
    tulipBoard + '&brief=1',
    tulipFilmUrl + '&chapter=10',
    tulipFilmUrl + '&chapter=3&next=bad',
  ])
    assert.ok(!md.render('[试圈](' + url + ')').includes('href='), url);
});
import { inspectPracticeLinks } from '../src/preview.ts';
test('审稿提示正文里未生效的练习入口，忽略代码样例，不把无效地址加入链接', () => {
  const body =
    '[正确](' +
    tulipBoard +
    ')\n\n[错误](' +
    tulipDrill +
    '&step=15)\n[错误章号](' +
    tulipFilmUrl +
    '&chapter=13)\n\n`[示意](/learn/not-an-entry)`\n\n~~~\n[代码](/learn/sample)\n~~~';
  const check = inspectPracticeLinks(body);
  assert.equal(check.active, 1);
  assert.deepEqual(check.missing, [3, 4]);
  const html = renderPreview({ section: 'help', title: '练习', body });
  assert.ok(html.includes('正文第 3、4 行附近'));
  assert.equal((md.render(body).match(/href=/g) || []).length, 1);
  assert.equal(inspectPracticeLinks(undefined).message, '');
  assert.equal(inspectPracticeLinks('[进入](' + tulipBoard + ')').message, '');
});
