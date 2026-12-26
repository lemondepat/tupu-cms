import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { allowTokenAction, tools } from '../src/access.ts';
import { chaptersOf, renderPreview } from '../src/preview.ts';
import { withTeachingFields } from '../scripts/token-fields.mjs';

test('Codex 和服务端允许相同的八个工具', () => {
  const config = readFileSync(new URL('../.codex/config.toml', import.meta.url), 'utf8');
  assert.deepEqual(new Set(JSON.parse(config.match(/enabled_tools = (.*)/)[1])), tools);
  assert.equal(tools.size, 8);
  for (const t of tools) assert.match(t, /^(?:(?:list|get)_(?:article|category|tag)|(?:create|update)_article)$/);
});
test('只允许令牌写文章草稿，丢弃、删除、发布、撤回和未知操作一律拒绝', () => {
  const article = 'api::article.article';
  for (const action of ['create','update']) {
    assert.equal(allowTokenAction(article,action,'draft'), true);
    assert.equal(allowTokenAction(article,action,'published'), false);
    assert.equal(allowTokenAction(article,action), false);
    for (const uid of ['api::category.category','api::tag.tag','admin::user'])
      assert.equal(allowTokenAction(uid,action,'draft'),false);
  }
  for (const action of ['discardDraft','delete','publish','unpublish','clone','unknown'])
    assert.equal(allowTokenAction(article,action,'draft'),false);
});
test('预览同屏展示视频与互动课程，链接限定在主站，正文不执行 HTML', () => {
  const html = renderPreview({title:'<script>bad()</script>',body:'## 试一试\n\n[链接](javascript:bad)',practicePath:'/app/practice/tupu-whats-new/whatsnew-seedance-video-edit', video:{url:'/uploads/test.mp4'}, videoUrl:'https://example.com/remote.mp4'});
  assert.match(html, /<video [^>]*src="\/uploads\/test.mp4"/);
  assert.match(html, /href="https:\/\/tupu.design\/app\/practice\/tupu-whats-new\/whatsnew-seedance-video-edit"/);
  assert.match(html, /<h2>试一试/);
  assert.doesNotMatch(html, /<script|href="javascript:|example.com/);
  const invalid = renderPreview({ practicePath:'//example.com', canvasPath:'/review/123',videoUrl:'javascript:alert(1)',cover:{url:'/uploads/%2e%2e%2fsecret'} });
  assert.doesNotMatch(invalid,/<video |<img |<a /);
});
test('富文本媒体库插图支持两个本机域名，拒绝外站与目录跳转', () => {
  for (const host of ['localhost', '127.0.0.1']) {
    const html = renderPreview({body:'![画布](http://' + host + ':1337/uploads/canvas.jpg)'});
    assert.match(html, /<img loading="lazy" src="\/uploads\/canvas.jpg" alt="画布">/);
  }
  assert.doesNotMatch(renderPreview({ body:'![画布](https://outside.example/uploads/a.jpg)' }), /<img /);
});
test('课程选择器提供主站单课路径，包含演示片对应的跟练', () => {
  const groups = JSON.parse(readFileSync(new URL('../src/admin/extensions/lessons.json', import.meta.url)));
  const paths = groups.flatMap(group => group.lessons.map(l => l.path));
  assert.equal(new Set(paths).size, paths.length);
  assert.ok(paths.includes('/app/practice/tupu-whats-new/whatsnew-seedance-video-edit'));
  for (const path of paths) assert.match(path, /^\/app\/practice\/[a-z0-9-]+\/[a-z0-9-]+$/);
});

test('草稿预览显示中文栏目、场景、难度、章节和可复制提示词，均按纯文本转义', () => {
  const html = renderPreview({
    section: 'cases', scenario: '海报 <img>', difficulty: 'intermediate',
    prompt: '第一行\n</pre><script>bad()</script>',
    chapters: [{ title: '调整<运镜>', seconds: 61, step: 2 }],
  });
  assert.match(html, /草稿预览/);
  assert.match(html, /创作案例/);
  assert.match(html, /海报 &lt;img&gt; · 进阶/);
  assert.match(html, /01:01|1:01/);
  assert.match(html, /调整&lt;运镜&gt;/);
  assert.match(html, /跟练第 2 步/);
  assert.match(html, /第一行\n&lt;\/pre&gt;/);
  assert.doesNotMatch(html, /<script>|<img>/);
  assert.match(renderPreview({section:'prompts'}), /提示词资源/);
});

test('章节允许小数秒，清除多余键，拒绝无效数组、负时间、空白标题和无效步骤', () => {
  const rows = [{seconds:1.5, title:' 光影 ', private:'ignored'}, {seconds:0, title:'起始', step:1}];
  assert.deepEqual(chaptersOf(JSON.stringify(rows)), [rows[1], {seconds:1.5,title:'光影'}]);
  for (const input of [null, undefined, [], '[]']) assert.deepEqual(chaptersOf(input), []);
  for (const input of [{}, 'invalid', [null], [{seconds:-1, title:'起始'}], [{seconds:0,title:' '}],
    [{seconds:Infinity,title:'开始'}], [{seconds:0,title:'起始',step:0}], [{seconds:0,title:'起始',step:1.2}]]) {
    assert.equal(chaptersOf(input), null);
  }
});

test('追加教学字段不会添加权限动作、覆盖条件或放开标签和分类', () => {
  const source = ['read','create','update'].map(action => ({
    action:'plugin::content-manager.explorer.' + action, subject:'api::article.article',
    properties:{fields:['title']}, conditions:['keep'], actionParameters:{},
  }));
  const category = { ...source[0], subject:'api::category.category', properties:{fields:['name']} };
  const tag = { ...category, subject:'api::tag.tag' };
  const result = withTeachingFields([...source, category, tag]);
  assert.deepEqual(result, [
    ...source.map(rule => ({ ...rule, properties:{fields:['title','scenario','difficulty','prompt','chapters']} })),
    category, tag,
  ]);
  assert.deepEqual(result, withTeachingFields(result));
  assert.deepEqual(source[0].properties.fields, ['title']);
  assert.throws(() => withTeachingFields([{ ...source[0], properties:{} }]), /白名单/);
});
