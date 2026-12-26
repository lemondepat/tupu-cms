import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import JSZip from 'jszip';
import { kitFor, kitArchive } from '../reader/canvas-kit.ts';

const read = url => readFile(new URL('../public' + url, import.meta.url));
const catalog = JSON.parse(await read('/learn/catalog.json'));
const lesson = id => catalog.find(l => l.id === id);
const unpack = async (kit, load = read) => {
  const zip = await JSZip.loadAsync(await kitArchive(kit, load));
  const canvas = JSON.parse(await zip.file('canvas.json').async('string'));
  const readme = await zip.file('README.txt').async('string');
  return { zip, canvas, readme };
};

test('主站格式练习包包含可用素材、空闲节点与正确连线，参考效果不冒充新生成内容', async () => {
  const available = catalog.map(l => kitFor(l)).filter(Boolean);
  assert.ok(available.length >= 18);
  for (const kit of available) {
    assert.ok(kit.prompt.trim());
    const { zip, canvas, readme } = await unpack(kit);
    assert.equal(canvas.version, 1);
    assert.equal(canvas.title, kit.title);
    assert.ok(readme.includes(kit.prompt));
    const { nodes, edges } = canvas.workflow;
    const byId = new Map(nodes.map(n => [n.id, n]));
    assert.equal(nodes.length, byId.size);
    for (const n of nodes) {
      assert.ok(Number.isFinite(n.position.x) && Number.isFinite(n.position.y));
      assert.equal(n.data.status, 'idle');
      for (const key of ['content', 'poster']) {
        const path = n.data[key];
        if (!path || n.type === 'text') continue;
        assert.match(path, /^assets\/[a-zA-Z0-9_-]+\.(jpg|png|mp3|mp4|glb)$/);
        assert.ok((await zip.file(path).async('uint8array')).length > 0);
      }
    }
    for (const edge of edges) {
      assert.ok(byId.has(edge.source) && byId.has(edge.target));
      assert.notEqual(edge.source, edge.target);
    }
    if (['manual', 'agent'].includes(kit.mode)) assert.equal(byId.get('exercise').data.content, kit.prompt);
    else {
      assert.equal(byId.get('exercise').data.content, '');
      assert.equal(byId.get('exercise').data.prompt, kit.prompt);
      assert.equal(edges.length, kit.sources.length);
    }
  }
});

test('首尾帧、视频编辑和旁白指令随本地副本输出，课程原稿不受影响', async () => {
  const frames = kitFor(lesson('basics-video-frames'));
  const first = (await unpack(frames)).canvas.workflow;
  assert.deepEqual(
    first.edges.map(e => e.source),
    ['input-0', 'input-1'],
  );
  assert.match(first.nodes[0].data.content, /frame-start/);
  assert.match(first.nodes[1].data.content, /frame-end/);
  assert.equal(first.nodes.find(n => n.id === 'exercise').data.params.duration, 5);
  const ad = kitFor(lesson('basics-video-edit-audio'));
  const draft = { ...ad, prompt: '改成清晨', narration: '晨光亮了。' };
  const { canvas, readme } = await unpack(draft);
  const edited = canvas.workflow.nodes.find(n => n.id === 'exercise');
  assert.equal(edited.data.params.videoTaskType, 'edit');
  assert.equal(edited.data.prompt, draft.prompt);
  assert.equal(canvas.workflow.nodes.find(n => n.id === 'voice').data.prompt, draft.narration);
  assert.ok(readme.includes(draft.narration));
  assert.notEqual(ad.prompt, draft.prompt);
  assert.notEqual(ad.narration, draft.narration);
});

test('选择拉花实拍素材时，成片、原片和海报与课程切换同步', () => {
  const kit = kitFor(lesson('whatsnew-seedance-video-edit'), '/learn/media/latte-after.mp4');
  assert.equal(kit.sources[0].url, '/learn/media/latte-before.mp4');
  assert.equal(kit.examples[0].url, '/learn/media/latte-after.mp4');
  assert.equal(kit.sources[0].poster, '/learn/media/latte-before.jpg');
  assert.equal(kit.examples[0].poster, '/learn/media/latte-after.jpg');
});

test('花展海报包含八层编辑稿，台灯保留 GLB 模型', async () => {
  const poster = await unpack(kitFor(lesson('whatsnew-image-editor')));
  const doc = poster.canvas.workflow.nodes[0].data.posterDoc;
  assert.equal(doc.layers.length, 8);
  for (const path of [
    doc.base.src,
    ...doc.sources.map(s => s.url),
    ...doc.layers.filter(l => l.kind === 'image').map(l => l.src),
  ]) {
    assert.ok(poster.zip.file(path));
  }
  const lamp = await unpack(kitFor(lesson('whatsnew-3d-parts-recolor')));
  const model = lamp.canvas.workflow.nodes[0];
  assert.equal(model.type, 'model3d');
  const header = await lamp.zip.file(model.data.content).async('nodebuffer');
  assert.equal(header.toString('ascii', 0, 4), 'glTF');
});

test('没有课程配置时不显示空壳，素材缺失时中止打包', async () => {
  assert.equal(kitFor({ id: 'unknown', steps: [] }), undefined);
  const kit = kitFor(lesson('design-poster-layout'));
  await assert.rejects(
    kitArchive(kit, async () => new Uint8Array()),
    /素材为空/,
  );
});

test('无法读取分层稿时不把缺图层的练习包交给学员', async () => {
  const kit = kitFor(lesson('design-poster-layout'));
  for (const broken of ['<html>', 'null', '{"version":1,"base":{"src":"a"},"layers":[]}']) {
    await assert.rejects(
      kitArchive(kit, async url => url.endsWith('.json') ? new TextEncoder().encode(broken) : read(url)),
      /分层稿损坏/,
    );
  }
});
