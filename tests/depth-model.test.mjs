import { test } from 'node:test';
import assert from 'node:assert/strict';
import catalog from '../public/learn/catalog.json' with { type: 'json' };
import {
  assets,
  colors,
  compactTitle,
  depthChecks,
  depthEditor,
  depthId,
  depthMaskUrl,
  depthOrder,
  depthPoster,
  depthWorkspace,
  hero,
  project,
  safePlan,
  standard,
} from '../reader/depth-model.ts';

import {
  areaPrompt,
  depthGuide,
  guide,
  phaseAt,
  regionTip,
  stages,
  targetRegion,
} from '../reader/depth-guide.ts';

test('13 步课程保留原有入口，配音和五段练习跟随对应步骤', () => {
  const source = catalog.find(item => item.id === depthId);
  const original = structuredClone(source);
  const lesson = depthGuide(source);
  assert.deepEqual(source, original);
  assert.equal(lesson.path, source.path);
  assert.equal(lesson.steps.length, 13);
  assert.equal(guide.length, 13);
  for (const [i, step] of lesson.steps.entries()) {
    assert.equal(step.title, guide[i][0]);
    assert.equal(step.body, guide[i][1]);
    assert.equal(step.items, undefined);
    assert.equal(step.audio, `/learn/kits/${depthId}-step-${i + 1}.mp3`);
  }
  assert.match(lesson.steps[4].body, /演练.*花展/);
  assert.match(lesson.steps[10].body, /自定义拆分/);
  assert.deepEqual(
    lesson.steps.map((_, i) => phaseAt(i)),
    [0, 0, 0, 0, 0, 0, 0, 1, 2, 2, 3, 4, 4],
  );
  assert.deepEqual(
    stages.map(([, i]) => phaseAt(i)),
    [0, 1, 2, 3, 4],
  );
  assert.match(depthWorkspace, /\?drill=1&step=9$/);
  assert.match(depthMaskUrl, /\?drill=1&step=11$/);
  assert.equal(depthEditor, '/learn/image-editor/?project=depth');
});

test('框选容纳顶盖和底座，裁掉侧光或带入过多展台时指出问题', () => {
  assert.match(regionTip(), /用示例框/);
  assert.equal(regionTip(targetRegion), '');
  const bounds = { left: 448, right: 839, top: 182, bottom: 790 };
  assert.equal(regionTip(bounds), '');
  for (const [patch, message] of [
    [{ top: 183 }, /顶盖/],
    [{ bottom: 789 }, /底座/],
    [{ left: 449 }, /侧光/],
    [{ right: 838 }, /侧光/],
    [{ left: 0, right: 1280 }, /背景/],
  ])
    assert.match(regionTip({ ...bounds, ...patch }), message);
  assert.match(areaPrompt, /音箱.*整体.*投影.*单独.*展台/);
});

test('手工分层稿的底图、投影和音箱共用坐标，归档时替换所有素材路径', () => {
  const path = src => 'assets/' + src.split('/').at(-1);
  const doc = depthPoster(path, true);
  assert.deepEqual(doc.base, { src: path(assets.back), w: 1280, h: 960 });
  assert.deepEqual(
    doc.layers.map(layer => layer.id),
    depthOrder,
  );
  assert.deepEqual(
    doc.sources.map(item => item.url),
    [assets.back, assets.shadow, assets.speaker].map(path),
  );
  for (const layer of doc.layers.filter(item => item.kind === 'image')) {
    assert.deepEqual([layer.x, layer.y, layer.w, layer.h], [0, 0, 1280, 960]);
    assert.equal(doc.sources.find(source => source.ids.includes(layer.id))?.url, layer.src);
  }
  assert.deepEqual(depthChecks(doc), [true, true, true]);
  assert.deepEqual(depthChecks(depthPoster()), [false, false, false]);
});

test('下移、改标题和锁定分别计分，隐藏主体或用图片替代文字时撤销相应进度', () => {
  const initial = standard();
  const behind = { ...initial, behind: true };
  assert.deepEqual(depthChecks(project(behind)), [true, false, false]);
  assert.deepEqual(depthChecks(project({ ...behind, title: hero })), [true, true, false]);
  const done = standard(true);
  assert.deepEqual(depthChecks(project(done)), [true, true, true]);
  assert.deepEqual(depthChecks(project({ ...done, shadow: false })), [false, true, true]);
  for (const [id, patch, checks] of [
    ['speaker', { hidden: true }, [false, true, false]],
    ['shadow', { opacity: 0 }, [false, true, true]],
    ['echo', { text: '  ' }, [false, true, true]],
    ['headline', { kind: 'image' }, [true, false, true]],
    ['headline', { hidden: true }, [true, false, true]],
  ]) {
    const doc = project(done);
    Object.assign(
      doc.layers.find(layer => layer.id === id),
      patch,
    );
    assert.deepEqual(depthChecks(doc), checks);
  }
  assert.deepEqual(depthChecks(project(initial)), [false, false, false]);
});

test('本机试排限制位置和标题长度，配色同步到编号，保留用户主动清空的标题', () => {
  assert.deepEqual(safePlan({ title: 7, color: 'invalid', offset: Infinity, locked: 'true' }), standard());
  assert.equal(compactTitle('  听\n见\u200b层\u202e次🎵外  '), '听见层次🎵');
  assert.equal(compactTitle('e\u0301cho'), 'écho');
  assert.equal(safePlan({ offset: -200 }).offset, -24);
  assert.equal(safePlan({ offset: 30.8 }).offset, 31);
  const color = colors[2][1];
  const doc = project({ ...standard(), offset: 500, color, title: '' });
  const layer = id => doc.layers.find(item => item.id === id);
  const origin = depthPoster().layers.find(item => item.id === 'echo');
  assert.equal(layer('echo').y - origin.y, 156);
  assert.equal(layer('echo').fill, color);
  assert.equal(layer('index').fill, color);
  assert.equal(layer('headline').text.trim(), '');
  assert.deepEqual(depthChecks(doc), [false, false, false]);
});
