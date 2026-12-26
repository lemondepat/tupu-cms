import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import JSZip from 'jszip';
import { renderPreview } from '../src/preview.ts';
import {
  agentBrief,
  referenceName,
  copyScene,
  lightScene,
  planFeedback,
  reviewPitch,
  validPlugin,
  examples,
  readBook,
  proposalKit,
} from '../reader/agent-model.ts';
import { kitArchive } from '../reader/canvas-kit.ts';
import films from '../public/learn/recordings-index.json' with { type: 'json' };
test('只粘贴名字、未切换手动确认、交换版位比例或漏掉先审方案时应给出提示', () => {
  assert.equal(planFeedback(agentBrief, '', false).length, 2);
  const review = text => planFeedback(text, referenceName, true);
  assert.deepEqual(review(agentBrief), []);
  assert.deepEqual(review(agentBrief.replaceAll(':', '：')), []);
  assert.match(review(agentBrief.replace('@', '')).join(''), /失效/);
  assert.match(review(agentBrief.replace('16:9', '9:16')).join(''), /版位/);
  assert.match(review(agentBrief.replace('16:9 和手机开屏 9:16', '9:16 和手机开屏 16:9')).join(''), /版位/);
  assert.match(
    review(agentBrief.replace('第一轮只列构图清单，不出图。', '列清单并出图。')).join(''),
    /第一轮/,
  );
  assert.match(review(agentBrief.replace('虞美人', '品牌字标')).join(''), /花朵/);
});
test('第六课文案与布光的情景词分开判断，验证 10/50 字和插件名', () => {
  for (const sample of ['晚餐', '双人晚餐', '不要晚餐']) assert.equal(copyScene(sample), 'dinner');
  for (const sample of ['餐厅', '餐桌']) {
    assert.equal(copyScene(sample), 'reading');
    assert.equal(lightScene(sample), 'dinner');
    const mismatch = { ...examples.reading, light: sample };
    assert.match(reviewPitch('reading', mismatch), /双人晚餐/);
    assert.throws(() => proposalKit('reading', mismatch), /核对场景词/);
  }
  assert.ok(validPlugin('光线_B-2'));
  assert.equal(validPlugin('光线 B'), false);
  assert.equal(validPlugin('图'.repeat(65)), false);
  for (const [title, body, ok] of [
    ['字'.repeat(10), '好'.repeat(50), true],
    ['字'.repeat(11), '短句', false],
    ['标题', '好'.repeat(51), false],
    ['  ', '文案', false],
  ]) {
    assert.equal(reviewPitch('reading', { ...examples.reading, title, body }) === '', ok);
  }
  assert.deepEqual(readBook({ current: 'strange', reading: null, dinner: { title: 42 } }), {
    current: 'reading',
    ...examples,
  });
});
test('两版提案都保留可编辑的三条文字和三张图，未创建插件或生成任务', async () => {
  for (const id of ['reading', 'dinner']) {
    const item = { ...examples[id], title: '第一首歌' };
    const bytes = await kitArchive(proposalKit(id, item), path => readFile('public' + path));
    const zip = await JSZip.loadAsync(bytes);
    const c = JSON.parse(await zip.file('canvas.json').async('string'));
    assert.equal(c.version, 1);
    const { nodes, edges } = c.workflow;
    assert.equal(nodes.length, 6);
    assert.deepEqual(edges, []);
    assert.ok(nodes.every(n => n.data.status === 'idle'));
    assert.equal(nodes.filter(n => n.type === 'text').length, 3);
    for (const n of nodes.filter(n => n.type === 'image')) assert.ok(zip.file(n.data.content));
    assert.ok(nodes.some(n => n.data.content.endsWith('lesson06-' + id + '.png')));
    assert.ok(nodes.some(n => n.data.content === item.title + '\n\n' + item.body));
    assert.ok(nodes.some(n => n.data.name === item.plugin && n.data.content === item.light));
    assert.ok((await zip.file('README.txt').async('string')).includes('第一首歌'));
  }
});
test('两课在预览里可以跟练，替换影片后不套用样片字幕', () => {
  for (const [id, n, label] of [
    ['whatsnew-agent-v2', 8, '试查素材引用'],
    ['basics-inspire-agent', 9, '试做音箱提案'],
  ]) {
    const f = films.find(f => f.path.endsWith('/' + id));
    assert.equal(f.chapters.length, n);
    const d = { title: '提案', body: '示例', section: 'academy', practicePath: f.path };
    const html = renderPreview(d, films);
    for (const text of [label, f.url, f.captions, '/academy/course-' + id + '?drill=1'])
      assert.ok(html.includes(text));
    const own = renderPreview({ ...d, video: { url: '/uploads/demo.mp4' } }, films);
    assert.ok(!own.includes(f.captions) && !own.includes(f.url));
  }
});
test('有字幕的学院录屏覆盖每章，检查字幕先后顺序及有效时长', async () => {
  const tagged = films.filter(f => f.captions);
  assert.ok(tagged.length >= 7);
  for (const f of tagged) {
    const file = await readFile('public' + f.captions, 'utf8');
    assert.match(file, /^WEBVTT/);
    const times = [...file.matchAll(/(\d\d):(\d\d):(\d\d\.\d+) --> (\d\d):(\d\d):(\d\d\.\d+)/g)].map(m => [
      m[1] * 3600 + m[2] * 60 + Number(m[3]),
      m[4] * 3600 + m[5] * 60 + Number(m[6]),
    ]);
    for (const [i, [from, to]] of times.entries())
      assert.ok(to > from && (!i || times[i - 1][1] <= from), f.path + ' cue ' + i);
    for (const [i, ch] of f.chapters.entries())
      assert.ok(
        times.some(([from]) => from >= ch.seconds && from < (f.chapters[i + 1]?.seconds ?? Infinity)),
        f.path + ' chapter ' + i,
      );
  }
});
