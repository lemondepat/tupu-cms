import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readerRoutes, reviewRoute } from '../src/reader.ts';
import * as content from '../src/preview.ts';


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
  practicePath: '/app/practice/group/unit',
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

test('未发布的草稿不会触发预置条目或内容回填', async () => {
  const read = fakeReader(draft);
  assert.deepEqual((await read()).body, { data: [] });
  const page = content.renderPreview({ section: 'academy', title: '标题', body: '' });
  assert.doesNotMatch(page, /<video |<img |<a |<script |<ol class="chapters">/);
});

test('本机预览需要本机地址和独立授权，未授权时不查询草稿', async () => {
  let reads = 0;
  const server = {
    documents() {
      return {
        findMany(q) {
          reads++;
          assert.equal(q.status, 'draft');
          return [{ ...draft, updatedAt: '2026-01-01' }];
        },
      };
    },
  };
  const route = reviewRoute(server, content, key => key === 'valid');
  async function preview(addr, key) {
    const headers = {};
    const ctx = {
      req: { socket: { remoteAddress: addr } },
      get: name => name === 'X-Local-Review' ? key : '',
      set(name, value) { headers[name] = value; },
      notFound() { this.status = 404; },
    };
    await route.handler(ctx);
    assert.equal(headers['Cache-Control'], 'private, no-store');
    assert.equal(headers['X-Robots-Tag'], 'noindex, nofollow');
    return ctx;
  }
  assert.equal((await preview('127.0.0.1', '')).status, 404);
  assert.equal((await preview('192.0.2.1', 'valid')).status, 404);
  assert.equal(reads, 0);
  const result = await preview('127.0.0.1', 'valid');
  assert.equal(reads, 1);
  assert.equal(result.body.data[0].slug, draft.slug);
  assert.equal(result.body.data[0].reviewDate, '2026-01-01');
  assert.equal(result.body.data[0].createdBy, undefined);
});

test('学习路径使用教程的结构化字段，不为其他栏目自动改名', async () => {
  const path = { ...published, readerData: {kind:'path', lessons:[{id:'unit', goal:'完成'}]} };
  const read = fakeReader(path);
  assert.deepEqual((await read()).body.data[0].readerData, path.readerData);
  assert.match(content.renderPreview(path), /class="section">学习路径/);
  assert.match(content.renderPreview({ ...path, section: 'help' }), /class="section">帮助中心/);
});

test('只预览草稿配置的媒体和章节，上传文件优先于 HTTPS 直链', () => {
  const page = content.renderPreview({ ...published, video: null });
  assert.ok(page.includes('src="' + published.videoUrl + '"'));
  assert.match(page, /preload="none"/);
  assert.doesNotMatch(page, /<ol class="chapters">/);
  const chapters = [{ seconds: 1.25, title: '播放', step: 2 }];
  const own = content.renderPreview({ ...published, chapters });
  assert.ok(own.includes('src="' + published.video.url + '"'));
  assert.ok(!own.includes(published.videoUrl));
  assert.match(own, /poster="\/uploads\/canvas.png"/);
  assert.match(own, /datetime="PT1.25S"/);
  assert.match(own, /播放<small>跟练第 2 步/);
  assert.doesNotMatch(own, /<script/);
  assert.doesNotMatch(content.renderPreview({ practicePath: published.practicePath }), /<video |<ol class="chapters">/);
});

test('脚本仅在提供有效 nonce、视频与章节时出现，用户输入不能插入脚本', () => {
  const nonce = 'a'.repeat(24);
  const sample = { ...draft, body:'<script>bad()</script>', chapters: [{ seconds: 0, title:'</script><script>bad()</script>' }] };
  const html = content.renderPreview(sample, nonce);
  assert.ok(html.includes('content="' + content.previewPolicy(nonce) + '"'));
  assert.ok(content.previewPolicy(nonce).includes("script-src 'nonce-" + nonce + "'"));
  assert.equal((html.match(/<script /g) || []).length, 1);
  assert.ok(html.includes('<script nonce="' + nonce + '">'));
  assert.doesNotMatch(html, /<script>bad/);
  for (const invalid of [undefined, "' unsafe-inline", 'a'.repeat(25)]) {
    assert.doesNotMatch(content.previewPolicy(invalid), /script-src/);
    assert.doesNotMatch(content.renderPreview(sample, invalid), /<script /);
  }
  assert.doesNotMatch(content.renderPreview({ ...sample, chapters: [] }, nonce), /<script /);
  assert.doesNotMatch(content.renderPreview({ ...sample, video: null, videoUrl: '' }, nonce), /<script /);
});

test('Markdown 支持各读者栏目和步骤链接，拒绝后台、未知地址及路径穿越', () => {
  for (const area of ['academy', 'paths', 'cases', 'prompts', 'changelog', 'blog', 'help', 'faq']) {
    for (const end of ['', '/item', '/item#step-2', '?topic=item', '?q=term']) {
      const url = '/' + area + end;
      assert.ok(content.md.render('[阅读](' + url + ')').includes('href="' + url + '"'));
    }
  }
  for (const url of ['/admin/editorial', '/draft-preview/id', '/unknown/entry', '//example.com', '/help/..', '/faq/../admin', '/help/%2e%2e', '/academy/entry?other=1', '/uploads/%2e%2e%2fprivate', 'javascript:bad', 'https://user:password@example.org']) {
    assert.doesNotMatch(content.md.render('[阅读](' + url + ')'), /<a /, url);
  }
  const body = '[阅读](/help/item)\n[无效](/admin)\n`[代码](/admin)`';
  const result = content.inspectPracticeLinks(body);
  assert.equal(result.active, 1);
  assert.deepEqual(result.missing, [2]);
  assert.match(content.renderPreview({ body }), /第 2 行/);
  assert.ok(content.md.render('[练习](' + published.practicePath + ')').includes('href="https://tupu.design' + published.practicePath + '"'));
});

test('媒体库文件只接受本站路径或当前本机端口，拒绝外来绝对地址', () => {
  const local = '/uploads/media_123.png';
  for (const prefix of ['', 'http://localhost:1340', 'http://127.0.0.1:1340']) {
    assert.equal(content.upload(prefix + local), local);
    assert.ok(content.md.render('![图片](' + prefix + local + ')').includes('src="' + local + '"'));
  }
  for (const prefix of ['https://example.org', 'http://localhost:1234', 'http://127.0.0.1:1234']) {
    assert.equal(content.upload(prefix + local), '');
    assert.doesNotMatch(content.md.render('![图片](' + prefix + local + ')'), /<img /);
  }
});
