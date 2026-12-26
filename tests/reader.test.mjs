import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readerRoutes } from '../src/reader.ts';
import * as content from '../src/preview.ts';
import recordings from '../public/learn/recordings-index.json' with { type: 'json' };

const publishedAt = '2026-12-19T00:00:00.000Z';
const published = {
  publishedAt,
  title: '画布教程',
  slug: 'canvas',
  section: 'academy',
  body: '## 起步\n**选择** [画布](https://tupu.design)\n\n## 操作\n<script>x()</script>',
  cover: { url: '/uploads/canvas.png' },
  video: { url: '/uploads/demo.mp4' },
  videoUrl: 'https://media.example.com/other.mp4',
  practicePath: '/app/practice/tupu-whats-new/whatsnew-seedance-video-edit',
  canvasPath: '/review/private',
  category: { name: '不可见', publishedAt: null },
  tags: [{ name: '不可见' }, { name: '公开', publishedAt }],
  relatedArticles: [
    { slug: 'other', publishedAt },
    { slug: 'unpublished', publishedAt: null },
  ],
  createdBy: { email: 'person@example.com' },
  id: 4,
  documentId: 'internal',
};
const draft = { ...published, publishedAt: null, slug: 'unpublished', title: '未发布' };

function fakeReader(primary = published) {
  const service = {
    findMany(query) {
      assert.equal(query.status, 'published');
      assert.equal(query.sort, 'publishedAt:desc');
      for (const key of ['scenario', 'difficulty', 'prompt', 'chapters'])
        assert.ok(query.fields.includes(key));
      assert.deepEqual(Object.keys(query.populate).sort(), [
        'category',
        'cover',
        'demoVideo',
        'relatedArticles',
        'tags',
        'video',
      ]);
      for (const key of ['category', 'tags', 'relatedArticles']) {
        assert.deepEqual(query.populate[key].filters, { publishedAt: { $notNull: true } });
      }
      return [primary, draft];
    },
    findFirst(query) {
      assert.equal(query.status, 'published');
      const slug = query.filters.slug.$eq;
      return [primary, draft].find((a) => a.slug === slug);
    },
  };
  const routes = readerRoutes(
    {
      documents(uid) {
        assert.equal(uid, 'api::article.article');
        return service;
      },
    },
    content
  );
  assert.deepEqual(
    routes.map((r) => r.method + ' ' + r.path),
    ['GET /reader-api/articles', 'GET /reader-api/articles/:slug']
  );
  return async (slug) => {
    const ctx = {
      params: { slug },
      query: { status: 'draft', populate: '*' },
      notFound() {
        this.status = 404;
      },
    };
    await routes[slug === undefined ? 0 : 1].handler(ctx);
    return ctx;
  };
}

test('公开列表与直链只返回已发布版本和白名单字段，过滤未发布关联', async () => {
  const read = fakeReader();
  const list = (await read()).body.data;
  assert.equal(list.length, 1);
  const { bodyHtml, bodyText, ...article } = list[0];
  assert.deepEqual(article, {
    title: '画布教程',
    slug: 'canvas',
    section: 'academy',
    publishedAt,
    scenario: '',
    difficulty: '',
    prompt: '',
    chapters: [],
    cover: '/uploads/canvas.png',
    video: '/uploads/demo.mp4',
    practicePath: published.practicePath,
    summary: '',
    practiceTitle: '',
    canvasPath: '',
    category: '',
    tags: ['公开'],
    relatedSlugs: ['other'],
  });
  assert.match(bodyHtml, /<h2 id="step-1">起步<\/h2>/);
  assert.match(bodyHtml, /<h2 id="step-2">操作<\/h2>/);
  assert.doesNotMatch(bodyHtml, /<script>/);
  assert.match(bodyText, /选择 画布/);
  assert.doesNotMatch(bodyText, /\*\*|https:|##/);
  assert.deepEqual((await read('canvas')).body.data, list[0]);
});

test('案例与提示词公开中文难度与已排序的章节，章节内没有多余属性', async () => {
  for (const section of ['cases', 'prompts']) {
    const read = fakeReader({
      ...published,
      section,
      scenario: '商业摄影',
      difficulty: 'professional',
      prompt: '柔和的窗光',
      chapters: [
        { seconds: 10.5, title: '补光', step: 2, internal: 'secret' },
        { seconds: 0, title: '取景' },
      ],
    });
    const list = (await read()).body.data;
    assert.equal(list.length, 1);
    assert.deepEqual((await read('canvas')).body.data, list[0]);
    assert.equal(list[0].section, section);
    assert.equal(list[0].scenario, '商业摄影');
    assert.equal(list[0].difficulty, '专业');
    assert.equal(list[0].prompt, '柔和的窗光');
    assert.deepEqual(list[0].chapters, [
      { seconds: 0, title: '取景' },
      { seconds: 10.5, title: '补光', step: 2 },
    ]);
  }
});

test('未发布与不存在的文章都返回 404', async () => {
  const read = fakeReader();
  for (const slug of ['unpublished', 'missing', '../admin']) {
    const result = await read(slug);
    assert.equal(result.status, 404);
    assert.equal(result.body, undefined);
  }
});

const flower = recordings.find((item) => item.path === '/app/practice/tupu-whats-new/whatsnew-image-editor');
const flowerDraft = { section: 'academy', practicePath: flower.path, title: '花展海报改期' };

test('无自带视频的花展教程草稿使用配套录屏、十章时间点及本机编辑入口', () => {
  const html = content.renderPreview(flowerDraft, recordings);
  assert.ok(html.includes('src="' + flower.url + '"'));
  assert.match(html, /当前使用学院本机录屏/);
  assert.match(html, /href="\/learn\/image-editor\/"/);
  assert.equal(flower.chapters.length, 10);
  assert.equal((html.match(/<li><time /g) || []).length, 10);
  for (const { seconds, title, step } of flower.chapters) {
    assert.ok(html.includes('datetime="PT' + seconds + 'S"'));
    assert.ok(html.includes(title + '<small>跟练第 ' + step + ' 步</small>'));
  }
  const custom = [{ seconds: 2.5, title: '手填开场', step: 1 }];
  const edited = content.renderPreview({ ...flowerDraft, chapters: custom }, recordings);
  assert.ok(edited.includes('src="' + flower.url + '"'));
  assert.match(edited, /手填开场/);
  assert.equal((edited.match(/<li><time /g) || []).length, 1);
});

test('上传文件优先于 HTTPS 直链，二者均不带入旧录屏和默认章节', () => {
  for (const video of [null, published.video]) {
    const html = content.renderPreview({ ...flowerDraft, video, videoUrl: published.videoUrl }, recordings);
    assert.ok(html.includes('src="' + (video?.url || published.videoUrl) + '"'));
    if (video) assert.ok(!html.includes(published.videoUrl));
    assert.doesNotMatch(html, /\/learn\/recordings\/|当前使用学院本机录屏|<ol class="chapters">/);
  }
});

test('同路径的非教程、缺失课程和非本机录屏地址不触发录屏或章节回退', () => {
  for (const [article, inventory] of [
    [{ ...flowerDraft, section: 'cases' }, recordings],
    [{ ...flowerDraft, practicePath: '/app/practice/tupu-whats-new/whatsnew-toolbar-custom' }, [flower]],
    [flowerDraft, []],
    [flowerDraft, [{ ...flower, url: 'https://media.example.com/demo.mp4' }]],
    [flowerDraft, [{ ...flower, url: '/learn/recordings/../demo.mp4' }]],
  ]) {
    const html = content.renderPreview(article, inventory);
    assert.doesNotMatch(html, /<video |当前使用学院本机录屏|<ol class="chapters">/);
  }
});

test('音箱课的正文、预览和章节指向本机练习，其他相对路径不转成可点击链接', () => {
  const speaker = recordings.find((f) => f.path.endsWith('/basics-multi-ref'));
  const body =
    '[去排字](/learn/image-editor/?project=speaker) [别名](/learn/image-editor/?project=unknown) [后台](/admin/editorial)';
  const html = content.renderPreview({ ...flowerDraft, body, practicePath: speaker.path }, recordings);
  assert.match(html, /href="\/learn\/image-editor\/\?project=speaker"[^>]+>去排字/);
  assert.match(html, /href="\/academy\/course-basics-multi-ref\?drill=1"/);
  assert.doesNotMatch(html, /href="\/admin\/|href="[^"]*project=unknown/);
  assert.ok(html.includes('src="' + speaker.url + '"'));
  assert.equal((html.match(/<li><time /g) || []).length, 15);
  const bare = { ...flowerDraft, cover: null, practicePath: speaker.path };
  assert.match(content.renderPreview(bare, recordings), /poster="\/learn\/recordings\/basics-multi-ref.jpg"/);
  assert.doesNotMatch(
    content.renderPreview(bare, [{ ...speaker, poster: '/learn/recordings/../x.jpg' }]),
    /poster="/
  );
});

test('三维录屏只替换教程空视频位，案例和教程都有本地试色入口，FAQ 只呈现正文中的显式链接', () => {
  const lamp = recordings.find((r) => r.path.endsWith('/whatsnew-3d-parts-recolor'));
  assert.ok(lamp);
  const base = {
    ...flowerDraft,
    practicePath: lamp.path,
    practiceTitle: '3D 拆件和颜色',
    cover: null,
    body: '',
  };
  const academy = content.renderPreview(base, recordings);
  assert.equal((academy.match(/<li><time /g) || []).length, 8);
  assert.ok(academy.includes('src="' + lamp.url + '"'));
  assert.match(academy, /试做台灯配色/);
  const sample = content.renderPreview({ ...base, section: 'cases' }, recordings);
  assert.doesNotMatch(sample, /<video /);
  assert.match(sample, /试做台灯配色/);
  const faq = content.renderPreview(
    { ...base, section: 'faq', body: '[本机试色](/academy/course-whatsnew-3d-parts-recolor?drill=1)' },
    recordings
  );
  assert.doesNotMatch(faq, /试做台灯配色/);
  assert.match(faq, /href="\/academy\/course-whatsnew-3d-parts-recolor\?drill=1"[^>]+>本机试色/);
});

test('带有效预览授权的页面采用同一脚本限制，草稿字段不能插入脚本', () => {
  const nonce = 'a'.repeat(24);
  const html = content.renderPreview({ ...flowerDraft, body: '<script>hello()</script>' }, recordings, nonce);
  assert.ok(html.includes('content="' + content.previewPolicy(nonce) + '"'));
  assert.ok(content.previewPolicy(nonce).includes("script-src 'nonce-" + nonce + "'"));
  assert.doesNotMatch(content.previewPolicy(), /script-src/);
  assert.doesNotMatch(content.previewPolicy("' unsafe-inline"), /script-src/);
  assert.equal((html.match(/<script /g) || []).length, 1);
  assert.ok(html.includes('<script nonce="' + nonce + '" src="/learn/preview-chapters.js"></script>'));
  assert.doesNotMatch(html, /<script>hello/);
});

test('花展两门课按需使用同名演练录屏，答疑可以连到练习，编辑上传的视频优先', () => {
  for (const [id, count, target] of [
    ['whatsnew-layer-split', 9, 'step=9'],
    ['whatsnew-transparent-png', 10, 'inspect=1'],
  ]) {
    const source = recordings.find((f) => f.path.endsWith('/' + id));
    const lesson = { ...flowerDraft, practicePath: source.path, title: '花展邀请卡' };
    const page = content.renderPreview(lesson, recordings);
    assert.equal((page.match(/<li><time /g) || []).length, count);
    assert.ok(page.includes('src="' + source.url + '"'));
    assert.ok(page.includes('src="' + source.captions + '"'));
    const alternative = content.renderPreview(
      { ...lesson, video: { url: '/uploads/flower.mp4' } },
      recordings
    );
    assert.ok(alternative.includes('/uploads/flower.mp4'));
    assert.ok(!alternative.includes(source.captions));
    const url = '/academy/course-' + id + '?drill=1&' + target;
    const faq = content.renderPreview(
      { section: 'faq', body: '[练习](' + url + ') [其他](' + url + '&other=1)' },
      recordings
    );
    assert.ok(faq.includes('href="' + url.replace('&', '&amp;') + '"'));
    assert.ok(!faq.includes('other=1"'));
    assert.doesNotMatch(faq, /<video /);
  }
});
