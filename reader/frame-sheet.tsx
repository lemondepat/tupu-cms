import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ChevronDown, Download, FileArchive, PanelsTopLeft, ZoomIn, ZoomOut } from 'lucide-react';
import JSZip from 'jszip';
import { checkpoints, shot, width, height, fps, seconds } from './frame-compare';
import { photoBlob } from './pitch-slide';
import './frame-sheet.css';

const example = '用末帧接下一镜，先稳住杯口，保持杯柄朝右，让蒸汽继续向上飘。';
const captions = [
  ['窗边起镜', '黑杯偏左，阳光把杯影拉向左下方。'],
  ['白汽升起', '沿白汽往下看，起点就在杯口里。'],
  ['镜头推近', '杯口变宽，右侧窗框逐渐移向画外。'],
  ['留意杯底', '白汽飘出上沿，一道暗影紧贴杯底。'],
  ['近景收尾', '杯口移近正中，右侧的杯柄完整入画。'],
];
const frames = checkpoints.map(({ n, rim: [left, right] }, i) => {
  const number = String(i + 1).padStart(2, '0');
  const stamp = seconds(n);
  const pixels = right - left;
  return {
    number,
    stamp,
    pixels,
    label: '第 ' + (n + 1) + ' 帧',
    ratio: pixels / width,
    filename: number + '-第' + String(n + 1).padStart(3, '0') + '帧-' + stamp.replace(' ', '') + '.jpg',
    title: captions[i][0],
    caption: captions[i][1],
  };
});
const specs = width + ' × ' + height + '     ' + fps + ' 帧/秒     121 帧     约 5.04 秒     无声';
const trend = '杯口宽度变为开头的约 ' + (frames[4].pixels / frames[0].pixels).toFixed(1) + ' 倍，不计杯柄。';
const percent = (ratio: number) => Math.round(100 * ratio) + '%';
const ink = '#29241f',
  paper = '#f7f4ec',
  rust = '#9c4820',
  muted = '#645b52';
type Ctx = CanvasRenderingContext2D;

function text(
  ctx: Ctx,
  copy: string,
  x: number,
  y: number,
  size: number,
  weight = 500,
  color = ink,
  align: CanvasTextAlign = 'left',
  limit = 2200
) {
  ctx.fillStyle = color;
  ctx.font = weight + ' ' + size + 'px "Helvetica Neue", Arial, "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.textAlign = align;
  ctx.fillText(copy, x, y, limit);
}

// The chart occupies its own sixth panel. All five frames retain the full 16:9 area.
function chart(ctx: Ctx, x: number, y: number) {
  const gold = '#f8bf7b';
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = ink;
  ctx.fillRect(0, 0, 720, 405);
  text(ctx, '杯口占画宽的比例', 40, 64, 32, 600, paper);
  text(
    ctx,
    '约 ' + percent(frames[0].ratio) + ' → ' + percent(frames[4].ratio),
    680,
    64,
    30,
    600,
    gold,
    'right'
  );
  const yAt = (ratio: number) => 324 - ratio * 600;
  for (const tick of [0, 10, 20, 30]) {
    const top = yAt(tick / 100);
    ctx.fillStyle = '#584e46';
    ctx.fillRect(105, top, 544, 2);
    text(ctx, tick + '%', 85, top + 8, 22, 500, '#cabeaf', 'right');
  }
  const dots = frames.map(({ ratio }, i) => ({ x: 137 + i * 128, y: yAt(ratio) }));
  ctx.strokeStyle = gold;
  ctx.lineWidth = 5;
  ctx.beginPath();
  dots.forEach((p) => ctx.lineTo(p.x, p.y));
  ctx.stroke();
  dots.forEach((p, i) => {
    ctx.fillStyle = gold;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 9, 0, 2 * Math.PI);
    ctx.fill();
    ctx.fillStyle = ink;
    ctx.fillRect(p.x - 34, p.y - 48, 68, 32);
    text(ctx, percent(frames[i].ratio), p.x, p.y - 22, 26, 650, paper, 'center');
    text(ctx, frames[i].stamp, p.x, 374, 23, 500, '#e6dcce', 'center');
  });
  ctx.restore();
}

function draw(ctx: Ctx, shots: HTMLImageElement[]) {
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.fillStyle = paper;
  ctx.fillRect(0, 0, 2400, 1600);
  ctx.fillStyle = rust;
  for (let i = 0; i < 3; i++) ctx.fillRect(80 + i * 13, 50 - i * 4, 8, 25 + i * 4);
  text(ctx, '灵感图谱     /     教程学院', 136, 74, 28, 600, rust);
  text(ctx, '五帧运镜分镜单      /      01', 2320, 74, 27, 600, muted, 'right');
  ctx.fillStyle = '#c4bab0';
  for (const y of [110, 1440]) ctx.fillRect(80, y, 2240, 2);
  text(ctx, '晨光入杯', 80, 218, 80, 700);
  text(ctx, '从窗边推近一只黑色咖啡杯', 460, 214, 34, 500, muted);
  text(ctx, specs, 2320, 213, 29, 500, muted, 'right');
  frames.forEach((frame, i) => {
    const x = 80 + (i % 3) * 760,
      y = i < 3 ? 272 : 858;
    ctx.drawImage(shots[i], x, y, 720, 405);
    text(ctx, frame.number, x, y + 466, 32, 700, rust);
    text(ctx, frame.title, x + 62, y + 466, 35, 650);
    text(ctx, frame.label + '     ' + frame.stamp, x + 720, y + 466, 26, 500, muted, 'right');
    text(ctx, frame.caption, x, y + 520, 28, 500, muted);
  });
  chart(ctx, 1600, 858);
  text(ctx, '核对推进幅度', 1600, 1324, 35, 650);
  text(ctx, trend, 1600, 1378, 28, 500, muted);
  text(ctx, '给后期', 80, 1535, 32, 650, rust);
}

function sheetText(note: string) {
  return [
    '晨光入杯  /  五帧运镜分镜单',
    specs,
    '帧号从 1 开始，所标时间为每帧的开始时间。末帧从 5.00 秒开始。',
    '',
    ...frames.flatMap((f) => [
      f.filename,
      f.label +
        '    ' +
        f.stamp +
        '    ' +
        f.title +
        '    杯口宽约 ' +
        f.pixels +
        ' 像素，占画宽约 ' +
        percent(f.ratio),
      f.caption,
      '',
    ]),
    '核对推进幅度',
    trend,
    '按画面中杯口左右外沿估算。剪辑时连续播放，复查杯柄、蒸汽和阴影是否跳动。',
    '',
    '给后期',
    note,
  ].join('\r\n');
}

type Still = { image: HTMLImageElement; file: Blob };
async function loadStill(i: number, signal: AbortSignal): Promise<Still> {
  const response = await fetch(shot(i), {
    signal,
    redirect: 'error',
    credentials: 'omit',
    mode: 'same-origin',
  });
  if (!response.ok) throw Error('frame');
  const file = await response.blob();
  if (file.type !== 'image/jpeg') throw Error('jpeg');
  const src = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = src;
    await image.decode();
    if (image.naturalWidth !== width || image.naturalHeight !== height) throw Error('dimensions');
    return { image, file };
  } finally {
    URL.revokeObjectURL(src);
  }
}

const pngName = '晨光入杯-运镜分镜单.png';
async function archive(files: Blob[], png: Blob, note: string) {
  const zip = new JSZip();
  zip.file('00-' + pngName, png);
  frames.forEach((f, i) => zip.file(f.filename, files[i]));
  zip.file('06-审片说明.txt', '\uFEFF' + sheetText(note));
  return zip.generateAsync({ type: 'blob' });
}

function Editor({ value, change }: { value: string; change: (v: string) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [retry, setRetry] = useState(0);
  const [files, setFiles] = useState<Blob[]>([]);
  const [failed, setFailed] = useState(false);
  const [zoom, setZoom] = useState(false);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState('');
  const active = useRef<AbortController | null>(null);
  const note = value
    .replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2066-\u2069]/g, '')
    .trim();

  useEffect(() => {
    const job = new AbortController();
    active.current = job;
    setFailed(false);
    Promise.all(frames.map((_, i) => loadStill(i, job.signal)))
      .then((stills) => {
        if (job.signal.aborted) return;
        const ctx = canvas.current?.getContext('2d');
        if (!ctx) throw Error('canvas');
        draw(
          ctx,
          stills.map((s) => s.image)
        );
        setFiles(stills.map((s) => s.file));
      })
      .catch(() => {
        if (!job.signal.aborted) setFailed(true);
      });
    return () => job.abort();
  }, [retry]);

  // Only redraw the footer while composing the note.
  useLayoutEffect(() => {
    if (!files.length) return;
    const ctx = canvas.current?.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = paper;
    ctx.fillRect(240, 1444, 2160, 156);
    text(ctx, note, 260, 1535, 32, 500, ink, 'left', 2060);
  }, [files, note]);

  async function save(pack: boolean) {
    const job = active.current;
    if (!canvas.current || !files.length || !job || !note || saving) return;
    setSaving(true);
    setStatus('正在本机生成文件…');
    try {
      const png = await photoBlob(canvas.current);
      if (job.signal.aborted) return;
      const blob = pack ? await archive(files, png, note) : png;
      if (job.signal.aborted) return;
      const link = document.createElement('a');
      const url = URL.createObjectURL(blob);
      link.href = url;
      link.download = pack ? '晨光入杯-审片包.zip' : pngName;
      window.setTimeout(() => URL.revokeObjectURL(url), 30000);
      link.click();
      setStatus('已请求下载 ' + link.download);
    } catch {
      if (!job.signal.aborted) setStatus('文件生成失败，请重试。');
    } finally {
      if (!job.signal.aborted) setSaving(false);
    }
  }

  return (
    <div className="fms-editor">
      <div>
        只用课程样片，在本机生成。审片包内有分镜单、五张原尺寸 JPG
        和审片说明。备注随文件导出，刷新后恢复示例。
      </div>
      <div className="fms-line">
        <strong>晨光入杯 · 2400 × 1600</strong>
        {files.length > 0 && (
          <button type="button" aria-pressed={zoom} onClick={() => setZoom(!zoom)}>
            {zoom ? <ZoomOut size={16} /> : <ZoomIn size={16} />}
            {zoom ? '适应宽度' : '放大预览'}
          </button>
        )}
      </div>
      <div
        className={'fms-preview' + (zoom ? ' fms-zoom' : '')}
        tabIndex={zoom ? 0 : undefined}
        role={zoom ? 'region' : undefined}
        aria-label={zoom ? '放大的分镜单，可滑动或用方向键查看' : undefined}
        hidden={!files.length}
      >
        <canvas
          ref={canvas}
          width="2400"
          height="1600"
          role="img"
          aria-label="晨光入杯运镜分镜单预览，五帧中杯口从约占画宽 15% 增至 31%"
        />
      </div>
      {!files.length &&
        (failed ? (
          <div className="fms-line" role="alert">
            分镜预览暂不可用。
            <button type="button" onClick={() => setRetry((i) => i + 1)}>
              重新加载
            </button>
          </div>
        ) : (
          <span role="status">正在读取五张样片画面…</span>
        ))}
      <div className="fms-line">
        <strong>给后期的备注</strong>
        <button
          type="button"
          disabled={saving || value === example}
          onClick={() => {
            change(example);
            setStatus('');
          }}
        >
          恢复示例
        </button>
      </div>
      <textarea
        aria-label="给后期的备注"
        maxLength={56}
        rows={2}
        value={value}
        autoComplete="off"
        spellCheck={false}
        disabled={saving}
        onChange={(e) => {
          change(e.target.value.replace(/[\r\n]+/g, ' '));
          setStatus('');
        }}
      />
      <div className="fms-status" role="status">
        <span>{!note ? '写一句备注或恢复示例后即可导出。' : status}</span>
        <span>{value.length} / 56</span>
      </div>
      <div className="fms-actions">
        <button
          type="button"
          className="button main"
          disabled={!files.length || !note || saving}
          onClick={() => save(false)}
        >
          <Download size={16} />
          分镜单 PNG
        </button>
        <button
          type="button"
          className="button subtle"
          disabled={!files.length || !note || saving}
          onClick={() => save(true)}
        >
          <FileArchive size={16} />
          审片包 ZIP
        </button>
      </div>
    </div>
  );
}

export function FrameSheet() {
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState(example);
  return (
    <details className="fms" onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary>
        <PanelsTopLeft size={17} />
        导出五帧运镜分镜单
        <ChevronDown size={16} />
      </summary>
      {open && <Editor value={value} change={setValue} />}
    </details>
  );
}
