import { test } from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import { courseResources, notesFor } from '../src/admin/extensions/editorial.ts';
import { renderPreview, inspectPracticeLinks } from '../src/preview.ts';
import chapters from '../public/learn/kits/library-studio.json' with { type: 'json' };
import {
  assetPath,
  assetTitle,
  assetWatch,
  assetDrill,
  startAsset,
  restoreAsset,
  stepOf,
  photos,
  readAssetUrl,
  assetTopicLinks,
} from '../reader/asset-course.ts';
import { assetTopics, assetGuides, assetAnswers, nodeQuestion } from '../reader/asset-topics.ts';
const draft = {
  section: 'academy',
  title: assetTitle,
  slug: 'asset-library',
  body: '练习拍摄计划',
  practicePath: null,
  video: null,
  videoUrl: '',
  prompt: '',
};
const preview = [{ path: assetPath, chapters }];
test('数字资产 · 分章副本、断点恢复和课堂参数只接受有效字段', () => {
  for (let n = 1; n <= 6; n++) {
    const w = startAsset(n);
    assert.equal(stepOf(w), n);
    assert.deepEqual(restoreAsset({ ...w, extra: 'x' }), w);
    assert.equal(readAssetUrl('?watch=1&step=' + n).step, n);
    assert.equal(readAssetUrl('?drill=1&step=' + n).sample, true);
  }
  const saved = startAsset(4, 'day');
  for (const bad of [
    { ...saved, stage: 'toString' },
    { ...saved, version: 'morning' },
    { ...saved, folder: [] },
    { ...saved, folder: '  ' },
    { ...saved, folder: ' 收藏 ' },
    { ...saved, folder: 'x'.repeat(25) },
    [],
    null,
  ])
    assert.deepEqual(restoreAsset(bad), startAsset());
  assert.equal(readAssetUrl('?watch=1&step=7&cue=NaN').step, 1);
  assert.equal(readAssetUrl('?watch=1&step=3&past=1&cue=400').past, false);
  assert.equal(readAssetUrl('?drill=1&poster=1').poster, true);
  assert.equal(readAssetUrl('?step=3&cue=-1').cue, undefined);
  assert.equal(readAssetUrl('?step=3&cue=300').cue, 300);
});
test('数字资产 · 两张随课原图和所有帮助答疑的目标都可用', async () => {
  for (const url of [photos.day.src, photos.evening.src]) {
    const meta = await sharp('public' + url).metadata();
    assert.deepEqual([meta.format, meta.width, meta.height], ['jpeg', 1200, 896]);
  }
  const all = [nodeQuestion, ...assetGuides, ...assetAnswers];
  assert.equal(assetTopics.size, all.length);
  for (const t of all) {
    assert.ok(assetTopics.has(t.relatedId));
    assert.ok(chapters[t.chapter - 1]);
    const links = assetTopicLinks(t.chapter, t.task, false);
    assert.equal(links.length, 2);
    const html = links.map(({ href }) => '<a href="' + href.replaceAll('&', '&amp;') + '">练</a>').join('');
    assert.deepEqual(assetTopicLinks(t.chapter, t.task, false, html + html), links);
    assert.deepEqual(assetTopicLinks(t.chapter, t.task, true, html), links.slice(0, 1));
    assert.deepEqual(assetTopicLinks(t.chapter, t.task, false, ''), []);
    assert.deepEqual(
      assetTopicLinks(
        t.chapter,
        t.task,
        false,
        '<a href="/academy/asset-library?watch=1&amp;step=8">不可用</a>',
      ),
      [],
    );
  }
  const allowed = [
    assetPath,
    assetWatch,
    ...chapters.flatMap((ch) => [assetWatch + '&step=' + ch.step, assetDrill + '&step=' + ch.step]),
    assetDrill + '&poster=1',
    assetDrill + '&past=1',
    assetDrill + '&find=1',
  ];
  assert.equal(inspectPracticeLinks(allowed.map((h) => '[练](' + h + ')').join('\n')).active, allowed.length);
  for (const bad of [
    assetDrill + '&step=0',
    assetDrill + '&step=7',
    assetWatch + '&step=6&next=x',
    assetDrill + '&past=2',
    assetDrill + '&find=2',
    assetDrill + '&find=1&step=3',
  ])
    assert.equal(inspectPracticeLinks('[练](' + bad + ')').active, 0);
});
test('数字资产 · 后台关联本机视频，章节省略主站跟练编号，草稿预览和编辑校验一致', () => {
  const { film, assets } = courseResources(draft);
  assert.equal(assets, assetPath);
  assert.equal(film.url, assetWatch);
  assert.deepEqual(
    film.chapters,
    chapters.map(({ title, seconds }) => ({ title, seconds })),
  );
  const notes = (v) =>
    notesFor({ ...draft, chapters: film.chapters, ...v })
      .map((n) => n.text)
      .join(' ');
  assert.match(notes({}), /已关联本机数字资产演练.*本机录屏 · 6 章/);
  assert.doesNotMatch(notes({}), /可补充复现案例的提示词|建议关联主站课程/);
  assert.match(notes({ chapters }), /请留空跟练步骤/);
  assert.match(
    notes({ chapters: film.chapters.map((c, i) => ({ ...c, seconds: c.seconds + (i === 3 ? 1 : 0) })) }),
    /第 4 章与录屏不同/,
  );
  const page = renderPreview(draft, preview);
  assert.ok(page.includes('href="' + assetPath + '"'));
  assert.match(page, /src="\/learn\/kits\/library-studio\.mp4"/);
  assert.match(page, /library-studio\.zh-CN\.vtt/);
  assert.match(page, /拖入图片，核对内容/);
  assert.doesNotMatch(page, /review-host/);
});
test('数字资产 · 隐藏的字段、自定义视频和其他栏目不能误套本地视频', () => {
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
    assert.doesNotMatch(renderPreview(x, preview), /library-studio/);
  }
});
