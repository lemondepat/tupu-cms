// All tracks are decoded to 48 kHz before editing. Clip boundaries are in
// natural pauses of the supplied narration, never guessed from text length.
export const hz = 48000;
export const phrases = {
  long: { label: '完整句', text: '雨夜推门而入，一杯手冲咖啡的温度，让城市慢了下来。', from: 0 },
  short: { label: '去掉开场', text: '一杯手冲咖啡的温度，让城市慢了下来。', from: 1.67 },
};
export type Take = keyof typeof phrases;
// These timings belong only to the sample, never to an imported recording.
export function linesFor(take: Take, start: number) {
  const offset = start - phrases[take].from;
  return [
    { from: 0.12, to: 1.49, text: '雨夜推门而入' },
    { from: 1.82, to: 3.56, text: '一杯手冲咖啡的温度' },
    { from: 3.68, to: 5.05, text: '让城市慢了下来' },
  ]
    .filter(line => line.from >= phrases[take].from)
    .map(line => ({ ...line, from: line.from + offset, to: line.to + offset }));
}
export function captionText(take: Take, start: number, vtt = false) {
  const stamp = (seconds: number) =>
    new Date(Math.round(seconds * 1000))
      .toISOString()
      .slice(11, 23)
      .replace('.', vtt ? '.' : ',');
  return (
    (vtt ? 'WEBVTT\n\n' : '') +
    linesFor(take, start)
      .map(({ from, to, text }, i) => i + 1 + '\n' + stamp(from) + ' --> ' + stamp(to) + '\n' + text + '\n')
      .join('\n')
  );
}
export type Sound = { left: Float32Array; right: Float32Array };
export type MixSettings = { start: number; gain: number; piano: number };
const samples = (seconds: number) => Math.round(seconds * hz);
export function clip(sound: Sound, from: number): Sound {
  const frame = samples(from);
  return { left: sound.left.subarray(frame), right: sound.right.subarray(frame) };
}
export function mixVoice(voice: Sound, music: Sound, picture: number, options: MixSettings) {
  const at = samples(options.start);
  const size = Math.max(samples(picture), at + voice.left.length);
  const left = new Float32Array(size),
    right = new Float32Array(size);
  const fade = samples(0.18);
  let peak = 0;
  for (let i = 0; i < size; i++) {
    const inVoice = i >= at && i < at + voice.left.length;
    const musicLevel =
      (options.piano / 100) * Math.max(0, Math.min(1, (Math.min(size, music.left.length) - i - 1) / fade));
    const voiceLevel = options.gain / 100;
    left[i] = (inVoice ? voice.left[i - at] * voiceLevel : 0) + (music.left[i] || 0) * musicLevel;
    right[i] = (inVoice ? voice.right[i - at] * voiceLevel : 0) + (music.right[i] || 0) * musicLevel;
    peak = Math.max(peak, Math.abs(left[i]), Math.abs(right[i]));
  }
  // One gain for the entire stereo file keeps the balance intact.
  const scale = peak > 0.94 ? 0.94 / peak : 1;
  if (scale < 1)
    for (let i = 0; i < size; i++) {
      left[i] *= scale;
      right[i] *= scale;
    }
  const end = (at + voice.left.length) / hz;
  return { left, right, end, scale, duration: size / hz, room: picture - end };
}
export function wavePeaks(track: Sound, bins: number) {
  const peaks: number[] = [];
  for (let i = 0; i < bins; i++) {
    let level = 0;
    const end = Math.floor((track.left.length * (i + 1)) / bins);
    for (let j = Math.floor((track.left.length * i) / bins); j < end; j++)
      level = Math.max(level, Math.abs(track.left[j]), Math.abs(track.right[j]));
    peaks.push(Math.sqrt(level));
  }
  return peaks;
}
export function wavBytes({ left, right }: Sound) {
  const size = left.length * 4,
    data = new ArrayBuffer(44 + size),
    view = new DataView(data);
  const chars = (n: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(n + i, s.charCodeAt(i));
  };
  const u32 = (n: number, v: number) => view.setUint32(n, v, true);
  const u16 = (n: number, v: number) => view.setUint16(n, v, true);
  chars(0, 'RIFF');
  u32(4, 36 + size);
  chars(8, 'WAVEfmt ');
  u32(16, 16);
  u16(20, 1);
  u16(22, 2);
  u32(24, hz);
  u32(28, hz * 4);
  u16(32, 4);
  u16(34, 16);
  chars(36, 'data');
  u32(40, size);
  const pcm = (n: number, x: number) =>
    view.setInt16(n, Math.round(Math.max(-1, Math.min(1, x)) * 32767), true);
  for (let i = 0; i < left.length; i++) {
    pcm(44 + 4 * i, left[i]);
    pcm(46 + 4 * i, right[i]);
  }
  return data;
}
