import { facadeId, facadeRecovery } from '../reader/facade-model.ts';
import { toolbarGuide, toolbarId } from '../reader/toolbar-model.ts';
// Explicit local import only. The CMS runs independently of the main repository.
import { build } from 'esbuild';
import { copyFileSync, lstatSync, mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const mainProject = resolve(process.argv[2] || '../tupu');
const { outputFiles } = await build({
  entryPoints: [resolve(mainProject, 'src/lib/tutorial/lessons.ts')],
  bundle: true, platform: 'node', format: 'esm', write: false,
});
const { TUTORIAL_SERIES } = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));

const mediaDir = new URL('../public/learn/media/', import.meta.url);
const media = new Map();
const audioDir = new URL('../public/learn/audio/', import.meta.url);
const narration = new Map();
function localMedia(url, kind) {
  // Only copy existing public teaching assets. No external downloads or nested paths.
  const name = /^\/tutorial\/([a-zA-Z0-9_-]+\.(?:jpe?g|png|webp|mp4))$/.exec(url)?.[1];
  if (!name || name.endsWith('.mp4') !== (kind === 'video')) throw Error('无效的课程素材地址 ' + url);
  const file = resolve(mainProject, 'public/tutorial', name);
  if (!lstatSync(file).isFile()) throw Error('课程素材必须为普通文件 ' + file);
  media.set(name, file);
  return '/learn/media/' + name;
}

function stepAudio(lessonId, stepId) {
  if (!/^[a-z0-9-]+$/.test(lessonId) || !/^[a-z0-9-]+$/.test(stepId)) throw Error('无效的配音路径');
  const name = lessonId + '/' + stepId + '.mp3';
  // Locally reviewed narration supersedes the old account-sync promise.
  if (lessonId === toolbarId) return '/learn/audio/' + name;
  const file = resolve(mainProject, 'public/tutorial/audio/tuanzi', name);
  const info = lstatSync(file, { throwIfNoEntry: false });
  if (!info) return undefined;
  if (!info.isFile() || !info.size) throw Error('无效的课程配音 ' + file);
  narration.set(name, file);
  return '/learn/audio/' + name;
}

function publicStep(lessonId, step) {
  // The upstream concept card promises that every restore opens a new canvas.
  // Use the local lesson's reviewed distinction between a copy and an overwrite.
  if (lessonId === facadeId && step.id === facadeRecovery.id) {
    const { clip, ...corrected } = facadeRecovery;
    narration.set(corrected.audio.slice('/learn/audio/'.length), new URL('../public' + clip, import.meta.url));
    return corrected;
  }
  const { title, body, examplePrompt, conceptCard, injectNodes = [] } = step;
  const prompt = examplePrompt?.text || conceptCard?.copyText;
  const items = conceptCard?.items.map(({ label, detail }) => ({ label, detail }));
  const result = step.drillResult?.result;
  const image = [result?.url, result?.poster, ...injectNodes.flatMap(node => [node.content, node.poster])]
    .find(url => /^\/tutorial\/[a-zA-Z0-9_-]+\.(?:jpg|png|webp)$/.test(url));
  return {
    id: step.id, title, body, audio: stepAudio(lessonId, step.id),
    ...(prompt && { prompt }),
    ...(items?.length && { items }),
    ...(image && { image: localMedia(image, 'image') }),
  };
}

const seen = new Set();
const catalog = [];
const courses = TUTORIAL_SERIES.map(series => ({
  group: series.title,
  lessons: series.chapters.flatMap(chapter => chapter.lessons.map(lesson => {
    const { seriesId, id, title, subtitle, durationLabel } = lesson;
    const path = '/app/practice/' + seriesId + '/' + id;
    if (!/^\/app\/practice\/[a-z0-9-]+\/[a-z0-9-]+$/.test(path) || seen.has(path) || seriesId !== series.id) throw Error(path);
    seen.add(path);
    const steps = lesson.steps.map(step => publicStep(id, step));
    if (!series.title || !title || !subtitle || !durationLabel || !steps.length || steps.some(s => !s.title || !s.body)) {
      throw Error('课程内容不完整 ' + path);
    }
    const video = lesson.steps.find(step => step.drillResult?.kind === 'video')?.drillResult.result;
    const entry = {
      group: series.title, seriesId, id, title, subtitle, durationLabel, path,
      cover: localMedia(lesson.coverUrl, 'image'), steps,
      ...(video && { video: localMedia(video.url, 'video'), poster: localMedia(video.poster, 'image') }),
    };
    catalog.push(id === toolbarId ? toolbarGuide(entry) : entry);
    return { title, path, stepCount: steps.length };
  })),
}));
if (seen.size === 0) throw Error('课程列表为空');

mkdirSync(mediaDir, { recursive: true });
for (const [name, file] of media) copyFileSync(file, new URL(name, mediaDir));
for (const [name, file] of narration) {
  const target = new URL(name, audioDir);
  mkdirSync(new URL('.', target), { recursive: true });
  copyFileSync(file, target);
}
writeFileSync(new URL('../src/admin/extensions/lessons.json', import.meta.url), JSON.stringify(courses, null, 2) + '\n');
writeFileSync(new URL('../public/learn/catalog.json', import.meta.url), JSON.stringify(catalog, null, 2) + '\n');
console.log('已同步 %d 个系列、%d 节课、%d 份图像与视频素材、%d 段配音。', courses.length, seen.size, media.size, narration.size);
