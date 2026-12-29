import { test } from 'node:test';
import assert from 'node:assert/strict';
import { articleRead, collectDesk, notesFor, readableFields, sectionKey } from '../src/admin/extensions/editorial.ts';

const allowed = readableFields([articleRead]);
const page = (results, number = 1, pageCount = 1, total = results.length) => ({
  results, pagination: { page: number, pageCount, total },
});
const draft = {title:'A', section:'cases', documentId:'a', status:'draft'};

test('空库没有内置选题、课程或待处理的草稿', async () => {
  const desk = await collectDesk(async () => page([], 1, 0, 0), allowed);
  assert.deepEqual(desk, {total:0,rows:[],review:[]});
});

test('栏目和计数按最新编辑版本归类，首页只读取第一页', async () => {
  const published = {...draft, title:'B', documentId:'b', status:'published', section:'academy', readerData:{kind:'path'}};
  const changed = {...draft, title:'A！', documentId:'c', status:'modified'};
  const pages = [page([draft, published],1,2,3),page([changed],2,2,3)];
  const desk = await collectDesk(async n => pages[n-1], allowed);
  assert.equal(desk.total, 3);
  assert.deepEqual(desk.review.map(r=>r.id), ['a','c']);
  assert.equal(desk.rows[1].section,'paths');
  assert.equal(sectionKey('academy',{kind:'lesson'}),'academy');
  assert.equal(sectionKey('help',{kind:'path'}),'help');
  assert.ok(desk.review.every(row => row.notes[0].text.includes('同名')));
  const home=await collectDesk(async n=>{assert.equal(n,1);return pages[0]},allowed,true);
  assert.equal(home.rows.length,2);
});

test('工作台隐藏不可见的字段，禁止跨内容类型继承权限', async () => {
  const wrong = [{...articleRead,subject:'api::tag.tag'}, {...articleRead,action:'plugin::content-manager.explorer.update'}];
  assert.equal(readableFields(wrong).size,0);
  const subset = readableFields([...wrong,{...articleRead,properties:{fields:['section']}}]);
  const desk = await collectDesk(async()=>page([{...draft,title:'hidden-title',body:'hidden-body',section:'academy',readerData:{kind:'path'}}]),subset);
  assert.equal(desk.rows[0].section,'academy');
  assert.doesNotMatch(JSON.stringify(desk),/hidden-title|hidden-body/);
  assert.deepEqual(desk.rows[0].notes,[]);
});

test('重复标识、分页混乱及越界章节均给出提示', async()=>{
  await assert.rejects(collectDesk(async n=>page([draft],n,2,2),allowed),/稿件列表/);
  await assert.rejects(collectDesk(async ()=>page([],1,1,3),allowed),/分页/);
  const messages=notesFor({section:'academy',readerData:{kind:'lesson',steps:[{}]},video:true,chapters:[{seconds:0,title:'A',step:5}]},null);
  assert.ok(messages.some(m=>m.state==='check'&&m.text.includes('5')));
});
