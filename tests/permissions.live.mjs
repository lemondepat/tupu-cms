// Uses an unassigned identifier, never an editor's draft.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { call, rpc } from '../scripts/mcp.mjs';
import { base } from '../scripts/admin.mjs';

test('匿名不能读文章、调用 MCP 或预览草稿', async () => {
  const listing = await fetch(base + '/api/articles');
  assert.equal(listing.status, 403);
  const unsigned = await fetch(base + '/draft-preview/000000000000000000000000');
  assert.equal(unsigned.status, 404);
  const guest = await fetch(base + '/mcp', {
    method:'POST', headers:{'Content-Type':'application/json', Accept:'application/json, text/event-stream'},
    body:JSON.stringify({jsonrpc:'2.0',id:1,method:'tools/list'}),
  });
  assert.equal(guest.status,401);
});

test('真实令牌能读取三类内容，危险工具未授权或被服务端拦截', async () => {
  const available = (await rpc('tools/list')).tools.map(t => t.name);
  for (const type of ['article','category','tag']) {
    const listing = await call('list_' + type, { pageSize: 1 });
    assert.ok(Array.isArray(listing.results));
  }
  for (const tool of ['create_article','update_article']) assert.ok(available.includes(tool));
  const documentId = '000000000000000000000000';
  for (const tool of ['publish_article','unpublish_article','delete_article','discard_article_draft','create_category','update_tag']) {
    if (tool !== 'discard_article_draft') assert.ok(!available.includes(tool));
    await assert.rejects(call(tool,{documentId}), /仅允许读取内容和编辑文章草稿/);
  }
});
