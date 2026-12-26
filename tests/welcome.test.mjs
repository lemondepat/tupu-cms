import { test } from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import { courseResources, notesFor } from '../src/admin/extensions/editorial.ts';
import { renderPreview, inspectPracticeLinks } from '../src/preview.ts';
import chapters from '../public/learn/kits/welcome-studio.json' with { type: 'json' };
import {
  welcomePath,
  welcomeTitle,
  welcomeFilmUrl,
  welcomeDrill,
  practiceAt,
  restoreWork,
  chapterOf,
  fitsQuery,
  fromUrl,
  noon,
  photo,
} from '../reader/welcome.ts';
import { welcomeLinks, welcomeGuides, welcomeAnswers } from '../reader/welcome-topics.ts';
const draft = {
  section: 'academy',
  title: welcomeTitle,
  slug: 'first-canvas',
  body: '练习拍摄计划',
  practicePath: null,
  video: null,
  videoUrl: '',
  prompt: '',
};
const preview = [{ path: welcomePath, chapters }];
test('第一张画布 · 分章副本、断点恢复和标题搜索只接受当前课堂字段', () => {
  for (let n = 1; n <= 6; n++) {
    const w = practiceAt(n);
    assert.equal(chapterOf(w), n);
    assert.deepEqual(restoreWork({ ...w, extra: 'x' }), w);
    assert.equal(fromUrl('?watch=1&step=' + n).step, n);
  }
  for (const bad of [
    { stage: 'other', title: 'X' },
    { stage: 'done', title: [] },
    { stage: 'list', title: '' },
    { stage: 'list', title: 'x'.repeat(49) },
    [],
    null,
  ])
    assert.deepEqual(restoreWork(bad), practiceAt());
  assert.equal(fromUrl('?watch=1&step=7&pair=1&cue=NaN').step, 1);
  assert.equal(fromUrl('?watch=1&step=3&folder=1&cue=400').scene, 'main');
  assert.equal(fromUrl('?step=3&cue=-1').cue, undefined);
  assert.equal(fitsQuery('木窗 DUSK', '   dUSk '), true);
  assert.equal(fitsQuery('门店项目', '晚霞'), false);
  assert.equal(fitsQuery('晚霞团购封面', '门店'), false);
});
test('第一张画布 · 两张随课原图和所有帮助答疑的目标都可用', async () => {
  for (const url of [noon, photo]) {
    const meta = await sharp('public' + url).metadata();
    assert.deepEqual([meta.format, meta.width, meta.height], ['jpeg', 1200, 896]);
  }
  const all = [...welcomeGuides, ...welcomeAnswers];
  assert.equal(welcomeLinks.size, all.length);
  for (const t of all) {
    assert.ok(welcomeLinks.has(t.relatedId));
    assert.ok(chapters[t.chapter - 1]);
  }
  const allowed = [
    welcomePath,
    welcomeFilmUrl,
    ...chapters.flatMap((ch) => [welcomeFilmUrl + '&step=' + ch.step, welcomeDrill + '&step=' + ch.step]),
    welcomeDrill + '&pair=1',
    welcomeDrill + '&folder=1',
  ];
  assert.equal(inspectPracticeLinks(allowed.map((h) => '[练](' + h + ')').join('\n')).active, allowed.length);
  for (const bad of [
    welcomeDrill + '&step=0',
    welcomeDrill + '&step=7',
    welcomeFilmUrl + '&step=6&next=x',
    welcomeDrill + '&folder=2',
  ])
    assert.equal(inspectPracticeLinks('[练](' + bad + ')').active, 0);
});
test('第一张画布 · 后台关联本机视频，章节省略主站跟练编号，草稿预览和编辑校验一致', () => {
  const { film, welcome } = courseResources(draft);
  assert.equal(welcome, welcomePath);
  assert.equal(film.url, welcomeFilmUrl);
  assert.deepEqual(
    film.chapters,
    chapters.map(({ title, seconds }) => ({ title, seconds })),
  );
  const notes = (v) =>
    notesFor({ ...draft, chapters: film.chapters, ...v })
      .map((n) => n.text)
      .join(' ');
  assert.match(notes({}), /已关联本机第一张画布演练.*本机录屏 · 6 章/);
  assert.doesNotMatch(notes({}), /可补充复现案例的提示词|建议关联主站课程/);
  assert.match(notes({ chapters }), /请留空跟练步骤/);
  assert.match(
    notes({ chapters: film.chapters.map((c, i) => ({ ...c, seconds: c.seconds + (i === 3 ? 1 : 0) })) }),
    /第 4 章与录屏不同/,
  );
  const page = renderPreview(draft, preview);
  assert.ok(page.includes('href="' + welcomePath + '"'));
  assert.match(page, /src="\/learn\/kits\/welcome-studio\.mp4"/);
  assert.match(page, /welcome-studio\.zh-CN\.vtt/);
  assert.match(page, /搜木窗，重新打开/);
  assert.doesNotMatch(page, /review-host/);
});
test('第一张画布 · 隐藏的字段、自定义视频和其他栏目不能误套本地视频', () => {
  for (const field of ['video', 'videoUrl', 'practicePath', 'section', 'slug']) {
    const x = { ...draft };
    delete x[field];
    assert.equal(courseResources(x).film, undefined);
  }
  for (const change of [
    { section: 'help' },
    { practicePath: '/app/practice/example/lesson' },
    { video: { url: '/uploads/other.mp4' } },
    { videoUrl: 'https://example.org/video.mp4' },
  ]) {
    const x = { ...draft, ...change };
    assert.equal(courseResources(x).film, undefined);
    assert.doesNotMatch(renderPreview(x, preview), /welcome-studio/);
  }
});
