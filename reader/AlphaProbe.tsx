import { memo, useEffect, useLayoutEffect, useRef, useState, type PointerEvent } from 'react';
import { Check, Contrast, Crosshair, ImagePlus, Minus, Plus, RotateCcw, X } from 'lucide-react';
import {
  byteLimit,
  checkPng,
  checkSize,
  clamp,
  fit,
  frameFor,
  percentage,
  PngIssue,
  sampleAt,
  scanAlpha,
  sizeHint,
  type Point,
} from './alpha-pixels';
import './alpha-probe.css';

type Props = {
  src: string | Blob;
  label: string;
  onExplore?: (action: 'background' | 'inspect' | 'own') => void;
};
type Picture = ReturnType<typeof scanAlpha> & { bitmap: ImageBitmap };
type Local = { name: string; picture: Picture; id: number };

async function decode(blob: Blob): Promise<Picture> {
  if (blob.size > byteLimit) throw new PngIssue(sizeHint);
  const bytes = await blob.arrayBuffer();
  checkPng(new Uint8Array(bytes));
  const bitmap = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
  const scratch = document.createElement('canvas');
  try {
    checkSize(bitmap);
    scratch.width = bitmap.width;
    scratch.height = bitmap.height;
    const ctx = scratch.getContext('2d', { willReadFrequently: true });
    if (!ctx) throw new PngIssue('浏览器无法读取像素，请换一张较小的图片。');
    ctx.drawImage(bitmap, 0, 0);
    const rgba = ctx.getImageData(0, 0, bitmap.width, bitmap.height);
    return { ...scanAlpha(rgba.data, bitmap), bitmap };
  } catch (e) {
    bitmap.close();
    throw e;
  } finally {
    scratch.width = 0;
  }
}

async function loadSample(src: Props['src'], signal: AbortSignal) {
  if (typeof src !== 'string') return decode(src);
  const url = new URL(src, location.href);
  if (url.origin !== location.origin || (url.protocol !== 'blob:' && url.protocol !== location.protocol))
    throw new Error('Expected a local sample');
  const res = await fetch(url, { signal, credentials: 'omit', redirect: 'error' });
  if (!res.ok || Number(res.headers.get('content-length')) > byteLimit) throw new Error('Sample unavailable');
  return decode(await res.blob());
}

export function AlphaProbe({ src, label, onExplore }: Props) {
  const [sample, setSample] = useState<Picture>();
  const [failed, fail] = useState(false);
  const [attempt, retry] = useState(0);
  const [local, setLocal] = useState<Local>();
  const [busy, setBusy] = useState(false);
  const [error, warn] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const revision = useRef(0);
  const image = local?.picture ?? sample;

  useLayoutEffect(() => {
    const cancel = new AbortController();
    clear();
    setSample(undefined);
    fail(false);
    loadSample(src, cancel.signal).then(
      (img) => (cancel.signal.aborted ? img.bitmap.close() : setSample(img)),
      () => {
        if (!cancel.signal.aborted) fail(true);
      },
    );
    return () => cancel.abort();
  }, [src, attempt]);
  useEffect(() => () => sample?.bitmap.close(), [sample]);
  useEffect(() => () => local?.picture.bitmap.close(), [local]);

  function clear() {
    revision.current++;
    setLocal(undefined);
    warn('');
    setBusy(false);
  }
  useEffect(() => {
    window.addEventListener('pagehide', clear);
    return () => {
      window.removeEventListener('pagehide', clear);
      revision.current++;
    };
  }, []);

  async function load(file: File) {
    const id = ++revision.current;
    setBusy(true);
    warn('');
    try {
      if (!/\.png$/i.test(file.name)) throw new PngIssue('请选择静态 PNG 文件。');
      const picture = await decode(file);
      if (revision.current !== id) return picture.bitmap.close();
      setLocal({ picture, name: file.name, id });
    } catch (e) {
      if (revision.current === id)
        warn(e instanceof PngIssue ? e.message : '无法读取图片，请重新导出静态 PNG。');
      return;
    } finally {
      if (revision.current === id) setBusy(false);
    }
    onExplore?.('own');
  }

  return (
    <div
      className="alpha-probe"
      role="group"
      aria-label="检查透明像素"
      aria-busy={busy || (!image && !failed)}
    >
      <div className="ap-heading">
        <div>
          <bdi title={local?.name || label}>{local?.name || label}</bdi>
          <small>
            {image ? image.width + ' × ' + image.height + ' px' : failed ? '示例未载入' : '载入中…'}
          </small>
        </div>
        <input
          ref={input}
          type="file"
          hidden
          aria-label="本机 PNG 文件"
          accept=".png,image/png"
          onChange={(e) => {
            const file = e.currentTarget.files?.[0];
            e.currentTarget.value = '';
            if (file) void load(file);
          }}
        />
        <button type="button" className="ap-load" title={sizeHint} onClick={() => input.current?.click()}>
          <ImagePlus size={16} />
          {busy ? '读取中…' : local ? '换图' : '选择本机 PNG'}
        </button>
        {(local || busy) && (
          <button type="button" aria-label="移除本机图片并返回示例" title="返回示例" onClick={clear}>
            <X size={17} />
          </button>
        )}
      </div>
      <div className="ap-private">静态 PNG · 最多 16 MiB · 仅在本页读取，不上传</div>
      {error && (
        <div className="ap-error" role="alert">
          {error}
          {image ? ' 已保留当前图片。' : ''}
        </div>
      )}
      {image ? (
        <Viewer key={local?.id || 0} image={image} onExplore={onExplore} />
      ) : failed ? (
        <div className="ap-missing">
          无法载入示例，仍可检查自己的图片。
          <button type="button" onClick={() => retry((x) => x + 1)}>
            重试
          </button>
        </div>
      ) : null}
    </div>
  );
}

const backgrounds = [
  ['check', '棋盘格'],
  ['light', '浅色'],
  ['dark', '深色'],
  ['green', '亮绿'],
] as const;
type Backdrop = (typeof backgrounds)[number][0];
type Drag = Point & { id: number; moved: boolean; start: typeof fit };

function Viewer({ image, onExplore }: { image: Picture; onExplore: Props['onExplore'] }) {
  const [background, paint] = useState<Backdrop>('check');
  const [mask, showAlpha] = useState(false);
  const [view, set] = useState(fit);
  const [pixel, sample] = useState<Point | null>(null);
  const [pane, measure] = useState({ width: 320, height: 300 });
  const canvas = useRef<HTMLCanvasElement>(null);
  const drag = useRef<Drag>();
  const frame = frameFor(image, pane, view);
  const { width, height } = image;
  const opacity = pixel ? image.values[pixel.y * width + pixel.x] : 0;
  const mark = pixel && {
    left: frame.x + (pixel.x + 0.5) * frame.scale,
    top: frame.y + (pixel.y + 0.5) * frame.scale,
  };

  useLayoutEffect(() => {
    const el = canvas.current!;
    const resize = () => {
      if (el.clientWidth > 20 && el.clientHeight > 20)
        measure({ width: el.clientWidth, height: el.clientHeight });
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useLayoutEffect(() => {
    const el = canvas.current!;
    const ratio = Math.min(devicePixelRatio, 2);
    const w = Math.round(pane.width * ratio),
      h = Math.round(pane.height * ratio);
    if (el.width !== w) el.width = w;
    if (el.height !== h) el.height = h;
    const ctx = el.getContext('2d')!;
    const f = frameFor(image, pane, view);
    ctx.setTransform(w / pane.width, 0, 0, h / pane.height, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, pane.width, pane.height);
    ctx.imageSmoothingEnabled = f.scale < 2;
    ctx.drawImage(image.bitmap, f.x, f.y, f.width, f.height);
    // White at the original opacity over black yields the grayscale alpha view.
    if (mask) {
      ctx.globalCompositeOperation = 'source-in';
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, pane.width, pane.height);
      ctx.globalCompositeOperation = 'destination-over';
      ctx.fillStyle = '#000';
      ctx.fillRect(f.x, f.y, f.width, f.height);
    }
  }, [image, mask, pane, view]);

  function center() {
    return { x: (pane.width / 2 - frame.x) / frame.width, y: (pane.height / 2 - frame.y) / frame.height };
  }
  function pick(point: Point) {
    sample(point);
    onExplore?.('inspect');
  }
  function zoom(factor: number) {
    const z = clamp(view.zoom * factor, 1, 16);
    // Keep the picked pixel in focus unless the user has panned past it.
    const anchor =
      pixel && mark && mark.left >= 0 && mark.left < pane.width && mark.top >= 0 && mark.top < pane.height
        ? { x: (pixel.x + 0.5) / width, y: (pixel.y + 0.5) / height }
        : center();
    set({ ...anchor, zoom: z });
  }
  function move(e: PointerEvent<HTMLCanvasElement>) {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const dx = e.clientX - d.x,
      dy = e.clientY - d.y;
    if (Math.hypot(dx, dy) > 4) d.moved = true;
    if (d.moved && view.zoom > 1)
      set({ ...d.start, x: d.start.x - dx / frame.width, y: d.start.y - dy / frame.height });
  }
  const hint = mask ? '黑色全透明，白色不透明，灰色部分透明。' : '点图取样，放大后拖动查看边缘。';
  return (
    <>
      <div className="ap-panel">
        <div
          className="ap-back"
          data-bg={background}
          style={{ left: frame.x, top: frame.y, width: frame.width, height: frame.height }}
        />
        <canvas
          ref={canvas}
          role="img"
          aria-label="透明度取样，按回车取中心点，方向键逐像素移动"
          tabIndex={0}
          data-zoomed={view.zoom > 1}
          onPointerDown={(e) => {
            if (!e.isPrimary || e.button !== 0) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            drag.current = {
              x: e.clientX,
              y: e.clientY,
              id: e.pointerId,
              moved: false,
              start: { ...center(), zoom: view.zoom },
            };
          }}
          onPointerMove={move}
          onLostPointerCapture={() => (drag.current = undefined)}
          onPointerUp={(e) => {
            const d = drag.current;
            if (!d || d.id !== e.pointerId) return;
            move(e);
            drag.current = undefined;
            if (d.moved) return;
            const r = e.currentTarget.getBoundingClientRect();
            const point = sampleAt(frame, {
              x: ((e.clientX - r.left) * pane.width) / r.width,
              y: ((e.clientY - r.top) * pane.height) / r.height,
            });
            if (point) pick(point);
            else sample(null);
          }}
          onKeyDown={(e) => {
            if (e.altKey || e.metaKey || e.ctrlKey) return;
            if (e.key === '0') return set(fit);
            if (e.key === '+' || e.key === '=') return zoom(2);
            if (e.key === '-') return zoom(0.5);
            if (e.key === 'Escape') return sample(null);
            if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Enter', ' '].includes(e.key)) return;
            e.preventDefault();
            const a = center(),
              delta = e.shiftKey ? 10 : 1;
            const p =
              pixel && e.key.startsWith('Arrow')
                ? pixel
                : { x: Math.floor(a.x * width), y: Math.floor(a.y * height) };
            const x = clamp(
              p.x + delta * (e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0),
              0,
              width - 1,
            );
            const y = clamp(
              p.y + delta * (e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0),
              0,
              height - 1,
            );
            pick({ x, y });
            if (view.zoom > 1) set({ x: (x + 0.5) / width, y: (y + 0.5) / height, zoom: view.zoom });
          }}
        />
        {mark && <span className="ap-target" style={mark} />}
      </div>
      <div className="ap-tools">
        <div role="group" aria-label="预览底色">
          {backgrounds.map(([color, title]) => (
            <button
              key={color}
              type="button"
              title={title}
              aria-label={title + '底色'}
              aria-pressed={!mask && background === color}
              onClick={() => {
                if (mask || background !== color) onExplore?.('background');
                paint(color);
                showAlpha(false);
              }}
            >
              <span data-bg={color}>{!mask && background === color && <Check size={15} />}</span>
            </button>
          ))}
          <button
            className="ap-alpha"
            type="button"
            aria-pressed={mask}
            aria-label="查看 Alpha 通道"
            title="查看 Alpha 通道"
            onClick={() => {
              showAlpha(!mask);
              if (!mask) onExplore?.('inspect');
            }}
          >
            <Contrast size={15} />
            Alpha
          </button>
        </div>
        <div role="group" aria-label="检查图缩放">
          <button type="button" aria-label="缩小检查图" disabled={view.zoom <= 1} onClick={() => zoom(0.5)}>
            <Minus size={16} />
          </button>
          <button
            type="button"
            aria-label="复位检查图"
            title="复位"
            onClick={() => {
              set(fit);
              sample(null);
            }}
          >
            {view.zoom === 1 ? '适应' : view.zoom + '×'}
            <RotateCcw size={13} />
          </button>
          <button type="button" aria-label="放大检查图" disabled={view.zoom >= 16} onClick={() => zoom(2)}>
            <Plus size={16} />
          </button>
        </div>
      </div>
      <div className="ap-read" role="status">
        <Crosshair size={14} />
        {pixel ? (
          <>
            <span>
              X {pixel.x} · Y {pixel.y}
            </span>
            <strong>Alpha {opacity}/255</strong>
            <span>透明度 {percentage(255 - opacity, 255)}</span>
          </>
        ) : (
          hint
        )}
      </div>
      {pixel && mask && <div className="ap-hint">{hint}</div>}
      <Stats image={image} />
    </>
  );
}

const Stats = memo(function Stats({ image }: { image: Picture }) {
  const { transparent, partial, opaque, total, bounds } = image;
  const counts = [
    ['全透明', transparent],
    ['部分透明', partial],
    ['不透明', opaque],
  ] as const;
  const note = !bounds
    ? '整张图完全透明。请检查导出时图层是否可见。'
    : opaque === total
      ? '整张图都不透明。若看到棋盘格，它已是图片的一部分。'
      : !transparent
        ? '有部分透明的像素，但没有全透明的区域。'
        : '部分透明也包括接近不透明的像素。换深浅底色，再看边缘。';
  return (
    <>
      <div className="ap-stats" role="group" aria-label="整图像素占比">
        {counts.map(([label, n]) => (
          <div key={label}>
            <span>{label}</span>
            <strong>{percentage(n, total)}</strong>
          </div>
        ))}
      </div>
      <div className="ap-hint">{note}</div>
      <details className="ap-details">
        <summary>
          {bounds ? '非零 Alpha 范围 ' + bounds.width + ' × ' + bounds.height + ' px' : '无可见像素'} ·
          统计详情
        </summary>
        {bounds && (
          <p>
            完全透明的留白（像素）　上 {bounds.top}　右 {bounds.right}　下 {bounds.bottom}　左 {bounds.left}
          </p>
        )}
        <p>
          按浏览器解码的 8 位 Alpha 统计。0 全透明，255 不透明。范围包含所有大于 0
          的像素，触边不一定表示主体被裁切。
        </p>
        <p>{counts.map(([label, n]) => label + ' ' + n.toLocaleString('zh-CN')).join(' · ')} 像素</p>
      </details>
    </>
  );
});
