import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';

function model(name) {
  return JSON.parse(readFileSync(new URL(`../src/api/${name}/content-types/${name}/schema.json`, import.meta.url)));
}
test('文章、分类、标签均需要人工发布', () => {
  for (const name of ['article', 'category', 'tag']) assert.equal(model(name).options.draftAndPublish, true);
});
test('七类文章可附上视频、互动课程和示例画布，学习路径使用结构化内容', () => {
  const a = model('article').attributes;
  assert.deepEqual(a.section.enum, ['updates','blog','academy','help','faq','cases','prompts']);
  assert.equal(a.readerData.customField, 'global::reader-content');
  assert.equal(a.scenario.type, 'string');
  assert.deepEqual(a.difficulty.enum, ['beginner','intermediate','professional']);
  assert.equal(a.prompt.type, 'text');
  assert.equal(a.chapters.customField, 'global::teaching-chapters');
  for (const field of ['scenario', 'difficulty', 'prompt', 'chapters']) assert.ok(!a[field].required);
  assert.deepEqual(a.video.allowedTypes, ['videos']);
  assert.equal(a.video.multiple, false);
  assert.equal(a.videoUrl.type, 'string');
  assert.equal(a.practicePath.type, 'string');
  assert.match('/app/practice/group/unit', new RegExp(a.practicePath.regex));
  for (const input of ['https://example.com', '/review/123','/app/practice/a/../x','/app/practice/invalid']) assert.doesNotMatch(input, new RegExp(a.practicePath.regex));
  assert.doesNotMatch('/review/123', new RegExp(a.canvasPath.regex));
  assert.match('/preview/abc-123', new RegExp(a.canvasPath.regex));
  assert.equal(a.relatedArticles.target, 'api::article.article');
  assert.equal(a.category.target, 'api::category.category');
  assert.equal(a.tags.target, 'api::tag.tag');
});
