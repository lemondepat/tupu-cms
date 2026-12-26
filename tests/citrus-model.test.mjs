import { test } from 'node:test';
import assert from 'node:assert/strict';
import catalog from '../public/learn/catalog.json' with { type: 'json' };
import archive from '../public/learn/kits/citrus-project.json' with { type: 'json' };
import { citrusGuide, guide, steps, stageOf } from '../reader/citrus-guide.ts';
import {
  archivePath,
  brief,
  citrusChecks,
  citrusDoc,
  citrusEditor,
  citrusFilmUrl,
  citrusId,
  differences,
  draft,
  dusk,
  fields,
  guidePlan,
  inks,
  labels,
  layoutKey,
  limits,
  pictures,
  safeDesign,
  sameDesign,
  sideBrief,
} from '../reader/citrus-model.ts';

test('香水海报的 16 章保留原课程和示例提示词，五段实操作业各有入口', () => {
  const lesson = catalog.find(x => x.id === citrusId);
  const untouched = structuredClone(lesson);
  const prepared = citrusGuide(lesson);
  assert.deepEqual(lesson, untouched);
  assert.equal(guide.length, 16);
  assert.equal(prepared.steps.length, 16);
  assert.equal(prepared.path, lesson.path);
  assert.equal(prepared.cover, pictures.paper);
  for (const [i, step] of prepared.steps.entries()) {
    assert.equal(step.title, guide[i][0]);
    assert.equal(step.body, guide[i][1]);
    assert.equal(step.items, undefined);
    assert.equal(step.id, lesson.steps[i].id);
    assert.equal(step.prompt, lesson.steps[i].prompt);
    assert.equal(step.audio, '/learn/kits/' + citrusId + '-step-' + (i + 1) + '.mp3');
  }
  assert.equal(prepared.steps[4].image, pictures.water);
  assert.equal(prepared.steps[9].image, pictures.sample);
  assert.equal(prepared.steps[10].image, pictures.applied);
  assert.deepEqual(
    guide.map((_, i) => stageOf(i)),
    [0, 0, 0, 0, 0, 0, 1, 1, 1, 0, 2, 2, 3, 4, 4, 4],
  );
  assert.deepEqual(
    steps.map(([, index]) => stageOf(index)),
    [0, 1, 2, 3, 4],
  );
  assert.match(citrusFilmUrl, /\?drill=1&typefilm=1$/);
  assert.equal(citrusEditor, '/learn/image-editor/?project=citrus');
});

test('原样片的四处文案和校对练习分开，改错、锁定和可见性各自计分', () => {
  const exercise = draft(false);
  assert.deepEqual(differences(exercise), ['hero', 'amount']);
  assert.deepEqual(differences(draft()), []);
  assert.deepEqual(citrusChecks(citrusDoc(exercise)), [false, false, false]);
  const solved = citrusDoc(draft());
  assert.deepEqual(citrusChecks(solved), [true, true, true]);
  const changes = [
    ['hero', { text: '晨光\r\n柑橘' }, [true, true, true]],
    ['hero', { hidden: true }, [false, true, true]],
    ['hero', { kind: 'image' }, [false, true, true]],
    ['amount', { text: '30ml EDP' }, [true, false, true]],
    ['amount', { text: '50ML edp' }, [true, false, true]],
    ['amount', { locked: false }, [true, true, false]],
    ['amount', { opacity: 0 }, [true, false, false]],
    ['amount', { kind: 'image' }, [true, false, false]],
  ];
  for (const [id, patch, expected] of changes) {
    const copy = structuredClone(solved);
    Object.assign(
      copy.layers.find(l => l.id === id),
      patch,
    );
    assert.deepEqual(citrusChecks(copy), expected);
  }
  for (const key of fields) {
    assert.deepEqual(differences({ ...draft(), [key]: '待确认' }), [key]);
    assert.ok(guidePlan(sideBrief).includes('「' + brief[key] + '」'));
  }
  assert.ok(guidePlan('  ' + sideBrief + '  ').includes(sideBrief));
  assert.match(guidePlan(sideBrief), /木盖/);
});

test('套用版式可以换底图、颜色和方向，四个独立文字层始终排在同一侧', () => {
  assert.deepEqual(citrusDoc(draft(), archivePath), archive, '编辑器与下载练习包使用同一份排版文档');
  for (const stock of ['water', 'light'])
    for (const panel of Object.keys(inks))
      for (const right of [true, false]) {
        const spec = { ...draft(), stock, panel, right };
        const doc = citrusDoc(spec);
        assert.deepEqual(doc.base, { w: 1280, h: 960, src: pictures[stock] });
        assert.deepEqual(
          doc.sources.map(s => s.url),
          [pictures[stock]],
        );
        assert.equal(new Set(doc.layers.map(l => l.id)).size, 6);
        const column = doc.layers.find(l => l.id === 'column');
        assert.equal(column.fill, inks[panel][1]);
        assert.equal(column.x + (right ? column.w : 0), right ? 1280 : 0);
        const texts = doc.layers.filter(l => l.kind === 'text');
        assert.equal(texts.length, 4);
        for (const key of fields) {
          const label = texts.find(l => l.id === key);
          assert.equal(label.name, labels[key]);
          assert.equal(label.fill, inks[panel][2]);
          assert.equal(label.text.replaceAll('\n', ''), brief[key]);
          assert.ok(label.x >= column.x && label.x + label.w <= column.x + column.w);
          assert.ok(label.y >= 0 && label.y + label.h <= doc.base.h);
        }
        const hero = texts.find(l => l.id === 'hero');
        assert.equal(hero.text, '晨光\n柑橘');
      }
});

test('版式标识不依赖文字和产品照片，保留版面与改动记录时能区分两版内容', () => {
  const original = draft();
  assert.ok(sameDesign(original, structuredClone(original)));
  for (const delta of [{ stock: 'light' }, { hero: '林间柑橘' }, { locked: false }]) {
    const other = { ...original, ...delta };
    assert.equal(layoutKey(original), layoutKey(other));
    assert.equal(sameDesign(original, other), false);
  }
  for (const delta of [{ right: true }, { size: 100 }, { panel: 'jade' }, dusk()]) {
    const other = { ...original, ...delta };
    assert.notEqual(layoutKey(original), layoutKey(other));
    assert.equal(sameDesign(original, other), false);
  }
});

test('恢复试排时只接受课内底图和色板，限制异常字号并按完整字符裁切', () => {
  const raw = {
    hero: '\u200b  晨\n光柑橘🌞',
    amount: ' 50ml EDP ',
    stock: 'https://example.invalid/other.jpg',
    panel: 'custom',
    size: Infinity,
    right: 1,
    locked: 'yes',
  };
  const clean = safeDesign(raw);
  assert.equal(clean.hero, brief.hero);
  assert.equal(clean.amount, brief.amount);
  assert.equal(clean.stock, 'water');
  assert.equal(clean.panel, 'paper');
  assert.equal(clean.size, 137);
  assert.equal(clean.right, false);
  assert.equal(clean.locked, false);
  assert.equal(citrusDoc(raw).base.src, pictures.water);
  for (const [size, want] of [
    [-10, 84],
    [800, 144],
    [117.6, 118],
  ])
    assert.equal(safeDesign({ size }).size, want);
  for (const key of fields) {
    const text = safeDesign({ [key]: '🌞'.repeat(50) })[key];
    assert.equal(text, '🌞'.repeat(limits[key]));
  }
  assert.deepEqual(safeDesign(null), draft());
});
