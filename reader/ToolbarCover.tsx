import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Crop, Download, Image, MousePointer2 } from 'lucide-react';
import { centerCup, cropCheck, squareSize, toolbarClip, toolbarFrame } from './toolbar-model';
import { extractVideoFrames } from './extract-video-frames';

export function ToolbarExample({ start, finish }: { start: () => void; finish: () => void }) {
  return (
    <div className="tp-box tp-grid tb-example">
      <div className="tb-compare">
        <figure>
          <img src={toolbarFrame} alt="默认取景下，咖啡杯偏向右侧" />
          <figcaption>
            <MousePointer2 size={15} />
            方框居中
          </figcaption>
        </figure>
        <ArrowRight className="tb-between" size={19} />
        <figure>
          <img src="/learn/kits/toolbar-cover.png" alt="取景框向右移动后，杯口落在方图中央" />
          <figcaption>
            <Crop size={15} />
            右移 130 像素
          </figcaption>
        </figure>
      </div>
      <strong>菜单明早就要上线。裁剪按钮去哪了？</strong>
      <p>
        从短片里提取尾帧，把方框往右移，给杯柄多留一点木桌。先在台灯图上收起裁剪，再换到拉花图把它找回来。
      </p>
      <div className="tp-row">
        <button className="tp-btn tp-main" onClick={start}>
          整理图片顶栏 <ArrowRight size={15} />
        </button>
        <button className="tp-btn" onClick={finish}>
          直接做封面
        </button>
      </div>
    </div>
  );
}

export type Still = { src: string; time?: number };
export function GrabFrame({ got }: { got: (image: Still) => void }) {
  const [busy, loading] = useState(false),
    [error, fail] = useState(false);
  const job = useRef<AbortController>();
  useEffect(() => () => job.current?.abort(), []);
  async function grab() {
    if (job.current) return;
    const task = new AbortController();
    job.current = task;
    loading(true);
    fail(false);
    try {
      const [hit] = await extractVideoFrames(toolbarClip, 'last', 'png', task.signal, () => {});
      if (!task.signal.aborted) got({ time: hit.time, src: URL.createObjectURL(hit.blob) });
    } catch {
      if (!task.signal.aborted) fail(true);
    } finally {
      job.current = undefined;
      if (!task.signal.aborted) loading(false);
    }
  }
  return (
    <div className="tp-grid tb-sheet">
      <strong>提取帧</strong>
      <p>要最后一刻成形的心形拉花。本次取尾帧，保留原片大小。</p>
      <div className="tp-row">
        <span className="tp-tag">尾帧</span>
        <span className="tp-tag">PNG</span>
      </div>
      <button className="tp-btn tp-main" disabled={busy} onClick={grab}>
        {busy ? '正在提取尾帧…' : '提取到画布'}
      </button>
      {error && <p role="alert">浏览器没有读到视频。重试或直接用本课已提取的尾帧。</p>}
      <button className="tp-btn" disabled={busy} onClick={() => got({ src: toolbarFrame })}>
        使用预存尾帧
      </button>
    </div>
  );
}

export function CoverCrop({
  src,
  left,
  set,
  downloaded,
  done,
  restore,
}: {
  src: string;
  left: number;
  set: (x: number) => void;
  downloaded: boolean;
  done: () => void;
  restore?: () => void;
}) {
  const drag = useRef<{ pointer: number; offset: number }>();
  const canvas = useRef<HTMLCanvasElement>(null);
  const [ready, drawn] = useState(false),
    [failed, fail] = useState(false),
    [retry, attempt] = useState(0);
  const raw = useRef<HTMLImageElement>();
  useEffect(() => {
    let alive = true;
    const im = new window.Image();
    drawn(false);
    fail(false);
    im.onload = () => {
      if (!alive) return;
      if (im.naturalWidth !== 1280 || im.naturalHeight !== squareSize) {
        fail(true);
        return;
      }
      raw.current = im;
      drawn(true);
    };
    im.onerror = () => {
      if (alive) fail(true);
    };
    im.src = src;
    return () => {
      alive = false;
      raw.current = undefined;
    };
  }, [src, retry]);
  useEffect(() => {
    if (!ready || !raw.current) return;
    const ctx = canvas.current?.getContext('2d');
    if (!ctx) {
      fail(true);
      return;
    }
    ctx.drawImage(raw.current, left, 0, squareSize, squareSize, 0, 0, squareSize, squareSize);
  }, [ready, left]);
  function download() {
    if (!canvas.current || failed || !ready) return;
    try {
      const a = document.createElement('a');
      a.download = '拉花菜单-' + left + '-720x720.png';
      a.href = canvas.current.toDataURL('image/png');
      a.click();
      done();
    } catch {
      fail(true);
    }
  }
  return (
    <div className="tp-grid tb-crop" aria-label="裁剪封面">
      <div className="tp-row tp-sides">
        <strong>裁剪 · 整张图片</strong>
        <span className="tp-tag">1:1　720 × 720</span>
      </div>
      <div className="tb-pair">
        <div className="tp-grid">
          <div
            className="tb-rect"
            onPointerDown={(e) => {
              if (!e.isPrimary || e.button !== 0) return;
              const box = e.currentTarget.getBoundingClientRect();
              const pos = (1280 * (e.clientX - box.left)) / box.width;
              const hit = pos >= left && pos <= left + squareSize;
              drag.current = { pointer: e.pointerId, offset: hit ? pos - left : squareSize / 2 };
              e.currentTarget.setPointerCapture(e.pointerId);
              if (!hit) set(Math.max(0, Math.min(560, Math.round(pos - squareSize / 2))));
            }}
            onPointerMove={(e) => {
              const handle = drag.current;
              if (handle?.pointer !== e.pointerId) return;
              const box = e.currentTarget.getBoundingClientRect();
              set(
                Math.max(
                  0,
                  Math.min(560, Math.round((1280 * (e.clientX - box.left)) / box.width - handle.offset)),
                ),
              );
            }}
            onLostPointerCapture={() => {
              drag.current = undefined;
            }}
          >
            <img src={src} alt="拉花尾帧原片" />
            <i style={{ left: left / 12.8 + '%' }} />
          </div>
          <label>
            横向拖动白框 <output>{left} px</output>
            <input
              type="range"
              min="0"
              max="560"
              step="1"
              value={left}
              aria-label="方框左边距"
              onChange={(e) => set(Number(e.currentTarget.value))}
            />
          </label>
          <div className="tp-row">
            <button className="tp-btn" onClick={() => set(280)}>
              画面居中
            </button>
            <button className="tp-btn" onClick={() => set(centerCup)}>
              对准杯口
            </button>
          </div>
        </div>
        <canvas width={squareSize} height={squareSize} ref={canvas} role="img" aria-label="拉花方图预览" />
      </div>
      {failed ? (
        <div role="alert">
          没有读到完整尾帧。
          <button className="tp-btn" onClick={() => attempt((n) => n + 1)}>
            重新载入
          </button>
        </div>
      ) : (
        <p>{cropCheck(left)}</p>
      )}
      <div className="tp-row tp-sides">
        <button className="tp-btn tp-main" disabled={!ready || failed} onClick={download}>
          <Download size={15} />
          下载方图 PNG
        </button>
        <a className="tp-btn" href={src} download="拉花尾帧-1280x720.png">
          <Image size={15} />
          下载横图
        </a>
      </div>
      {downloaded && (
        <div className="tp-grid">
          <p role="status">打开下载的方图，检查杯柄。要同时交付原图，再点「下载横图」。</p>
          {restore && (
            <button className="tp-btn" onClick={restore}>
              回自定义工具栏，恢复默认 <ArrowRight size={15} />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
