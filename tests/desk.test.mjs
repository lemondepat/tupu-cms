import { test } from 'node:test';
import assert from 'node:assert/strict';
import { articleRead, collectDesk, lessons, readableFields } from '../src/admin/extensions/editorial.ts';
import sample from '../src/admin/extensions/template-sample.json' with { type: 'json' };
import { pitches, sampleSize, sampleTime } from '../src/admin/extensions/templateTopics.ts';

const read = readableFields([articleRead]);
const draft = {
  title: '修一张花展海报',
  section: 'cases',
  documentId: 'example',
  status: 'draft',
  practicePath: lessons[0].path,
};
const page = (results, index = 1, pages = 1, total = results.length) => ({
  results,
  pagination: { page: index, pageCount: pages, total },
});

test('工作台合并所有分页，每篇按最新工作稿统计，首页只取一页', async () => {
  const published = {
    ...draft,
    documentId: 'pub',
    title: '给咖啡拉花视频换个背景',
    status: 'published',
    section: 'academy',
    practicePath: lessons[1].path,
  };
  const modified = { ...draft, documentId: 'mod', title: '修一张花展海报！', status: 'modified' };
  const pages = [page([draft, published], 1, 2, 3), page([modified], 2, 2, 3)];
  const full = await collectDesk(async n => pages[n - 1], read);
  assert.equal(full.total, 3);
  assert.deepEqual(
    full.review.map(row => row.id),
    ['example', 'mod'],
  );
  assert.equal(full.coverage.length, lessons.length);
  assert.equal(full.coverage[0].hasGuide, false);
  assert.equal(full.coverage[0].related.length, 2);
  assert.equal(full.coverage[1].hasGuide, true);
  assert.ok(full.review.every(row => row.notes[0].text.includes('同名')));
  const home = await collectDesk(
    async n => {
      assert.equal(n, 1);
      return pages[0];
    },
    read,
    true,
  );
  assert.equal(home.rows.length, 2);
  assert.equal(home.coverage, null);
});

test('跨角色、跨模型及当前稿件不允许读取的字段不参与工作台提示或课程缺口', async () => {
  const hidden = '其他角色的稿件内容';
  const forbidden = [
    { ...articleRead, subject: 'api::tag.tag' },
    { ...articleRead, action: 'plugin::content-manager.explorer.update' },
  ];
  assert.equal(readableFields(forbidden).size, 0);
  const grants = readableFields([...forbidden, { ...articleRead, properties: { fields: ['section'] } }]);
  const limited = await collectDesk(async () => page([{ ...draft, title: hidden, body: hidden }]), grants);
  assert.equal(limited.coverage, null);
  assert.deepEqual(limited.rows[0].notes, []);
  assert.ok(!JSON.stringify(limited).includes(hidden));
  const { practicePath, ...partial } = draft;
  const filtered = await collectDesk(async () => page([partial]), read);
  assert.equal(filtered.coverage, null);
  assert.equal(filtered.rows[0].notes.length, 0);
});

test('章节越界、指向目录外的路径和分页异常都有明确提示', async () => {
  const chapters = [{ title: '上手', seconds: 0, step: 999 }];
  const invalid = {
    ...draft,
    documentId: 'bad',
    title: '旧课程',
    practicePath: '/app/practice/unavailable/topic',
  };
  const desk = await collectDesk(async () => page([{ ...draft, chapters, video: true }, invalid]), read);
  assert.match(desk.rows[0].notes[0].text, /指向第 999 步/);
  assert.match(desk.rows[1].notes[0].text, /课程路径未匹配/);
  await assert.rejects(
    collectDesk(async n => page([draft], n, 2, 2), read),
    /稿件列表有变动/,
  );
  await assert.rejects(
    collectDesk(async () => page([draft], 1, 1, 2), read),
    /稿件数量有变动/,
  );
  const empty = await collectDesk(async () => page([], 1, 0, 0), read);
  assert.equal(empty.review.length, 0);
  assert.equal(empty.coverage.length, lessons.length);
});

test('工作台选题只引用匿名配置与收藏汇总，行业项保留各自分母，练习指向有效的本机课程步骤', () => {
  assert.deepEqual(Object.keys(sample).sort(), [
    'all',
    'ecommerce',
    'favorites',
    'industrial',
    'measuredAt',
    'multiOut',
    'videoOut',
    'withImage',
  ]);
  assert.deepEqual(Object.keys(sample.ecommerce).sort(), ['all', 'withImage']);
  assert.deepEqual(Object.keys(sample.industrial).sort(), ['all', 'multiOut']);
  assert.deepEqual(Object.keys(sample.favorites).sort(), [
    'at',
    'ecommerce',
    'multiOut',
    'starredTemplates',
    'total',
  ]);
  const f = sample.favorites;
  assert.ok(
    f.starredTemplates <= sample.all &&
      f.total >= f.starredTemplates &&
      f.total >= Math.max(f.ecommerce, f.multiOut),
  );
  assert.equal(sampleSize, sample.all);
  assert.match(sampleTime, /2026.12.20.*01:53/);
  assert.deepEqual(
    pitches.map(p => [p.count, p.total]),
    [
      [sample.withImage, sampleSize],
      [sample.multiOut, sampleSize],
      [sample.ecommerce.withImage, sample.ecommerce.all],
      [sample.industrial.multiOut, sample.industrial.all],
      [sample.videoOut, sampleSize],
    ],
  );
  for (const p of pitches) {
    assert.ok(
      Number.isSafeInteger(p.count) && Number.isSafeInteger(p.total) && p.count > 0 && p.count <= p.total,
    );
    if (!p.lessonId) {
      assert.equal(p.href, '/academy/dusk-product-series');
      continue;
    }
    const course = lessons.find(l => l.path.endsWith('/' + p.lessonId));
    assert.ok(course);
    const route = new URL(p.href, 'http://127.0.0.1:1337/');
    assert.equal(route.origin, 'http://127.0.0.1:1337');
    assert.equal(route.pathname, '/academy/course-' + p.lessonId);
    if (route.searchParams.get('drill') === '1') {
      assert.ok(
        ['basics-multi-ref', 'whatsnew-3d-parts-recolor', 'basics-video-edit-audio'].includes(p.lessonId),
      );
      continue;
    }
    const step = Number(route.searchParams.get('step'));
    assert.ok(Number.isInteger(step) && step >= 1 && step <= course.stepCount);
  }
});

import { compareRecording, courseResources, notesFor } from '../src/admin/extensions/editorial.ts';
test('发布前检查以毫秒核对本机录屏，允许改标题，提示有效范围内的跟练错位和时间倒序', () => {
  const draft = {
    section: 'academy',
    practicePath: '/app/practice/tupu-commercial-design/design-image-layers',
    video: null,
    videoUrl: '',
  };
  const preset = courseResources(draft).film.chapters;
  const chapters = structuredClone(preset);
  chapters[1].title = '换图和分层有什么区别';
  chapters[1].seconds += 0.0001;
  assert.equal(compareRecording(chapters, preset), undefined);
  chapters[1].step = 1;
  assert.deepEqual(compareRecording(chapters, preset), {
    text: '第 2 章与录屏不同。录屏对应第 2 步',
    chapter: 2,
    seconds: preset[1].seconds,
  });
  const report = (v = {}) =>
    notesFor({ ...draft, chapters, ...v }, null)
      .map(n => n.text)
      .join(' ');
  assert.match(report(), /录屏对应第 2 步/);
  assert.doesNotMatch(report({ video: { url: '/uploads/local.mp4' } }), /录屏对应/);
  assert.doesNotMatch(report({ videoUrl: 'https:\/\/example.org/video.mp4' }), /录屏对应/);
  assert.doesNotMatch(report({ chapters: chapters.slice(1) }), /录屏对应/);
  assert.match(report({ chapters: chapters.slice(1) }), /表单有 12 章，录屏有 13 章/);
  assert.match(report({ chapters: [chapters[2], chapters[1]] }), /第 2 章比前一章更早开始/);
  const missing = { ...draft, chapters };
  delete missing.video;
  assert.doesNotMatch(JSON.stringify(notesFor(missing, null)), /录屏对应/);
  assert.equal(compareRecording(undefined, preset), undefined);
});
