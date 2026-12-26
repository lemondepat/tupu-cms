import { test } from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import catalog from '../public/learn/catalog.json' with { type: 'json' };
import {
  chooseAsset,
  cleanCard,
  clearDefaults,
  correctSettings,
  entry,
  invitation,
  isPetal,
  materials,
  modeOf,
  offset,
  options,
  originals,
  prepareTips,
  sheetNames,
  sizeOf,
  splitId,
  tabFor,
  tabStep,
  themes,
  transparentId,
  updateFormat,
  visibleText,
} from '../reader/petal.ts';

test('花展练习只接分层和透明两节课，入口与课程目录的标识一致', () => {
  assert.deepEqual(
    catalog
      .filter((lesson) => isPetal(lesson.id))
      .map((lesson) => lesson.id)
      .sort(),
    ['whatsnew-layer-split', 'whatsnew-transparent-png']
  );
  for (const other of [undefined, '', 'design-image-layers', 'whatsnew-image-editor', 'course-' + splitId]) {
    assert.equal(isPetal(other), false);
  }
  assert.equal(modeOf(splitId), 'split');
  assert.equal(modeOf(transparentId), 'clear');
  assert.equal(entry('split'), '/academy/course-whatsnew-layer-split');
  assert.equal(entry('clear'), '/academy/course-whatsnew-transparent-png');
});

test('分层 9 步、透明 10 步，场景提示词与邀请卡位置按各自章节偏移', () => {
  for (const [id, count, shift] of [
    [splitId, 9, 0],
    [transparentId, 10, 1],
  ]) {
    const mode = modeOf(id);
    const { steps } = catalog.find((lesson) => lesson.id === id);
    assert.equal(steps.length, count);
    assert.equal(offset(mode), shift);
    assert.deepEqual(
      steps.map((_, i) => tabFor(mode, i)),
      [...Array(5 + shift).fill('source'), 'scene', 'scene', 'scene', 'card']
    );
    // Tab indices are zero-based. The alpha check shares the source chapter, not a new lesson step.
    const tabs = ['source', 'alpha', 'scene', 'card'];
    const indices = tabs.map((tab) => tabStep(mode, tab));
    assert.deepEqual(indices, [2, 4 + shift, 5 + shift, 8 + shift]);
    assert.deepEqual(
      indices.map((i) => tabFor(mode, i)),
      ['source', 'source', 'scene', 'card']
    );
    const prompt = steps[tabStep(mode, 'scene') + 1];
    assert.equal(prompt.id, mode === 'split' ? 'wn1-write-prompt' : 'wn6-compose-prompt');
    assert.ok(prompt.prompt?.trim());
    assert.equal(steps[tabStep(mode, 'scene') + 2].image, originals.terrace);
    assert.equal(tabStep(mode, 'card'), steps.length - 1);
  }
});

test('拆分方式与素材对应，切回原件保留彩色和原始尺寸', async () => {
  assert.deepEqual(
    options.map((x) => x.label),
    ['快速拆分', '自动拆分', '自定义拆分']
  );
  assert.equal(chooseAsset(false, false), 'current');
  assert.equal(chooseAsset(false, true), 'gray');
  for (const gray of [true, false]) assert.equal(chooseAsset(true, gray), 'poppy');
  const files = new Set();
  for (const [id, item] of Object.entries(materials)) {
    const img = sharp('public' + originals[id]);
    const { format, width, height, hasAlpha } = await img.metadata();
    assert.equal(format, 'png');
    assert.equal(hasAlpha, true);
    assert.deepEqual([width, height], id === 'poppy' ? [1122, 1402] : [554, 692]);
    assert.equal(item.size, width + ' × ' + height);
    assert.match(item.file, /\.png$/);
    assert.equal(files.has(item.file), false);
    files.add(item.file);
    const rgba = await img.toColourspace('srgb').ensureAlpha().raw().toBuffer();
    let empty = false,
      visible = false,
      colored = false;
    for (let i = 0; i < rgba.length; i += 4) {
      if (rgba[i + 3] === 0) empty = true;
      if (rgba[i + 3] < 128) continue;
      visible = true;
      const r = rgba[i],
        g = rgba[i + 1],
        b = rgba[i + 2];
      if (Math.max(r, g, b) - Math.min(r, g, b) > 10) colored = true;
    }
    assert.ok(empty && visible, item.title);
    assert.equal(colored, id !== 'gray', item.title);
  }
  assert.equal(files.size, 3);
});

test('PNG 切到 JPG 会关闭透明，再切回来需手动打开，提示词设置不丢失', () => {
  const start = Object.freeze(correctSettings());
  assert.deepEqual(updateFormat(start, 'png'), start);
  const jpeg = updateFormat(start, 'jpeg');
  assert.deepEqual(jpeg, { ...start, format: 'jpeg', alpha: false });
  const back = updateFormat(jpeg, 'png');
  assert.deepEqual(back, { ...start, alpha: false });
  assert.match(prepareTips(back).join(''), /透明背景/);
  assert.deepEqual(prepareTips({ ...back, alpha: true }), []);
  assert.deepEqual(prepareTips(start), []);
  assert.deepEqual(clearDefaults(), { format: 'png', alpha: false, subject: true, location: true });
});

test('透明素材设置逐项提示，只有 PNG、透明、主体明确且移除场景时通过', () => {
  const flags = [true, false];
  for (const format of ['png', 'jpeg']) {
    for (const alpha of flags)
      for (const subject of flags)
        for (const location of flags) {
          const s = Object.freeze({ format, alpha, subject, location });
          const tips = prepareTips(s);
          assert.equal(
            tips.length,
            Number(format === 'jpeg' || !alpha) + Number(!subject) + Number(location)
          );
          assert.equal(
            tips.some((t) => t.includes('JPG')),
            format === 'jpeg'
          );
          assert.equal(
            tips.some((t) => t.includes('透明背景')),
            format === 'png' && !alpha
          );
          assert.equal(
            tips.some((t) => t.includes('轮廓')),
            !subject
          );
          assert.equal(
            tips.some((t) => t.includes('场景')),
            location
          );
          if (!tips.length) assert.deepEqual(s, correctSettings());
        }
  }
});

test('横竖邀请卡尺寸互换，配色均可选，新建与还原不会复用旧字段', () => {
  assert.deepEqual(sizeOf(false), { width: 1080, height: 1440 });
  assert.deepEqual(sizeOf(true), { width: 1440, height: 1080 });
  const card = invitation();
  assert.equal(card.wide, false);
  assert.equal(card.over, true);
  assert.deepEqual(cleanCard(card), card);
  card.heading = '新标题';
  assert.notEqual(invitation().heading, card.heading);
  assert.ok(themes.length >= 3);
  for (const [theme, colors] of themes.entries()) {
    const input = { ...card, wide: true, over: false, theme };
    assert.deepEqual(cleanCard(input), input);
    for (const key of ['paper', 'ink', 'accent']) assert.match(colors[key], /^#[0-9a-f]{6}$/i);
    assert.notEqual(colors.paper, colors.ink);
  }
});

test('排版清洗保留完整 Unicode 码点，移除控制符和方向覆盖，空白不替用户补文案', () => {
  assert.equal(visibleText('  花\n\u202e🌺\u2069期  ', 2), '花🌺');
  assert.equal(visibleText('\u0000\u001F\t\u202a\u202c\u2066 ', 6), '');
  assert.equal(visibleText('\u200b \u2060', 6), '');
  const raw = Object.freeze({
    ...invitation(),
    heading: '  四季花开迎🌷新 ',
    dates: '日'.repeat(23),
    venue: '园'.repeat(21),
  });
  const result = cleanCard(raw);
  assert.equal(result.heading, '四季花开迎🌷');
  assert.equal(result.dates, '日'.repeat(22));
  assert.equal(result.venue, '园'.repeat(20));
  assert.equal(cleanCard({ ...raw, heading: '    ' }).heading, '');
  assert.deepEqual(cleanCard(result), result);
});

test('邀请卡按滑杆范围限制大小与位置，非法数值和配色回退', () => {
  for (const [scale, shift, expectedScale, expectedShift] of [
    [72, -91, 73, -90],
    [111, 91, 110, 90],
    [100, -23, 100, -23],
    [Infinity, -Infinity, 94, 0],
    [NaN, NaN, 94, 0],
  ]) {
    const output = cleanCard({ ...invitation(), scale, shift });
    assert.deepEqual([output.scale, output.shift], [expectedScale, expectedShift]);
  }
  for (const theme of [-1, 0.5, themes.length, Infinity, NaN]) {
    assert.equal(cleanCard({ ...invitation(), theme }).theme, 0);
  }
});

test('六层从底到顶绘制，切换前后遮挡只调换英文与花朵', () => {
  const front = ['色纸', '装饰线与序号', '展览英文标题', '虞美人', '中文标题与展期', '展览地点与落款'];
  const back = [...front];
  [back[2], back[3]] = [back[3], back[2]];
  assert.deepEqual(sheetNames(true), front);
  assert.deepEqual(sheetNames(false), back);
  assert.equal(new Set(sheetNames(false)).size, 6);
  sheetNames(true).reverse();
  assert.deepEqual(sheetNames(true), front);
});
