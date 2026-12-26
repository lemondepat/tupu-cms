// 匿名读取本地服务，不创建、发布或删除任何测试内容。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';

const base = 'http://127.0.0.1:1337';
const articles = '/reader-api/articles';
const publicFields = [
  'title', 'section', 'slug', 'summary', 'bodyHtml', 'bodyText', 'cover', 'video',
  'scenario', 'difficulty', 'prompt', 'chapters',
  'practiceTitle', 'practicePath', 'canvasPath', 'category', 'tags', 'relatedSlugs', 'publishedAt',
].sort();

async function read(path, status = 200, method = 'GET') {
  const response = await fetch(base + path, { method, redirect: 'error' });
  assert.equal(response.status, status, path);
  return response;
}

async function json(path) {
  const response = await read(path);
  assert.match(response.headers.get('content-type') || '', /^application\/json\b/, path);
  return response.json();
}

test('列表与详情只允许公开字段，指定草稿版本或展开关联不会改变结果', async () => {
  const result = await json(articles);
  assert.deepEqual(Object.keys(result), ['data']);
  assert.ok(Array.isArray(result.data));
  const params = '?status=draft&populate=*';
  assert.deepEqual(await json(articles + params), result);

  const slugs = new Set(result.data.map(article => article.slug));
  let previous = Infinity;
  for (const article of result.data) {
    const expected = [...publicFields];
    if ('readerData' in article) {
      assert.ok(article.readerData && typeof article.readerData === 'object' && !Array.isArray(article.readerData));
      expected.push('readerData');
    }
    if ('demoVideo' in article) {
      assert.match(article.demoVideo, /^\/uploads\/[^/]+$/);
      expected.push('demoVideo');
    }
    assert.deepEqual(Object.keys(article).sort(), expected.sort());
    for (const key of publicFields) {
      if (key === 'chapters') {
        assert.ok(Array.isArray(article.chapters));
        let last = 0;
        for (const chapter of article.chapters) {
          assert.ok(Object.keys(chapter).every(key => ['seconds', 'title', 'step'].includes(key)));
          assert.ok(Number.isFinite(chapter.seconds) && chapter.seconds >= last);
          assert.equal(typeof chapter.title, 'string');
          if (chapter.step !== undefined) assert.ok(Number.isSafeInteger(chapter.step) && chapter.step >= 1);
          last = chapter.seconds;
        }
      } else if (key === 'tags' || key === 'relatedSlugs') {
        assert.ok(Array.isArray(article[key]) && article[key].every(v => typeof v === 'string'), key);
      } else {
        assert.equal(typeof article[key], 'string', key);
      }
    }
    assert.ok(['','初级','进阶','专业'].includes(article.difficulty));
    const time = Date.parse(article.publishedAt);
    assert.ok(Number.isFinite(time) && time <= previous, '仅已发布，按发布时间降序');
    previous = time;
    assert.ok(article.relatedSlugs.every(slug => slugs.has(slug)), '关联必须也能在公开列表中找到');
    const headings = [...article.bodyHtml.matchAll(/<h2\b[^>]*>/g)];
    headings.forEach(([tag], i) => assert.equal(tag, '<h2 id="step-' + (i + 1) + '">'));
    const detail = articles + '/' + encodeURIComponent(article.slug);
    assert.deepEqual(await json(detail), { data: article });
    assert.deepEqual(await json(detail + params), { data: article });
  }
  const missing = articles + '/not-published-' + randomUUID();
  await read(missing, 404);
  await read(missing + params, 404);
});

test('每步都有本地配音，所有封面、插图和教学视频均指向可读取的媒体文件', async () => {
  const lessons = await json('/learn/catalog.json');
  assert.ok(Array.isArray(lessons) && lessons.length > 0);
  const assets = new Map();
  const image = path => {
    assert.match(path, /^\/learn\/media\/[a-zA-Z0-9_-]+\.(?:jpe?g|png|webp)$/);
    assets.set(path, /^image\/(?:jpeg|png|webp)\b/);
  };
  for (const lesson of lessons) {
    assert.match(lesson.path, /^\/app\/practice\/[a-z0-9-]+\/[a-z0-9-]+$/);
    assert.equal(lesson.path, '/app/practice/' + lesson.seriesId + '/' + lesson.id);
    assert.ok(lesson.steps.length > 0);
    image(lesson.cover);
    if (lesson.video) {
      assert.match(lesson.video, /^\/learn\/media\/[a-zA-Z0-9_-]+\.mp4$/);
      assets.set(lesson.video, /^video\/mp4\b/);
      image(lesson.poster);
    }
    for (const step of lesson.steps) {
      assert.match(step.audio, /^\/learn\/audio\/[a-z0-9-]+\/[a-z0-9-]+\.mp3$/, step.title);
      assert.ok(step.audio.startsWith('/learn/audio/' + lesson.id + '/'), step.title);
      assets.set(step.audio, /^audio\/(?:mpeg|mp3)\b/);
      if (step.image) image(step.image);
    }
  }
  assert.ok(lessons.some(lesson => lesson.video), '应有可播放的教学视频');
  // 限制并发，避免重复下载整套课程。媒体不能返回单页应用的 HTML 兜底。
  const files = [...assets];
  for (let i = 0; i < files.length; i += 8) {
    await Promise.all(files.slice(i, i + 8).map(async ([path, mime]) => {
      const response = await read(path, 200, 'HEAD');
      assert.match(response.headers.get('content-type') || '', mime, path);
      assert.ok(Number(response.headers.get('content-length')) > 0, path);
    }));
  }
});

test('教学视频和步骤配音支持按字节拖动播放，其他课程文件仍由静态服务处理', async () => {
  const lessons = await json('/learn/catalog.json');
  const request = (path, range, method = 'GET') => fetch(base + path, {
    method, headers: { Range: 'bytes=' + range }, redirect: 'error',
  });
  for (const path of [
    lessons.find(item => item.video).video, lessons[0].steps[0].audio,
    '/learn/media/latte-before.mp4', '/learn/media/latte-after.mp4',
    '/learn/recordings/whatsnew-seedance-video-edit.mp4',
    '/learn/recordings/whatsnew-toolbar-custom.mp4', '/learn/kits/toolbar-studio.mp4',
    '/learn/recordings/basics-image-i2i.mp4', '/learn/kits/cat-studio.mp4',
    '/learn/recordings/design-color-hd.mp4', '/learn/kits/facade-studio.mp4',
    '/learn/recordings/design-inpaint-refine.mp4', '/learn/kits/tulip-board.mp4',
    '/learn/recordings/design-poster-layout.mp4', '/learn/kits/citrus-type.mp4',
    '/learn/recordings/design-image-layers.mp4', '/learn/kits/studio-depth.mp4',
    '/learn/recordings/basics-video-frames.mp4', '/learn/kits/coffee-handoff.mp4',
    '/learn/recordings/design-sketch-board.mp4',
    '/learn/recordings/whatsnew-layer-split.mp4', '/learn/recordings/whatsnew-transparent-png.mp4',
    '/learn/recordings/basics-prompt-models.mp4', '/learn/kits/selection-history.mp4',
    '/learn/kits/recovery-studio.mp4', '/learn/kits/library-studio.mp4', '/learn/kits/welcome-studio.mp4',
    '/learn/kits/review-host.mp4', '/learn/kits/review-guest.mp4',
    '/learn/kits/coffee-ad.mp4', '/learn/kits/latte-piano.mp3',
  ]) {
    const file = await readFile(new URL('../public' + path, import.meta.url));
    const size = file.length;
    const full = await read(path, 200, 'HEAD');
    assert.equal(full.headers.get('accept-ranges'), 'bytes');
    assert.equal(full.headers.get('content-length'), String(size));
    for (const [range, start, end] of [
      ['0-1', 0, 1], ['17-32', 17, 32], ['-16', size - 16, size - 1],
      [size - 5 + '-', size - 5, size - 1], [size - 3 + '-' + size, size - 3, size - 1],
    ]) {
      const res = await request(path, range);
      assert.equal(res.status, 206, path + ' ' + range);
      assert.equal(res.headers.get('content-type'), full.headers.get('content-type'));
      assert.equal(res.headers.get('content-length'), String(end - start + 1));
      assert.equal(res.headers.get('content-range'), `bytes ${start}-${end}/${size}`);
      assert.deepEqual(Buffer.from(await res.arrayBuffer()), file.subarray(start, end + 1));
    }
    const head = await request(path, '1-4', 'HEAD');
    assert.equal(head.status, 206);
    assert.equal(head.headers.get('content-range'), 'bytes 1-4/' + size);
    assert.equal(head.headers.get('content-length'), '4');
    assert.equal((await head.arrayBuffer()).byteLength, 0);
    const beyond = await request(path, size + '-');
    assert.equal(beyond.status, 416);
    assert.equal(beyond.headers.get('content-range'), 'bytes */' + size);
    await beyond.arrayBuffer();
  }
  const image = await request(lessons[0].cover, '0-1', 'HEAD');
  assert.equal(image.status, 200);
  assert.equal(image.headers.get('content-range'), null);
});

test('八个前台栏目提供读者页面，后台仍提供 Strapi 登录入口，原 REST 接口保持拒绝匿名访问', async () => {
  for (const path of ['/academy', '/paths', '/blog', '/changelog', '/faq', '/help', '/cases', '/prompts']) {
    const response = await read(path);
    assert.match(response.headers.get('content-type') || '', /^text\/html\b/, path);
    const html = await response.text();
    assert.match(html, /id="root"/, path);
    assert.match(html, /src="\/reader\/app[^"]*\.js"/, path);
    assert.match(html, /href="\/reader\/app[^"]*\.css"/, path);
  }
  assert.match(await (await read('/admin')).text(), /id="strapi"/);
  await read('/api/articles', 403);
  await read('/api/articles?status=draft', 403);
});
