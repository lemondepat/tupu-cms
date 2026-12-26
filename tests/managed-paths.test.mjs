import test from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { createRequire } from 'node:module';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { md } from '../src/preview.ts';

const bundle = await build({
  stdin: {
    contents: `
      export { paths, hydratePaths } from './reader/Paths';
      export { journal, Journal, hydrateJournal, studyMedia } from './reader/Journal';
      export { releases } from './reader/resources';
      export { Library, hydrateReleases } from './reader/Library';
    `,
    resolveDir: process.cwd(),
  },
  bundle: true, write: false, loader: { '.css': 'empty' }, jsx: 'automatic',
  platform: 'node', format: 'cjs', packages: 'external',
});
const mod = { exports: {} };
new Function('module', 'require', bundle.outputFiles[0].text)(mod, createRequire(import.meta.url));
const { paths, hydratePaths, journal, Journal, hydrateJournal, releases, Library, hydrateReleases } = mod.exports;
const render = (component, props) => renderToStaticMarkup(createElement(component, { courses: [], ...props }));
const reviewDate = '2026-12-20T02:10:00.000Z';

test('允许本机媒体和中文文件名，拒绝外部地址与编码路径穿越', () => {
  const { studyMedia } = mod.exports;
  assert.equal(studyMedia('/uploads/样例 图.jpg'), '/uploads/' + encodeURIComponent('样例 图.jpg'));
  for (const url of ['//example.org/a', '/uploads/%2e%2e%2fabc', '/uploads/%', '/learn/../bad', '/uploads/a%5Cb'])
    assert.equal(studyMedia(url), '');
});

test('路径按 CMS 指定的顺序和步骤展示，非法字段和未发布草稿不会混入普通浏览', () => {
  const snapshot = paths.slice();
  const rows = snapshot.map((row, i) => ({
    section: 'academy', title: '编辑的标题' + i, summary: '编辑的摘要', cover: '/uploads/test.png', reviewDate,
    readerData: { ...row, kind: 'path', id: row.slug, order: snapshot.length - i, checks: ['新任务'], task: '已修改' },
  }));
  hydratePaths(rows, true);
  assert.deepEqual(paths.map(p => p.slug), snapshot.map(p => p.slug).reverse());
  assert.equal(paths[0].cover, '/uploads/test.png');
  assert.deepEqual(paths[0].checks, ['新任务']);
  assert.equal(paths[0].task, '已修改');
  assert.equal(paths[0].preview, true);
  const [{ readerData: valid }] = rows;
  const invalid = [{ checks: [] }, { lessons: [null] }, { id: '../reset' }, { cover: '//invalid.com/a.jpg' }];
  hydratePaths(invalid.map(patch => ({ ...rows[0], cover: '', readerData: { ...valid, ...patch } })), true);
  assert.equal(paths.length, 0);
  hydratePaths(rows, false);
  assert.deepEqual(paths, snapshot);
  hydratePaths([{ ...rows[0], publishedAt: reviewDate }], false);
  assert.equal(paths.length, snapshot.length);
  assert.equal(paths.find(p => p.slug === valid.id).title, rows[0].title);
  hydratePaths([], false);
  assert.deepEqual(paths, snapshot);
});

test('手记正文可改时间点、段落和提示词，保留视频暂停和前后素材切换', () => {
  const snapshot = journal.slice();
  const original = snapshot.find(n => n.video);
  const note = {
    slug: original.slug, section: 'blog', title: '手记改稿', summary: '新摘要', prompt: '新练习提示词', reviewDate,
    readerData: { ...original, kind: 'journal', assignment: '新交付要求', bodyHtml: '<script>bad()</script>' },
    bodyHtml: md.render('## 1.25 秒 · 新片段\n\n只留**一束光**。'),
  };
  hydrateJournal([note], true);
  assert.equal(journal.length, 1);
  assert.equal(journal[0].sections[0].cue, 1.25);
  assert.equal(journal[0].sections[0].text, '只留一束光。');
  const html = render(Journal, { slug: original.slug });
  for (const s of ['新片段', '新交付要求', '新练习提示词', '<strong>一束光</strong>', '原始素材', '1.25 秒', original.video])
    assert.ok(html.includes(s), s);
  assert.doesNotMatch(html, /<script>|让观众先看见咖啡/);
  hydrateJournal([{ ...note, readerData: { ...note.readerData, before: '//invalid.com/a.jpg' } }], true);
  assert.equal(journal.length, 0);
  hydrateJournal([note], false);
  assert.deepEqual(journal, snapshot);
});

test('版本索引按日期倒序，旧锚点可用，草稿只显示一次并标记为预览', () => {
  const snapshot = releases.slice();
  const version = snapshot[0].version;
  const draft = {
    section: 'updates', title: '修订说明', bodyText: '新的说明', bodyHtml: md.render('- **新的说明**'), reviewDate,
    readerData: { kind: 'release', version, date: '2026-03-04' },
  };
  hydrateReleases([draft, draft, { ...draft, readerData: { ...draft.readerData, version: 'v3.0', date: '2026-02-30' } }], true);
  assert.equal(releases.length, 1);
  assert.match(releases[0].notes.join(' '), /新的说明/);
  const plain = { title: '普通更新草稿', href: '/changelog/recent', section: 'updates', reviewDate };
  const html = render(Library, { section: 'updates', articles: [draft, plain] });
  assert.ok(html.includes('id="' + version + '"'));
  assert.ok(html.includes('2026年3月4日'));
  assert.equal(html.match(/新的说明/g).length, 1);
  assert.equal(html.match(/草稿预览/g).length, 2);
  assert.match(html, /普通更新草稿/);
  hydrateReleases([draft], false);
  assert.deepEqual(releases, snapshot);
  hydrateReleases([{ ...draft, publishedAt: reviewDate }], false);
  assert.equal(releases.length, snapshot.length);
  assert.equal(releases.at(-1).version, version);
  hydrateReleases([], false);
});
