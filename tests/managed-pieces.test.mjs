import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { build } from 'esbuild';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

// Render the same TSX components as the reader, without a running Strapi server.
const bundle = await build({
  stdin: {
    contents: 'export { Studio } from "./reader/Studio"; export { pieces } from "./reader/collections";',
    resolveDir: process.cwd(),
  },
  bundle: true, format: 'cjs', platform: 'node', packages: 'external',
  write: false, jsx: 'automatic', loader: { '.css': 'empty' },
});
const module = {};
Function('require', 'module', bundle.outputFiles[0].text)(createRequire(import.meta.url), module);
const { Studio, pieces } = module.exports;
const render = (portal, kind, slug) => renderToStaticMarkup(createElement(Studio, { portal, kind, slug }));
const id = 'basics-multi-ref';
const alias = 'sample-' + id;
const course = {
  id, href: '/academy/course-' + id, title: '练习', cover: '/learn/media/original.jpg',
  lesson: { id, path: '/app/practice/basics/multi-ref', steps: [{ prompt: '旧提示词' }, { prompt: '旧提示词' }] },
};
const portal = { courses: [course], articles: [], offline: false };
function article(section, changes = {}) {
  const slug = (section === 'prompts' ? 'prompt-' : '') + alias;
  return {
    section, title: '最新标题', summary: '最新摘要', slug, href: '/' + section + '/' + slug,
    bodyHtml: '<p>最新正文</p>', bodyText: '最新正文', prompt: '新版提示词', scenario: '电商设计',
    readerData: { kind: 'piece', id: alias, type: '光影', lessonId: id, step: 2,
      before: '/learn/media/input.jpg', cover: '/learn/kits/output.jpg' },
    tags: [], relatedSlugs: [], chapters: [], ...changes,
  };
}

test('审阅页清空案例和提示词后不出现内置条目，普通读者仍能用原有示例', () => {
  for (const section of ['cases', 'prompts']) {
    const items = pieces(portal, section);
    assert.ok(items.find(p => p.slug === alias));
    assert.ok(items.find(p => p.slug === 'dusk-coffee'));
    assert.deepEqual(pieces({ ...portal, review: true }, section), []);
  }
});

test('同一组案例与提示词独立去重，迁移后能保留旧链接和跟练步骤', () => {
  const original = article('prompts');
  const data = { ...portal, review: true, articles: [
    original, article('prompts', { slug: 'old', title: '过时稿' }), article('cases'),
  ] };
  const prompts = pieces(data, 'prompts');
  assert.equal(prompts.length, 1);
  const p = prompts[0];
  assert.equal(p.href, '/prompts/' + alias);
  assert.equal(p.article, original);
  assert.equal(p.kind, '光影');
  assert.equal(p.course, course);
  assert.equal(p.plan, undefined);
  assert.equal(p.step, 2);
  assert.equal(p.cover, original.readerData.cover);
  const html = render(data, 'prompts', alias);
  for (const s of ['最新标题', '最新摘要', '新版提示词', '<p>最新正文</p>', '跟练第 2 步', '/cases/' + alias])
    assert.ok(html.includes(s), s);
  assert.doesNotMatch(html, /过时稿|旧提示词/);
  assert.equal(pieces(data, 'cases')[0].href, '/cases/' + alias);
  const live = pieces({ ...data, review: false }, 'prompts');
  assert.equal(live.filter(item => item.slug === alias).length, 1);
});

test('案例保留样片交互，正文与提示词只采用 CMS 最新内容', () => {
  const current = article('cases', { cover: '/uploads/new.jpg', prompt: '' });
  const data = { ...portal, review: true, articles: [current] };
  const [sample] = pieces(data, 'cases');
  assert.equal(sample.cover, current.cover);
  assert.equal(sample.before, '/learn/media/input.jpg');
  assert.equal(sample.exampleId, id);
  const html = render(data, 'cases', alias);
  for (const s of ['最新标题', '最新正文', '拖动对比原图', '练习参考图分工']) assert.ok(html.includes(s), s);
  assert.doesNotMatch(html, /成品检查|旧提示词|查看并改写本例提示词|改写提示词/);
});

test('导入的商品案例只显示一次改写区，改写稿与新媒体优先', () => {
  const row = article('cases', {
    slug: 'dusk-coffee', readerData: { kind: 'piece', id: 'dusk-coffee' }, video: '/uploads/spot.mp4',
  });
  const html = render({ ...portal, review: true, articles: [row] }, 'cases', row.slug);
  assert.match(html, /试做电商套图/);
  assert.match(html, /\/uploads\/spot.mp4/);
  assert.equal(html.match(/<textarea/g)?.length, 1);
  assert.doesNotMatch(html, /复刻这张商品图/);
});

test('无效媒体和别名不能改写路由或发起站外请求，空练习路径不误配其他课程', () => {
  const plain = article('cases', { slug: 'custom', practicePath: '', readerData: {
    kind: 'piece', id: '../other', cover: '//example.invalid/image.jpg', before: '/learn/../../secret',
  } });
  const data = { courses: [{ id: 'no-lesson' }], articles: [plain], review: true };
  const [p] = pieces(data, 'cases');
  assert.equal(p.href, '/cases/custom');
  assert.equal(p.course, undefined);
  assert.equal(p.cover, '');
  assert.equal(p.before, undefined);
});

test('逐个迁移内置案例、提示词和变体，保留各自的原图、封面、视频与步骤', async () => {
  const { inventory } = await import('../scripts/migration/inventory.mjs');
  const source = await inventory();
  for (const section of ['cases', 'prompts']) {
    const samples = source[section];
    const articles = samples.map(p => article(section, {
      slug: (section === 'prompts' ? 'prompt-' : '') + p.slug,
      title: '新稿 · ' + p.title,
      prompt: '改写 · ' + p.prompt,
      readerData: {
        kind: 'piece', id: p.slug, type: p.kind, lessonId: p.course?.id,
        cover: p.cover, before: p.before, step: p.step,
      },
    }));
    const courses = samples.flatMap(p => p.course ? [p.course] : []);
    const managed = pieces({ courses, articles, review: true }, section);
    assert.ok(samples.length > 0);
    assert.equal(managed.length, samples.length);
    for (const [i, sample] of samples.entries()) {
      const actual = managed[i];
      for (const key of ['slug', 'href', 'cover', 'before', 'step', 'video', 'kind']) {
        assert.equal(actual[key], sample[key], section + '/' + sample.slug + ' ' + key);
      }
      assert.equal(actual.course?.id, sample.course?.id);
      assert.equal(actual.exampleId, sample.plan?.id);
      assert.equal(actual.title, articles[i].title);
      assert.equal(actual.prompt, articles[i].prompt);
    }
  }
});
