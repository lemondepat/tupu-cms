import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  articleRead,
  collectDesk,
  courseResources,
  notesFor,
  readableFields,
} from '../src/admin/extensions/editorial.ts';
import host from '../public/learn/kits/review-host.json' with { type: 'json' };
import recordings from '../public/learn/recordings-index.json' with { type: 'json' };

const review = {
  section: 'academy',
  slug: 'client-review',
  practicePath: null,
  prompt: '',
  video: null,
  videoUrl: '',
  chapters: [],
};
const text = (article) =>
  notesFor(article)
    .map((note) => note.text)
    .join(' ');

test('客户演示关联本机双视角，文章只带入设计师片的时间与标题', () => {
  const { review: href, film } = courseResources(review);
  assert.equal(href, '/academy/client-review');
  assert.equal(film.url, href + '?watch=host');
  assert.equal(film.guestUrl, href + '?watch=guest');
  assert.equal(film.chapters.length, 8);
  assert.deepEqual(
    film.chapters,
    host.map(({ title, seconds }) => ({ title, seconds })),
  );
  assert.match(text(review), /已关联本机客户演示.*学院本机录屏 · 8 章/);
  const filled = { ...review, chapters: film.chapters };
  assert.match(text(filled), /8 个章节/);
  assert.ok(notesFor(filled).every((note) => note.state === 'ok'));
  assert.match(
    text({ ...review, chapters: [{ title: '客户选稿', seconds: 0, step: 1 }] }),
    /第 1 章请留空跟练步骤/,
  );
});

test('自选视频和填写直链时保留本机演练，隐藏预置录屏并单独复核章节', () => {
  for (const custom of [{ video: { id: 1 } }, { videoUrl: 'https://example.org/custom.mp4' }]) {
    const article = { ...review, ...custom };
    assert.equal(courseResources(article).review, '/academy/client-review');
    assert.equal(courseResources(article).film, undefined);
    assert.doesNotMatch(text(article), /本机录屏|建议关联主站/);
    assert.match(text(article), /建议添加视频章节/);
  }
  const invalid = { ...review, videoUrl: 'custom.mp4' };
  assert.equal(courseResources(invalid).film, undefined);
  assert.match(text(invalid), /需使用 HTTPS/);
});

test('栏目、标识或课程路径不可见时不推断演练，媒体字段不可见时不推断录屏', () => {
  for (const hidden of ['section', 'slug', 'practicePath', 'video', 'videoUrl']) {
    const article = { ...review };
    delete article[hidden];
    const { review: href, film } = courseResources(article);
    assert.equal(href, ['video', 'videoUrl'].includes(hidden) ? '/academy/client-review' : undefined);
    assert.equal(film, undefined);
    assert.doesNotMatch(text(article), /本机录屏|建议关联主站|可添加教学视频/);
    const filled = { ...article, chapters: courseResources(review).film.chapters };
    assert.doesNotMatch(text(filled), /建议补充对应视频/);
  }
});

test('同名非学院稿件、其他实操及带主站路径的课程各自核对', () => {
  const regular = { ...review, section: 'cases' };
  assert.equal(courseResources(regular).review, undefined);
  assert.match(text(regular), /建议关联主站课程/);
  const dusk = { ...review, slug: 'dusk-product-series' };
  assert.match(text(dusk), /本机电商套图实操/);
  assert.equal(courseResources(dusk).film, undefined);
  const linked = { ...review, practicePath: recordings[0].path };
  assert.equal(courseResources(linked).review, undefined);
  assert.deepEqual(courseResources(linked).film, recordings[0]);
  assert.match(text(linked), /已关联主站课程/);
  assert.match(text({ ...linked, practicePath: '/invalid' }), /课程路径未匹配/);
});

test('工作台不把本机客户演示列为缺少主站课程或缺少视频，不计入主站课程覆盖量', async () => {
  const article = {
    ...review,
    documentId: 'review-demo',
    status: 'draft',
    title: '让客户选一张封面',
    chapters: courseResources(review).film.chapters,
  };
  const desk = await collectDesk(
    async () => ({
      results: [article],
      pagination: { page: 1, pageCount: 1, total: 1 },
    }),
    readableFields([articleRead]),
  );
  assert.deepEqual(desk.review[0].notes, []);
  assert.ok(desk.coverage.every((course) => !course.hasGuide && !course.related.length));
});

import { renderPreview } from '../src/preview.ts';

test('客户演示草稿预览核对章节、双视角和替换的自选视频。非独立课程不借用录屏', () => {
  const guide = {
    path: '/academy/client-review',
    chapters: host.map(({ title, seconds }) => ({ title, seconds })),
  };
  const draft = { ...review, title: '客户演示预览', body: '演练示例' };
  const page = renderPreview(draft, [guide]);
  assert.match(page, /src="\/learn\/kits\/review-host.mp4"/);
  assert.match(page, /src="\/learn\/kits\/review-host.zh-CN.vtt"/);
  assert.match(page, /href="\/academy\/client-review"/);
  assert.match(page, /href="\/academy\/client-review\?watch=guest"/);
  assert.ok(page.includes(guide.chapters.at(-1).title));
  assert.doesNotMatch(page, /跟练第 \d+ 步/);
  const custom = renderPreview({ ...draft, video: { url: '/uploads/own.mp4' } }, [guide]);
  assert.match(custom, /src="\/uploads\/own.mp4"/);
  assert.match(custom, /试做客户演示/);
  assert.doesNotMatch(custom, /review-host|<track/);
  assert.ok(!custom.includes(guide.chapters.at(-1).title));
  for (const patch of [{ section: 'faq' }, { slug: 'other' }, { practicePath: recordings[0].path }]) {
    assert.doesNotMatch(
      renderPreview({ ...draft, ...patch }, [guide]),
      /试做客户演示|看客户视角|review-host/,
    );
  }
});
