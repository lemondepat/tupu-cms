import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { renderPreview } from '../src/preview.ts';
import { captionText, clip, hz, mixVoice, phrases, wavBytes, wavePeaks } from '../reader/voice-audio.ts';
import { kitFor } from '../reader/canvas-kit.ts';
import clips from '../public/learn/recordings-index.json' with { type: 'json' };
const stem = (seconds, amplitude = 0) => ({
  left: new Float32Array(Math.round(seconds * hz)).fill(amplitude),
  right: new Float32Array(Math.round(seconds * hz)).fill(-amplitude),
});
const base = { gain: 100, piano: 0, start: 0 };
const lesson = JSON.parse(await readFile('public/learn/catalog.json')).find(
  l => l.id === 'basics-video-edit-audio',
);
const film = clips.find(f => f.path === lesson.path);

test('五秒配音保留长旁白的尾音，短句位移和字幕按一条时间线输出', async () => {
  const raw = stem(5.256, 0.3),
    silent = stem(6);
  const full = mixVoice(raw, silent, 5.042, base);
  assert.equal(full.duration, 5.256);
  assert.equal(full.room.toFixed(3), '-0.214');
  assert.equal(full.right.at(-1), raw.right.at(-1));
  const take = clip(raw, phrases.short.from);
  const shorter = mixVoice(take, silent, 5.042, { ...base, start: 0.5 });
  assert.equal(shorter.room.toFixed(3), '0.956');
  assert.equal(shorter.left[hz / 2 - 1], 0);
  assert.equal(shorter.left[hz / 2], raw.left[0]);
  assert.equal(shorter.left.at(-1), 0);
  assert.equal(shorter.duration, 5.042);
  const vtt = captionText('short', 0.5, true);
  assert.equal(vtt, await readFile('public/learn/kits/coffee-ad.vtt', 'utf8'));
  assert.doesNotMatch(vtt, /推门而入/);
  assert.match(captionText('long', 0.5), /00:00:00,620 --> 00:00:01,990\n雨夜推门而入/);
  assert.match(captionText('short', 0.5), /00:00:00,650 --> 00:00:02,390/);
});
test('立体声波形、峰值保护、配乐淡出与 48 kHz WAV 字节一致', () => {
  const voice = stem(1, 0.96),
    music = stem(2, 0.75);
  const sound = mixVoice(voice, music, 2, { ...base, gain: 150, piano: 100 });
  assert.ok(sound.scale < 1);
  assert.equal(sound.left[42].toFixed(2), '0.94');
  assert.equal(sound.right[42].toFixed(2), '-0.94');
  assert.ok(sound.left[hz + 1] > 0);
  assert.equal(sound.left.at(-1), 0);
  const peaks = wavePeaks(sound, 80);
  assert.ok(peaks[0] > peaks[54] && peaks[54] > peaks.at(-1));
  const wav = Buffer.from(wavBytes(sound));
  assert.equal(wav.subarray(0, 4).toString(), 'RIFF');
  assert.equal(wav.readUInt16LE(22), 2);
  assert.equal(wav.readUInt32LE(24), 48000);
  assert.equal(wav.readUInt32LE(40), hz * 2 * 4);
  assert.equal(wav.readInt16LE(44), -wav.readInt16LE(46));
});
test('练习包把独立音轨与改视频节点分开，真实样片、音轨、视频章节和字幕都在本地', async () => {
  const kit = kitFor(lesson);
  assert.equal(kit.sources.length, 1);
  assert.equal(kit.sources[0].type, 'video');
  assert.deepEqual(
    kit.examples.map(x => x.type),
    ['video', 'audio', 'audio', 'video'],
  );
  assert.equal(kit.narration, phrases.long.text);
  assert.equal(film.chapters.length, 16);
  assert.equal(film.chapters[14].step, 15);
  const transcript = await readFile('public' + film.captions, 'utf8');
  const times = [...transcript.matchAll(/(\d\d):(\d\d):(\d\d\.\d+) --> (\d\d):(\d\d):(\d\d\.\d+)/g)].map(
    m => [m[1] * 3600 + m[2] * 60 + Number(m[3]), m[4] * 3600 + m[5] * 60 + Number(m[6])],
  );
  assert.ok(times.length > 80);
  for (const [i, [from, to]] of times.entries()) assert.ok(from < to && (!i || times[i - 1][1] <= from));
  for (const [i, ch] of film.chapters.entries())
    assert.ok(
      times.some(([from]) => from >= ch.seconds && from < (film.chapters[i + 1]?.seconds ?? Infinity)),
    );
  const draft = {
    title: '声音',
    body: '[开始](/academy/course-basics-video-edit-audio?drill=1)',
    section: 'academy',
    practicePath: lesson.path,
  };
  const page = renderPreview(draft, clips);
  assert.ok(page.includes(film.captions) && page.includes(film.url));
  assert.ok(page.includes('试做短片配音'));
  assert.doesNotMatch(renderPreview(draft, [{ ...film, captions: '/uploads/other.vtt' }]), /<track/);
  assert.doesNotMatch(renderPreview({ ...draft, video: { url: '/uploads/other.mp4' } }, clips), /<track/);
});
