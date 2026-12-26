import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import JSZip from 'jszip';
import { BufferSource, EncodedPacketSink, Input, MP4 } from 'mediabunny';
import sharp from 'sharp';
import {
  artwork,
  auditProof,
  deliveryFiles,
  deliveryZip,
  newProof,
  orders,
  primary,
  proofStep,
  restoreProof,
  toggleIndex,
} from '../reader/proof.ts';
import { searchCues } from '../scripts/search-captions.mjs';

const local = src => readFile('public' + src);
const jobs = [
  { name: '商品页上新', winner: 0, formats: [0, 1], ids: 'ACD' },
  { name: '侧光广告', winner: 1, formats: [1, 2], ids: 'BDE' },
];
const draft = order => ({
  ...newProof(),
  order,
  winner: jobs[order].winner,
  formats: [...jobs[order].formats],
  note: '内部批注：先别给客户看备选版',
});

test('两张棚拍的实测尺寸、贴图透明度、矢量画布及动效帧长与交付说明一致', async () => {
  const files = [...primary, ...artwork];
  assert.deepEqual(
    primary.map(f => f.src),
    ['/learn/media/lesson02-style-v1.jpg', '/learn/kits/lesson02-seedream-55.png'],
  );
  for (const [i, f] of files.entries()) {
    const image = sharp(await local(f.src));
    const meta = await image.metadata();
    assert.equal(meta.format, ['jpeg', 'png', 'png', 'svg', 'gif'][i]);
    assert.equal(f.format, meta.format === 'jpeg' ? 'JPG' : meta.format.toUpperCase());
    assert.equal(f.file.split('.').at(-1), f.format.toLowerCase());
    assert.deepEqual([meta.width, meta.height], i < 2 ? [1280, 960] : [512, 512]);
    assert.equal(f.size, meta.width + ' × ' + meta.height);
    if (f.id === 'C') {
      assert.ok(meta.hasAlpha);
      const alpha = (await image.stats()).channels.at(-1);
      assert.deepEqual([alpha.min, alpha.max], [0, 255]);
    }
    if (f.id === 'E') {
      assert.equal(meta.pages, 9);
      assert.deepEqual(meta.delay, Array(9).fill(200));
      assert.equal(meta.loop, 0);
    }
  }
});

for (const [order, job] of jobs.entries()) {
  test(job.name + '只交付指定三份原件与清单，保留原始字节，不含内部批注', async () => {
    const p = draft(order);
    assert.equal(orders[order].name, job.name);
    const files = deliveryFiles(p);
    assert.equal(files.map(f => f.id).join(''), job.ids);
    const blob = await deliveryZip(p, local);
    const zip = await JSZip.loadAsync(await blob.arrayBuffer(), { checkCRC32: true });
    assert.deepEqual(Object.keys(zip.files).sort(), [...files.map(f => f.file), '交付清单.txt'].sort());
    assert.ok(!zip.comment && Object.values(zip.files).every(entry => !entry.comment));
    const text = await zip.file('交付清单.txt').async('string');
    assert.ok(text.includes(job.name) && text.includes(orders[order].brief));
    assert.ok(!text.includes(p.note));
    assert.equal(text.includes('1.8 秒'), job.ids.includes('E'));
    const rows = text.split(/\r?\n/).filter(row => row.includes(' 字节'));
    assert.equal(rows.length, files.length);
    for (const [i, f] of files.entries()) {
      const bytes = await local(f.src);
      assert.deepEqual(await zip.file(f.file).async('nodebuffer'), bytes);
      assert.deepEqual(rows[i].split(/\s{2,}/), [f.file, f.size, f.format, bytes.length + ' 字节']);
    }
    for (const other of [...primary, ...artwork].filter(f => !job.ids.includes(f.id))) {
      assert.ok(!text.includes(other.file));
    }
  });
}

test('检查两种任务的所有选稿组合，漏选、错选或多选均在读取素材前拦截', async () => {
  for (const [order, job] of jobs.entries()) {
    for (const winner of [-1, 0, 1]) {
      for (let mask = 0; mask < 8; mask++) {
        const formats = [0, 1, 2].filter(i => mask & (1 << i));
        const p = { ...draft(order), winner, formats };
        const correct = winner === job.winner && formats.join() === job.formats.join();
        const issues = auditProof(p);
        assert.equal(issues.length === 0, correct, JSON.stringify(p));
        if (!correct) {
          await assert.rejects(
            deliveryZip(p, () => assert.fail('提前加载素材')),
            {
              message: issues.join(''),
            },
          );
        }
      }
    }
  }
  const issues = auditProof({ ...draft(0), winner: 1, formats: [1, 2] }).join('');
  assert.match(issues, /正面/);
  assert.match(issues, /透明贴图/);
  assert.match(issues, /GIF/);
});

test('任一原件缺失、返回错误页面或格式不符时，拒绝输出残缺的交付包', async () => {
  for (const order of [0, 1]) {
    const p = draft(order);
    const files = deliveryFiles(p);
    for (const f of files) {
      const other = files.find(item => item.format !== f.format);
      const replaced = await local(f.src);
      replaced[replaced.length - 6] ^= 1;
      for (const bad of [
        new Uint8Array(),
        Buffer.from('<html>404</html>'),
        await local(other.src),
        replaced.subarray(0, -1),
        replaced,
      ]) {
        await assert.rejects(
          deliveryZip(p, async src => (src === f.src ? bad : local(src))),
          {
            message: '请重新读取 ' + f.file,
          },
        );
      }
    }
  }
  await assert.rejects(
    deliveryZip(draft(1), async () => {
      throw Error('读取中断');
    }),
    /读取中断/,
  );
});

test('恢复本机草稿时丢弃无效字段，保留有效选择和完整字符，继续到对应课时', () => {
  const invalid = { tab: -1, order: '1', winner: 2, format: 0.5, formats: [null, -1, '1', 3], note: {} };
  for (const value of [null, undefined, 0, '坏数据', [], invalid, { formats: '12' }]) {
    assert.deepEqual(restoreProof(value), newProof());
  }
  const note = '瓶'.repeat(71) + '🧴';
  const p = { ...draft(1), tab: 1, format: 2, note };
  const restored = restoreProof({ ...p, formats: [2, 1, 2, -1], note: note + '多余文字' });
  assert.deepEqual(restored, p);
  const added = toggleIndex(restored.formats, 0);
  assert.deepEqual(added, [0, 1, 2]);
  assert.deepEqual(toggleIndex(added, 2), [0, 1]);
  assert.deepEqual(restored.formats, [1, 2]);
  assert.equal(proofStep(newProof()), 4);
  assert.deepEqual(
    [0, 1, 2].map(format => proofStep({ ...restored, format })),
    [6, 7, 8],
  );
  assert.equal(proofStep(restoreProof({ ...restored, tab: 2 })), 9);
});

test('历史选稿实录含完整画面与声音，八章各有两句对应字幕，末句落在片尾', async t => {
  const stem = '/learn/kits/selection-history';
  const chapters = JSON.parse(await local(stem + '.json'));
  const vtt = (await local(stem + '.zh-CN.vtt')).toString();
  const cues = searchCues(vtt, stem);
  const ends = [...vtt.matchAll(/--> (\d\d):(\d\d):(\d\d\.\d{3})/g)].map(
    m => m[1] * 3600 + m[2] * 60 + Number(m[3]),
  );
  const film = new Input({ formats: [MP4], source: new BufferSource(await local(stem + '.mp4')) });
  t.after(() => film.dispose());
  const video = await film.getPrimaryVideoTrack();
  const audio = await film.getPrimaryAudioTrack();
  assert.equal(await video.getCodec(), 'avc');
  assert.equal(await audio.getCodec(), 'aac');
  const poster = await sharp(await local(stem + '.jpg')).metadata();
  assert.deepEqual([poster.format, poster.width, poster.height], ['jpeg', 1920, 1080]);
  assert.deepEqual(
    [await video.getDisplayWidth(), await video.getDisplayHeight()],
    [poster.width, poster.height],
  );
  const duration = await film.computeDuration();
  for (const track of [video, audio]) {
    let end = 0;
    for await (const packet of new EncodedPacketSink(track).packets()) {
      assert.ok(packet.data.length > 0);
      end = Math.max(end, packet.timestamp + packet.duration);
    }
    assert.ok(Math.abs(end - duration) < 0.1);
  }
  const topics = ['历史张数', '平级对比', '放大', '差异叠加', '单看', '设为主图', '上游对比', '同步浏览'];
  assert.equal(chapters.length, topics.length);
  assert.equal(chapters[0].seconds, 0);
  assert.equal(cues.length, 16);
  assert.equal(ends.length, cues.length);
  for (const [i, chapter] of chapters.entries()) {
    const stop = chapters[i + 1]?.seconds ?? duration;
    assert.equal(chapter.step, i + 1);
    assert.ok(chapter.title.trim());
    const offset = cues[2 * i][0] / 1000 - chapter.seconds;
    assert.ok(offset >= 0 && offset < 0.5, chapter.title);
    assert.ok(ends[2 * i + 1] <= stop && stop - ends[2 * i + 1] < 1, chapter.title);
    assert.ok((cues[2 * i][1] + cues[2 * i + 1][1]).includes(topics[i]), chapter.title);
  }
});

import { renderPreview } from '../src/preview.ts';
import { kitFor } from '../reader/canvas-kit.ts';
test('课程预览给出两个本机练习入口，双模型练习包使用对应的两张棚拍原件', async () => {
  const courses = JSON.parse(await readFile('public/learn/catalog.json', 'utf8'));
  const films = JSON.parse(await readFile('public/learn/recordings-index.json', 'utf8'));
  const lesson = courses.find(x => x.id === 'basics-prompt-models');
  const film = films.find(x => x.path === lesson.path);
  assert.equal(film.chapters.length, 10);
  const kit = kitFor(lesson);
  assert.deepEqual(
    kit.examples.map(a => a.url),
    primary.map(a => a.src),
  );
  assert.equal(kit.prompt, lesson.steps[1].prompt);
  const page = renderPreview(
    { section: 'academy', title: '朝雾柑橘', practicePath: lesson.path, body: '试做' },
    films,
  );
  for (const s of [
    film.url,
    film.captions,
    '试做香水选稿',
    '看历史选稿演示',
    '/academy/course-basics-prompt-models?drill=1&amp;gallery=1',
  ])
    assert.ok(page.includes(s), s);
});
