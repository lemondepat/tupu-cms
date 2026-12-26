import { test } from 'node:test';
import assert from 'node:assert/strict';
import { courseResources, notesFor } from '../src/admin/extensions/editorial.ts';
import { inspectPracticeLinks, md, renderPreview } from '../src/preview.ts';
import {
  recoveryEntry,
  readStage,
  recoveryStep,
  stageAt,
  recoveryPath,
  recoveryTitle,
  recoveryDrill,
  recoveryWatch,
  cases,
  recoveryLinks,
} from '../reader/recovery.ts';
import { recoveryTopics } from '../reader/recovery-topics.ts';
import chapters from '../public/learn/kits/recovery-studio.json' with { type: 'json' };
test('找回旧稿 · 只接受有效步骤、课堂状态和指定练习', () => {
  for (const [i, { step }] of chapters.entries()) {
    assert.equal(step, i + 1);
    assert.equal(recoveryStep(stageAt(step)), step);
    assert.equal(readStage(stageAt(step)), stageAt(step));
    assert.equal(recoveryEntry('?drill=1&step=' + step).sample, true);
  }
  for (const junk of [null, 5, [], {}, 'not-real', 'constructor', '__proto__'])
    assert.equal(readStage(junk), 'current');
  assert.equal(recoveryEntry('?watch=1&step=5&cue=28100&case=node').extra, undefined);
  assert.equal(recoveryEntry('?drill=1&case=constructor').mode, 'desk');
  assert.equal(recoveryEntry('?drill=1&case=canvas').mode, 'canvas');
  assert.equal(recoveryEntry('?watch=1&cue=-1&step=-8').cue, undefined);
  assert.equal(recoveryEntry('?drill=1&step=7').sample, false);
});
test('找回旧稿 · 编辑允许入口与读者操作一致，发布后删掉的链接不补回', () => {
  const allowed = [
    recoveryPath,
    recoveryWatch,
    ...chapters.flatMap((c) => [recoveryWatch + '&step=' + c.step, recoveryDrill + '&step=' + c.step]),
    ...Object.keys(cases).map((k) => recoveryDrill + '&case=' + k),
  ];
  const markdown = (urls) => urls.map((h) => '[查看](' + h + ')').join('\n');
  assert.equal(inspectPracticeLinks(markdown(allowed)).active, allowed.length);
  const invalid = [
    recoveryWatch + '&step=7',
    recoveryDrill + '&case=no',
    recoveryDrill + '&step=2&next=offsite',
    recoveryWatch + '&step=0',
  ];
  assert.equal(inspectPracticeLinks(markdown(invalid)).active, 0);
  assert.deepEqual(recoveryLinks(1, undefined, false, md.render(markdown(invalid))), []);
  assert.equal(recoveryTopics.size, 13);
  for (const { chapter, task } of recoveryTopics.values()) {
    const links = recoveryLinks(chapter, task, false);
    const paths = links.map((x) => x.href);
    for (const x of paths) assert.ok(allowed.includes(x));
    assert.equal(links.length, chapter ? 2 : 1);
    const html = md.render(markdown(paths));
    assert.deepEqual(recoveryLinks(chapter, task, false, html + html), links);
    assert.deepEqual(recoveryLinks(chapter, task, true, html), links.slice(0, 1));
    assert.deepEqual(recoveryLinks(chapter, task, false, ''), []);
  }
});
const draft = {
  section: 'academy',
  title: recoveryTitle,
  slug: 'canvas-recovery',
  body: '保留两版',
  practicePath: null,
  video: null,
  videoUrl: '',
  prompt: '',
};
const preview = [{ path: recoveryPath, chapters }];

test('找回旧稿 · 后台关联本机视频，章节省略主站跟练编号，草稿预览和编辑校验一致', () => {
  const { film, recovery } = courseResources(draft);
  assert.equal(recovery, recoveryPath);
  assert.equal(film.url, recoveryWatch);
  assert.deepEqual(
    film.chapters,
    chapters.map(({ title, seconds }) => ({ title, seconds })),
  );
  const notes = (v) =>
    notesFor({ ...draft, chapters: film.chapters, ...v })
      .map((n) => n.text)
      .join(' ');
  assert.match(notes({}), /已关联本机找回旧稿演练.*本机录屏 · 6 章/);
  assert.doesNotMatch(notes({}), /可补充复现案例的提示词|建议关联主站课程/);
  assert.match(notes({ chapters }), /请留空跟练步骤/);
  assert.match(
    notes({ chapters: film.chapters.map((c, i) => ({ ...c, seconds: c.seconds + (i === 3 ? 1 : 0) })) }),
    /第 4 章与录屏不同/,
  );
  const page = renderPreview(draft, preview);
  assert.ok(page.includes('href="' + recoveryPath + '"'));
  assert.match(page, /src="\/learn\/kits\/recovery-studio\.mp4"/);
  assert.match(page, /recovery-studio\.zh-CN\.vtt/);
  assert.match(page, /回到原稿再核对/);
  assert.doesNotMatch(page, /review-host/);
});
test('找回旧稿 · 隐藏的字段、自定义视频和其他栏目不能误套本地视频', () => {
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
    assert.doesNotMatch(renderPreview(x, preview), /recovery-studio/);
  }
});
test('后台检查区分覆盖、另存和节点放回。教学里的正确说明和问句不误报', async () => {
  const { recoveryReview } = await import('../src/admin/extensions/editorial.ts');
  const old = {
    title: '恢复此版本，不会覆盖当前画布',
    summary: '按「恢复此版本」即会另存为新画布',
    body: '支持回滚到任意历史时刻，且会另存为新画布，绝不覆盖你当前的最新进度。放回画布后自动恢复所有连线。',
  };
  const warnings = recoveryReview(old);
  assert.equal(warnings.length, 3);
  assert.match(warnings[0], /标题、摘要、正文的恢复按钮/);
  assert.match(warnings[1], /正文的留存范围/);
  assert.match(warnings[2], /正文的连线说明/);
  assert.ok(notesFor({ ...draft, ...old }).some((n) => n.state === 'check' && n.text === warnings[0]));
  assert.equal(
    recoveryReview({
      body: '删掉的图片、视频与 3D 节点都会进入左侧「历史素材 → 回收站」，30 天内随时一键放回画布。',
    }).length,
    1,
  );
  assert.deepEqual(
    recoveryReview({
      body: '恢复此版本会另存为新画布吗？「恢复此版本」会覆盖当前画布。要保留两版，点「恢复到新画布」。',
    }),
    [],
  );
  assert.deepEqual(
    recoveryReview({ body: '放回画布后不会自动恢复所有连线。「恢复此版本」并不会另存为新画布。' }),
    [],
  );
  for (const t of recoveryTopics.values())
    assert.deepEqual(recoveryReview({ ...t, body: [t.body, ...t.steps, t.tip].join('\n') }), []);
});
test('本地公开目录中的恢复说明和配音均与第十一章一致', async () => {
  const { readFile } = await import('node:fs/promises');
  const { facadeRecovery, facadeId } = await import('../reader/facade-model.ts');
  const source = JSON.parse(await readFile('public/learn/catalog.json', 'utf8')).find(
    (c) => c.id === facadeId,
  );
  const { clip, ...expected } = facadeRecovery;
  assert.deepEqual(source.steps[10], expected);
  assert.match(source.steps[10].body, /直接恢复会覆盖当前画布/);
  assert.ok((await readFile('public' + expected.audio)).equals(await readFile('public' + clip)));
});
