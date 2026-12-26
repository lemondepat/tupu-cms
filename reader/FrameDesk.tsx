import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Download,
  FileArchive,
  Film,
  FolderOpen,
  ScanLine,
  X,
} from 'lucide-react';
import { kitArchive } from './canvas-kit';
import {
  checkClip,
  coffeeUrl,
  continuation,
  frameNum,
  lastMoment,
  printable,
  seekFrame,
  sourceLimit,
  videoNote,
} from './frames';
import {
  extractVideoFrames,
  type VideoFrameFormat,
  type VideoFrameMode,
  type ExtractedVideoFrame,
} from './extract-video-frames';

type Still = ExtractedVideoFrame & { url: string; ext: VideoFrameFormat };
type Source = { src: string; initial: number; own: boolean };
type Clip = { duration: number; width: number; height: number };
const modes: [VideoFrameMode, string][] = [
  ['first', '首帧'],
  ['current', '手动截帧'],
  ['last', '尾帧'],
  ['key', '自动关键帧'],
];
const fmt = (time: number) => time.toFixed(3) + ' 秒';
const makeSample = (initial: number): Source => ({ src: coffeeUrl, initial, own: false });

async function localClip(file: File) {
  if (file.size > sourceLimit || file.size < 12) throw Error(videoNote);
  const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  if (
    !(/\.mp4$/i.test(file.name) && String.fromCharCode(...bytes.slice(4, 8)) === 'ftyp') &&
    !(/\.webm$/i.test(file.name) && bytes.slice(0, 4).join('-') === '26-69-223-163')
  )
    throw Error('请选择有效的 MP4 或 WebM 文件。');
  return URL.createObjectURL(file);
}
function download(blob: Blob, name: string) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
}
function title(time: number, own: boolean) {
  return own ? '定格 · ' + fmt(time) : '晨光 · 第 ' + (frameNum(time) + 1) + ' 帧';
}
async function nextShot(still: Still, brief: string, own: boolean, clip: Clip) {
  const mark = title(still.time, own);
  const data = await kitArchive(
    {
      title: '下一镜 · 从定格继续',
      mode: 'frames',
      frameSize:
        clip.width * 9 === clip.height * 16
          ? '1280x720'
          : clip.width * 16 === clip.height * 9
            ? '720x1280'
            : undefined,
      sources: [{ label: mark, type: 'image', url: '/learn/kits/next-start.' + still.ext }],
      examples: [],
      prompt: brief,
      tip: '这份练习包只带一张图。手动拖图后用右侧加号接出视频，设置 5 秒、无声。管理员整包导入会带上这两项预设。生成前复查首帧、画幅和预计费用。',
      notes: [
        {
          name: '剪辑备忘',
          content:
            mark +
            ' · ' +
            clip.width +
            ' × ' +
            clip.height +
            ' · 取帧位置 ' +
            fmt(still.time) +
            '。起拍前与上一个镜头对照。核对光线、构图和主体轮廓，成片剪接时检查重复帧。',
        },
      ],
    },
    async () => new Uint8Array(await still.blob.arrayBuffer()),
  );
  download(new Blob([Uint8Array.from(data)], { type: 'application/zip' }), '下一镜练习包.zip');
}

export function FrameDesk({ active, initial, film }: { active: boolean; initial: number; film: () => void }) {
  const player = useRef<HTMLVideoElement>(null);
  const run = useRef<AbortController>();
  const choice = useRef(0);
  const requested = useRef<number>();
  const [source, replace] = useState(() => makeSample(initial));
  const [clip, ready] = useState<Clip>();
  const [time, mark] = useState(0);
  const [mode, pick] = useState<VideoFrameMode>(initial === 120 ? 'last' : 'current');
  const [format, encode] = useState<VideoFrameFormat>('png');
  const [results, put] = useState<Still[]>([]);
  const [selected, index] = useState(0);
  const [brief, edit] = useState(continuation);
  const [progress, notify] = useState('');
  const [error, warn] = useState('');
  const [packing, pack] = useState(false);
  const still = results[selected];
  const own = source.own;
  const end = lastMoment(clip?.duration || 0);
  const current = frameNum(time);
  const step = own ? 0.1 : 1;
  useEffect(
    () => () => {
      if (source.own) URL.revokeObjectURL(source.src);
    },
    [source],
  );
  useEffect(
    () => () => {
      for (const item of results) URL.revokeObjectURL(item.url);
    },
    [results],
  );
  useEffect(
    () => () => {
      choice.current++;
      run.current?.abort();
    },
    [],
  );
  useEffect(() => {
    if (!active) {
      player.current?.pause();
      stop();
    }
  }, [active]);
  function stop() {
    run.current?.abort();
    run.current = undefined;
    notify('');
  }
  function clear() {
    stop();
    put([]);
    index(0);
    warn('');
  }
  function swap(next: Source) {
    choice.current++;
    clear();
    ready(undefined);
    mark(0);
    replace(next);
    pick('last');
    edit(next.own ? '' : continuation);
  }
  async function choose(file: File) {
    const tick = ++choice.current;
    try {
      const url = await localClip(file);
      if (tick !== choice.current) {
        URL.revokeObjectURL(url);
        return;
      }
      swap({ src: url, own: true, initial: 0 });
    } catch (e) {
      if (tick === choice.current) warn((e as Error).message);
    }
  }
  function seek(t: number) {
    const el = player.current;
    if (!el || !Number.isFinite(el.duration)) return;
    el.pause();
    requested.current = Math.max(0, Math.min(lastMoment(el.duration), t));
    el.currentTime = requested.current;
    mark(el.currentTime);
  }
  function change(to: VideoFrameMode) {
    clear();
    pick(to);
    if (to === 'current') player.current?.pause();
    if (to === 'last') seek(end);
    if (to === 'first' || to === 'key') seek(0);
  }
  function scrub(n: number) {
    if (mode !== 'current') pick('current');
    clear();
    seek(own ? n : seekFrame(n));
  }
  async function take() {
    if (!clip || !player.current) return;
    const el = player.current;
    el.pause();
    clear();
    const task = new AbortController();
    run.current = task;
    try {
      const hit = await extractVideoFrames(source.src, mode, format, task.signal, notify, el.currentTime);
      if (task.signal.aborted) return;
      put(hit.map((x) => ({ ...x, ext: format, url: URL.createObjectURL(x.blob) })));
      seek(hit[0].time);
    } catch (e) {
      if (!task.signal.aborted) warn((e as Error).message);
    } finally {
      if (task === run.current) {
        run.current = undefined;
        notify('');
      }
    }
  }
  async function archive() {
    if (!clip || !still || !printable(brief, 320) || packing) return;
    pack(true);
    warn('');
    try {
      await nextShot(still, printable(brief, 320), own, clip);
    } catch {
      warn('没有生成练习包，请重试或直接下载这张图。');
    } finally {
      pack(false);
    }
  }
  return (
    <div className="fl-grid">
      <div className="fl-row fl-spread">
        <strong>提帧台</strong>
        <button onClick={film}>
          <Film size={15} />
          看下一镜演示
        </button>
      </div>
      <div className="fl-row">
        <label className="fl-file">
          <FolderOpen size={16} />
          选择本机视频
          <input
            type="file"
            accept="video/mp4,video/webm,.mp4,.webm"
            aria-label="选择本机视频"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (file) void choose(file);
            }}
          />
        </label>
        {own ? (
          <button onClick={() => swap(makeSample(120))}>
            <X size={15} />
            移除并换回晨光
          </button>
        ) : (
          <small>晨光样片 · 24 帧/秒</small>
        )}
      </div>
      <small>{videoNote} 文件不上传，离开提帧台前请下载。</small>
      <div className="fl-player">
        <video
          key={source.src}
          ref={player}
          src={source.src}
          controls
          muted
          playsInline
          preload="auto"
          aria-label={own ? '本机视频' : '晨光提帧预览'}
          onLoadedMetadata={(e) => {
            const el = e.currentTarget;
            const issue = checkClip(el.videoWidth, el.videoHeight, el.duration);
            if (issue) {
              ready(undefined);
              warn(issue);
              el.pause();
              el.removeAttribute('src');
              el.load();
              return;
            }
            ready({ duration: el.duration, width: el.videoWidth, height: el.videoHeight });
            seek(
              own
                ? lastMoment(el.duration)
                : source.initial === 120
                  ? lastMoment(el.duration)
                  : seekFrame(source.initial),
            );
          }}
          onError={() => {
            ready(undefined);
            warn('无法解码这段视频，请换一个能在浏览器播放的 MP4 或 WebM。');
          }}
          onSeeking={(event) => {
            const t = event.currentTarget.currentTime;
            // Dragging the browser's own progress bar overrides the fixed end-point preset.
            if (requested.current === undefined || Math.abs(requested.current - t) > 0.001) {
              pick('current');
              clear();
            }
            mark(t);
          }}
          onTimeUpdate={(e) => mark(e.currentTarget.currentTime)}
          onSeeked={(event) => {
            requested.current = undefined;
            mark(event.currentTarget.currentTime);
          }}
          onPlay={() => {
            clear();
            pick('current');
          }}
        />
        {clip && (
          <div className="fl-timeline">
            <span>
              {clip.width} × {clip.height}
            </span>
            <span>{own ? fmt(time) : '第 ' + (current + 1) + ' / 121 帧 · ' + fmt(current / 24)}</span>
          </div>
        )}
      </div>
      {clip && (
        <>
          <div className="fl-jog">
            <button
              aria-label={own ? '前移零点一秒' : '上一帧'}
              disabled={own ? time <= 0 : current === 0}
              onClick={() => scrub((own ? time : current) - step)}
            >
              <ArrowLeft size={16} />
            </button>
            <input
              type="range"
              aria-label={own ? '定位秒数' : '定位帧号'}
              value={own ? Math.min(end, time) : current + 1}
              min={own ? 0 : 1}
              max={own ? end : 121}
              step={own ? 0.001 : 1}
              onChange={(e) => scrub(Number(e.target.value) - (own ? 0 : 1))}
            />
            <button
              aria-label={own ? '后移零点一秒' : '下一帧'}
              disabled={own ? time >= end : current === 120}
              onClick={() => scrub((own ? time : current) + step)}
            >
              <ArrowRight size={16} />
            </button>
          </div>
          <div className="fl-row" role="group" aria-label="选择提帧方式">
            {modes.map(([key, label]) => (
              <button key={key} aria-pressed={mode === key} onClick={() => change(key)}>
                {label}
              </button>
            ))}
          </div>
          <p>
            {mode === 'key'
              ? '最多分析 120 个小画面，挑出变化明显的 1 至 6 张。慢推镜头可能一张也选不出。'
              : mode === 'current'
                ? own
                  ? '左右按钮每次移动 0.1 秒，实际画面取决于源片帧率。'
                  : '左右按钮每次前后移动一帧。暂停在你想交接的构图上。'
                : mode === 'last'
                  ? own
                    ? '取片尾前的最后一个可解码画面。'
                    : '第 121 帧从 5.000 秒开始。主站显示的 5.041 秒是取帧位置，落在同一帧。'
                  : '从视频起点解码第一张图，不取封面。'}
          </p>
          <div className="fl-row fl-spread">
            <div className="fl-row">
              {(['png', 'jpg'] as const).map((ext) => (
                <button
                  key={ext}
                  aria-pressed={format === ext}
                  onClick={() => {
                    clear();
                    encode(ext);
                  }}
                >
                  {ext.toUpperCase()}
                </button>
              ))}
            </div>
            {progress ? (
              <button onClick={stop}>取消提取</button>
            ) : (
              <button className="fl-solid" onClick={take}>
                <ScanLine size={16} />
                提取到本页
              </button>
            )}
          </div>
          {progress && <small role="status">{progress}</small>}
        </>
      )}
      {error && (
        <div role="alert" className="fl-note">
          {error}
        </div>
      )}
      {still && clip && (
        <div className="fl-grid fl-card">
          <div className="fl-row">
            <Check size={16} />
            <strong>下一镜起点</strong>
            <small role="status">
              {title(still.time, own)} · {still.ext.toUpperCase()}
            </small>
          </div>
          {results.length > 1 && (
            <div className="fl-row">
              {results.map((s, i) => (
                <button
                  key={s.url}
                  aria-pressed={selected === i}
                  onClick={() => {
                    index(i);
                    seek(s.time);
                  }}
                >
                  {fmt(s.time)}
                </button>
              ))}
            </div>
          )}
          <div className="fl-deliver">
            <img src={still.url} alt="已提取的画面" />
            <label>
              下一镜说明
              <textarea
                value={brief}
                maxLength={320}
                rows={4}
                placeholder="主体停在哪里，镜头怎么动？"
                onChange={(e) => edit(e.target.value)}
              />
            </label>
          </div>
          <p>
            将这张图拖进主站画布，用右侧加号接出视频，手动设置 5
            秒、无声。管理员整包导入时会带上这两项预设和下一镜说明。导入后请检查画幅，不会自动生成。
          </p>
          <div className="fl-row">
            <button onClick={() => download(still.blob, '下一镜起点.' + still.ext)}>
              <Download size={16} />
              下载 {still.ext.toUpperCase()}
            </button>
            <button className="fl-solid" disabled={!printable(brief, 320) || packing} onClick={archive}>
              <FileArchive size={15} />
              {packing ? '打包中…' : '下载下一镜练习包'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
