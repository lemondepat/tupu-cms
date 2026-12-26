import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpFromLine,
  AudioLines,
  BookOpen,
  Check,
  Download,
  Pause,
  Play,
  RotateCcw,
  Camera,
} from 'lucide-react';
import { latteCover, latteVideo, readLocal, writeLocal } from './data';
import {
  captionText,
  linesFor,
  clip,
  mixVoice,
  hz,
  phrases,
  wavBytes,
  wavePeaks,
  type Sound,
  type Take,
} from './voice-audio';
import './voice.css';

const clips = {
  rain: {
    title: '雨夜咖啡馆',
    src: '/learn/media/lesson05-video-edit.mp4',
    poster: '/learn/media/lesson05-video-edit-poster.jpg',
    duration: 5.042,
  },
  latte: { title: '黄昏拉花', src: latteVideo, poster: latteCover, duration: 6.048 },
};
const initial = { film: 'rain' as keyof typeof clips, take: 'long' as Take, start: 0, gain: 100, piano: 0 };
const pref = 'voice.coffee.v1';
function resume() {
  const state = readLocal(pref, initial);
  if (
    !['rain', 'latte'].includes(state.film) ||
    !['long', 'short'].includes(state.take) ||
    ![state.start, state.gain, state.piano].every(Number.isFinite) ||
    state.start < 0 ||
    state.start > 2 ||
    state.gain < 0 ||
    state.gain > 150 ||
    state.piano < 0 ||
    state.piano > 100
  )
    return initial;
  return state;
}
export const voiceResume = () => (resume().take === 'long' ? 11 : 14);
const fmt = (n: number) => n.toFixed(2) + ' 秒';
async function decode(data: ArrayBuffer): Promise<Sound> {
  const result = await new OfflineAudioContext(2, 1, hz).decodeAudioData(data);
  if (!result.length || result.duration > 15.1) throw Error('duration');
  return {
    left: result.getChannelData(0),
    right: result.getChannelData(result.numberOfChannels > 1 ? 1 : 0),
  };
}
async function load(url: string, signal: AbortSignal) {
  const response = await fetch('/learn/kits/' + url + '.mp3', { signal });
  if (!response.ok) throw Error('音频读取失败');
  return decode(await response.arrayBuffer());
}
function save(blob: Blob, filename: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
function Wave({ sound }: { sound: Sound }) {
  const peaks = useMemo(() => wavePeaks(sound, 180), [sound]);
  return (
    <svg aria-hidden="true" viewBox="0 0 540 52" preserveAspectRatio="none">
      <path
        d={peaks
          .map((level, i) => {
            const h = Math.max(1, level * 25);
            return 'M' + (3 * i + 1.5) + ',' + (26 - h) + 'v' + 2 * h;
          })
          .join('')}
      />
    </svg>
  );
}
function copyMix(sound: Sound) {
  const buffer = new AudioBuffer({ numberOfChannels: 2, sampleRate: hz, length: sound.left.length });
  buffer.getChannelData(0).set(sound.left);
  buffer.getChannelData(1).set(sound.right);
  return buffer;
}
type Props = { active: boolean; move: (index: number) => void; watch?: (index: number) => void };
export default function Voice({ active, move, watch }: Props) {
  const [settings, update] = useState(resume);
  const [stems, setStems] = useState<[Sound, Sound]>();
  const [local, custom] = useState<Sound>();
  const [attempt, retry] = useState(0);
  const [failure, failed] = useState(false);
  const [error, warn] = useState('');
  const [busy, lock] = useState('');
  const [saved, savedAs] = useState('');
  const [time, mark] = useState(0);
  const [playing, play] = useState(false);
  const [heard, listen] = useState(false);
  const [unavailable, missing] = useState(false);
  const video = useRef<HTMLVideoElement>(null);
  const ctx = useRef<AudioContext>();
  const transport = useRef<{ source: AudioBufferSourceNode; frame: number }>();
  const lifetime = useRef<AbortController>();
  const picker = useRef<HTMLInputElement>(null);
  const film = clips[settings.film];
  const take = phrases[settings.take];
  const subtitle =
    !local &&
    settings.gain > 0 &&
    linesFor(settings.take, settings.start).find(line => line.from <= time && time < line.to);
  const mix = useMemo(
    () => stems && mixVoice(local || clip(stems[0], take.from), stems[1], film.duration, settings),
    [stems, settings, local],
  );
  const total = mix?.duration || film.duration;
  const voiceDuration = mix ? mix.end - settings.start : 0;
  const tail = mix?.room || 0;
  const pct = (n: number) => (100 * n) / total + '%';
  const playerId = useRef(0);
  const startedFromZero = useRef(false);
  function pause() {
    playerId.current++;
    if (transport.current) {
      cancelAnimationFrame(transport.current.frame);
      transport.current.source.stop();
      transport.current = undefined;
    }
    video.current?.pause();
    play(false);
  }
  function seek(pos: number) {
    pause();
    mark(pos);
    if (video.current) video.current.currentTime = Math.min(pos, film.duration);
  }
  function change(next: Partial<typeof initial>, step = 14) {
    seek(0);
    listen(false);
    warn('');
    savedAs('');
    const state = { ...settings, ...next };
    update(state);
    writeLocal(pref, state);
    move(step);
  }
  useEffect(() => {
    const life = new AbortController();
    lifetime.current = life;
    // The step coach remounts when changing tabs; use capture for non-bubbling play events.
    const hush = (e: Event) => {
      if (e.target instanceof HTMLAudioElement && e.target.closest('.coach')) pause();
    };
    document.addEventListener('play', hush, true);
    failed(false);
    Promise.all([load('lesson05-narration', life.signal), load('latte-piano', life.signal)])
      .then(tracks => {
        if (!life.signal.aborted) setStems(tracks);
      })
      .catch(() => {
        if (!life.signal.aborted) failed(true);
      });
    return () => {
      life.abort();
      pause();
      document.removeEventListener('play', hush, true);
      void ctx.current?.close();
      ctx.current = undefined;
    };
  }, [attempt]);
  useEffect(() => {
    if (!active) pause();
  }, [active]);
  async function listenNow() {
    const v = video.current;
    if (!mix || !v) return;
    if (playing) {
      pause();
      return;
    }
    document.querySelector<HTMLAudioElement>('.coach audio')?.pause();
    warn('');
    const id = ++playerId.current;
    const offset = time >= total - 0.015 ? 0 : time;
    startedFromZero.current = offset === 0;
    try {
      const audio = ctx.current || new AudioContext();
      ctx.current = audio;
      v.currentTime = Math.min(offset, film.duration);
      play(true);
      await Promise.all([audio.resume(), offset < film.duration ? v.play() : Promise.resolve()]);
      if (playerId.current !== id) return;
      const source = audio.createBufferSource();
      source.buffer = copyMix(mix);
      source.connect(audio.destination);
      const base = audio.currentTime - offset;
      source.start(0, offset);
      const run = { source, frame: 0 };
      transport.current = run;
      const tick = () => {
        if (transport.current !== run) return;
        const pos = Math.min(total, audio.currentTime - base);
        mark(pos);
        if (pos >= total) {
          pause();
          if (startedFromZero.current) listen(true);
          return;
        }
        if (pos < film.duration && Math.abs(v.currentTime - pos) > 0.12) v.currentTime = pos;
        run.frame = requestAnimationFrame(tick);
      };
      tick();
    } catch {
      if (id === playerId.current) {
        pause();
        warn('试听失败，请检查设备的音频输出并重新播放。');
      }
    }
  }
  async function cover() {
    const v = video.current;
    pause();
    if (!v || !v.videoWidth || v.seeking || v.readyState < 2) {
      warn('等画面加载好，再截取封面。');
      return;
    }
    const frame = document.createElement('canvas');
    frame.width = v.videoWidth;
    frame.height = v.videoHeight;
    const surface = frame.getContext('2d');
    if (!surface) {
      warn('当前浏览器不能截帧。');
      return;
    }
    const file = film.title + '-' + v.currentTime.toFixed(2) + 's.png';
    try {
      surface.drawImage(v, 0, 0);
      const image = await new Promise<Blob | null>(done => frame.toBlob(done, 'image/png'));
      if (!image) throw Error();
      save(image, file);
      warn('');
      savedAs(file);
      move(8);
    } catch {
      warn('无法截取这一帧，换个位置再试。');
    }
  }
  async function useLocal(file: File) {
    const signal = lifetime.current!.signal;
    pause();
    warn('');
    lock('正在读取旁白');
    try {
      if (file.size > 3 * 1024 * 1024 || !file.size) throw Error();
      const bytes = await file.arrayBuffer();
      await (await import('./voice-output')).checkVoice(bytes);
      const voice = await decode(bytes);
      if (!wavePeaks(voice, 40).some(peak => peak > 0.02)) throw Error();
      if (!signal.aborted) {
        custom(voice);
        change({ start: 0, gain: 100 }, 12);
      }
    } catch {
      if (!signal.aborted) warn('没有换入新旁白。请选择有声音的 MP3 或 WAV，最长 15 秒、最大 3 MB。');
    } finally {
      if (!signal.aborted) lock('');
    }
  }
  async function download(videoFile: boolean) {
    if (!mix || !settings.gain || busy) return;
    const signal = lifetime.current!.signal;
    pause();
    warn('');
    lock(videoFile ? '正在合成短片' : '正在导出音轨');
    try {
      const result = videoFile
        ? await (await import('./voice-output')).makeAd(film.src, copyMix(mix), signal)
        : new Blob([wavBytes(mix)], { type: 'audio/wav' });
      if (signal.aborted) return;
      const filename = film.title + '-配音版.' + (videoFile ? 'mp4' : 'wav');
      save(result, filename);
      savedAs(filename);
      move(15);
    } catch {
      if (!signal.aborted) warn('当前浏览器无法合成 MP4。可下载混音 WAV，或换用支持 AAC 编码的浏览器重试。');
    } finally {
      if (!signal.aborted) lock('');
    }
  }
  const preset = (key: Take) => {
    custom(undefined);
    change({ take: key }, 11);
  };
  return (
    <section className="voice" aria-label="短片配音台" hidden={!active}>
      <div className="voice-head">
        <strong>
          <AudioLines size={17} /> 短片配音台
        </strong>
        <div className="voice-tabs">
          {(Object.keys(clips) as (keyof typeof clips)[]).map(id => (
            <button
              key={id}
              aria-pressed={settings.film === id}
              disabled={!!busy}
              onClick={() => {
                if (settings.film !== id) {
                  missing(false);
                  change({ film: id, piano: id === 'latte' ? 50 : 0 }, 12);
                }
              }}
            >
              {clips[id].title}
            </button>
          ))}
        </div>
      </div>
      <div className="voice-stage">
        <video
          ref={video}
          muted
          playsInline
          preload="auto"
          onError={() => missing(true)}
          onCanPlay={() => missing(false)}
          src={film.src}
          poster={film.poster}
          aria-label={film.title + '画面'}
        />
        <span>
          {time >= film.duration && tail < 0
            ? '尾帧停留'
            : fmt(film.duration) + ' · ' + (settings.film === 'rain' ? '无原声' : '原声为钢琴曲')}
        </span>
        {subtitle && <b className="voice-subtitle">{subtitle.text}</b>}
        {!unavailable && (
          <button className="voice-cover" onClick={cover} disabled={!!busy}>
            <Camera size={14} />
            截取封面
          </button>
        )}
        {!unavailable && (
          <button
            aria-label={playing ? '暂停混音' : '试听混音'}
            disabled={!mix || !!busy}
            onClick={listenNow}
          >
            {playing ? <Pause size={18} fill="currentColor" /> : <Play size={18} fill="currentColor" />}
          </button>
        )}
        {unavailable && <button onClick={() => video.current?.load()}>重新加载画面</button>}
      </div>
      {failure ? (
        <p role="alert">
          声音素材未加载。<button onClick={() => retry(n => n + 1)}>重新加载声音</button>
        </p>
      ) : !mix ? (
        <p role="status">正在准备声音素材…</p>
      ) : (
        <>
          <div className="voice-line">
            <div className="voice-timing">
              <b>
                {fmt(time)} / {fmt(total)}
              </b>
              <span aria-live="polite" data-warn={tail < 0}>
                {!settings.gain
                  ? '旁白已静音'
                  : tail < 0
                    ? '尾帧约停留 ' + fmt(-tail)
                    : '旁白后留白 ' + fmt(tail)}
              </span>
            </div>
            <div className="voice-wave">
              <div
                className="voice-interval"
                style={{ left: pct(settings.start), width: pct(voiceDuration) }}
              />
              {tail < 0 && <div className="voice-hold" style={{ width: pct(-tail) }} />}
              <Wave sound={mix} />
              <i style={{ left: pct(time) }} />
              <input
                aria-label="混音试听进度"
                type="range"
                max={total}
                value={time}
                step="0.01"
                onChange={e => seek(e.target.valueAsNumber)}
              />
            </div>
          </div>
          <fieldset disabled={!!busy}>
            <div className="voice-row">
              <div className="voice-tabs">
                {(Object.keys(phrases) as Take[]).map(key => (
                  <button
                    key={key}
                    aria-pressed={!local && key === settings.take}
                    onClick={() => preset(key)}
                  >
                    {phrases[key].label}
                  </button>
                ))}
              </div>
              <input
                hidden
                type="file"
                ref={picker}
                accept=".mp3,.wav"
                onChange={e => {
                  const f = e.target.files?.[0];
                  e.target.value = '';
                  if (f) void useLocal(f);
                }}
              />
              <button className="voice-file" aria-pressed={!!local} onClick={() => picker.current?.click()}>
                <ArrowUpFromLine size={15} />
                {local ? '更换旁白' : '本机旁白'}
              </button>
            </div>
            <p className="voice-text">
              {local ? '本机音频仅在本页使用，刷新后恢复示例。' : take.text} <span>{fmt(voiceDuration)}</span>
            </p>
            <div className="voice-controls">
              {(['start', 'gain', 'piano'] as const).map((k, i) => (
                <label key={k}>
                  {['旁白入点', '人声音量', '钢琴音量'][i]}
                  <span>{i === 0 ? fmt(settings[k]) : settings[k] + '%'}</span>
                  <input
                    type="range"
                    aria-label={['旁白入点', '人声音量', '钢琴音量'][i]}
                    value={settings[k]}
                    min={0}
                    max={[2, 150, 100][i]}
                    step={i === 0 ? 0.05 : 5}
                    onChange={e => change({ [k]: e.target.valueAsNumber })}
                  />
                </label>
              ))}
            </div>
            <div className="voice-guidance">
              {tail >= 0.5 && heard && settings.gain > 0 ? <Check size={16} /> : <AudioLines size={16} />}
              <span>
                {!settings.gain
                  ? '调高人声后再导出，避免漏掉广告词。'
                  : tail < 0
                    ? local || settings.take === 'short'
                      ? '换一条更短的旁白，或将入点提前，给结尾留出半秒。'
                      : '试着去掉开场，让最后半秒只留画面和音乐。'
                    : tail < 0.5
                      ? '收尾略紧，试着把旁白再提前一点，留出半秒。'
                      : !heard
                        ? settings.piano
                          ? '从头试听，检查钢琴有没有盖住最后一个字。'
                          : '从头试听，听清最后一个字，再看看画面还能走多久。'
                        : '已从头试听，片尾留出了半秒。确认人声清楚就可以导出。'}
                {mix.scale < 1 ? ' 已降低整体电平以避免失真。' : ''}
              </span>
            </div>
            <div className="voice-export">
              <button
                className="button main"
                onClick={() => download(true)}
                disabled={!settings.gain || unavailable}
              >
                <Download size={16} />
                导出 MP4
              </button>
              <button className="button subtle" onClick={() => download(false)} disabled={!settings.gain}>
                混音 WAV
              </button>
              <button
                aria-label="恢复配音示例"
                onClick={() => {
                  custom(undefined);
                  change(initial, 11);
                }}
              >
                <RotateCcw size={15} />
                重置
              </button>
            </div>
          </fieldset>
          <div role="status">{busy || (saved && '已发起下载 · ' + saved)}</div>
          {error && <p role="alert">{error}</p>}
          {!local && (
            <button
              className="voice-cc"
              disabled={!settings.gain || !!busy}
              onClick={() => {
                const file = film.title + '-配音版.srt';
                save(
                  new Blob([captionText(settings.take, settings.start)], {
                    type: 'text/plain;charset=utf-8',
                  }),
                  file,
                );
                savedAs(file);
              }}
            >
              <Download size={14} />
              下载同步字幕 SRT
            </button>
          )}
          <div className="voice-caption">
            仅在本机混音。钢琴曲取自拉花片，设为 0 可单听人声。可选用 15 秒、3 MB 以内的 MP3 或 WAV。
            {!local && '示例字幕需单独下载。'}主站第五课合成时会替换原声。
          </div>
          {watch && (
            <button className="voice-help" onClick={() => watch(14)}>
              <BookOpen size={15} />
              看第 15 步合成演示
            </button>
          )}
        </>
      )}
    </section>
  );
}
