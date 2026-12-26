import test from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { createRequire } from 'node:module';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { md } from '../src/preview.ts';

// Build the same TSX used in the reader, injecting a local URL for deep-link tests.
const source = await build({
  stdin: { contents: "export * from './reader/SupportCatalog'; export { Reference } from './reader/Support';",
    resolveDir: process.cwd() },
  format: 'cjs', bundle: true, write: false, platform: 'node', packages: 'external',
  loader: { '.css': 'empty' }, jsx: 'automatic',
});
const url = new URL('http://127.0.0.1:1337/help');
const app = { exports: {} };
new Function('module', 'require', 'location', source.outputFiles[0].text)(app, createRequire(import.meta.url), url);
const { references, referenceText, lessonReferences, Reference } = app.exports;
const reviewDate = '2026-12-20T08:00:00Z';
const lesson = { id: 'basics-image-i2i', path: '/app/practice/image/basics-image-i2i', steps: [{}, {}] };
const courses = [{ id: lesson.id, title: '猫咖课堂', href: '/academy/course-' + lesson.id, lesson }];
const row = {
  section: 'help', slug: 'first-image', title: '新图像教程', href: '/help/first-image',
  summary: '修改过的讲义', bodyHtml: md.render('## 选择\n\n1. 选中猫咖\n2. 写下灯光'),
  bodyText: '选择 选中猫咖 写下灯光', category: '归档', reviewDate,
  readerData: {kind:'support', group:'拍摄准备', keywords:'灯光师 试拍', relatedId:'entry-test',
    lessonId:lesson.id, lessonStep:2 },
};
const answer = { ...row, section:'faq', slug:'entry-test', href:'/faq/entry-test',
  title:'图像过暗怎么办？', readerData:{kind:'support',group:'拍摄准备',lessonId:lesson.id}};
const hidden = { ...row, reviewDate:undefined, slug:'hidden', title:'未授权草稿',
  readerData:{...row.readerData,reviewDate} };

function render(articles, search) {
  url.search = search;
  return renderToStaticMarkup(createElement(Reference, {section:'help', articles, courses}));
}

test('本地审阅按服务器授权逐条接收，未迁入的旧答案不会回填到其他栏目', () => {
  assert.deepEqual(references([row,hidden],'faq'),[]);
  assert.deepEqual(references([{...row,section:'academy'},hidden],'help'),[]);
  const list = references([row, hidden], 'help');
  assert.equal(list.length,1);
  assert.equal(list[0].group,'拍摄准备');
  assert.equal(list[0].lessonStep,2);
  assert.equal(list[0].relatedId,'entry-test');
  assert.match(referenceText(list[0]),/灯光师/);
  assert.match(referenceText(list[0]),/选中猫咖/);
  assert.doesNotMatch(referenceText(list[0]),/未授权草稿|红伞/);
  const related = lessonReferences([row,answer,hidden],lesson);
  assert.equal(related.guide?.article,row);
  assert.deepEqual(related.questions.map(q => q.article),[answer]);
});

test('公开站沿用未迁入的帮助，同名或同路径仅保留新版，内嵌预览日期不生效', () => {
  const original = references([], 'help');
  const published = {...row,reviewDate:undefined,publishedAt:reviewDate};
  const older = {...published, title:'旧版教程', publishedAt:'2026-11-30T00:00:00Z'};
  const duplicate = {...older, slug:'other', title:row.title+'？'};
  const list = references([published,older,duplicate,hidden],'help');
  assert.equal(list.length,original.length);
  assert.equal(list[0].title,row.title);
  assert.ok(list.some(e => !e.article));
  assert.ok(!list.some(e => e.id==='hidden'));
});

test('关键词检索和旧链接能展开服务端正文、指定跟练步骤及关联问答', () => {
  for(const q of ['?q=灯光师 选中猫咖','?topic=first-image']){
    const html = render([row,answer,hidden],q);
    assert.match(html,/<li>选中猫咖<\/li>/);
    assert.doesNotMatch(html,/未授权草稿|红伞/);
    assert.match(html,/href="\/faq\/entry-test"/);
    assert.match(html,/drill=1&amp;step=2/);
    assert.match(html,/practice=1&amp;step=2/);
  }
});

test('编辑元数据不注入 HTML，错误的步骤和已清空的关联不恢复内置默认关系', () => {
  const invalid = { ...row, readerData:{kind:'support', group:{}, keywords:['不可用'], bodyHtml:'<script>oops</script>',
    lessonId:lesson.id, lessonStep:999}, bodyHtml:md.render('<script>unsafe</script>') };
  const html = render([invalid,answer],'?topic=first-image');
  assert.match(html,/&lt;script&gt;unsafe/);
  assert.doesNotMatch(html,/<script>|step=999|oops/);
  const [e]=references([{...row,readerData:{kind:'support'}}],'help');
  assert.equal(e.relatedId,undefined);
  assert.equal(e.lessonId,undefined);
});

test('迁入的关联改为另一门课后跟随新步骤，移除关联后不再发送旧练习入口', () => {
  const moved = { ...row, slug:'board-snapshot', href:'/help/board-snapshot' };
  const html = render([moved],'?topic=board-snapshot');
  assert.match(html,/course-basics-image-i2i\?drill=1&amp;step=2/);
  assert.doesNotMatch(html,/sketch-board/);
  const cleared = render([{...moved,readerData:{kind:'support'}}],'?topic=board-snapshot');
  assert.doesNotMatch(cleared,/drill=|sketch-board|practice=1/);
});
