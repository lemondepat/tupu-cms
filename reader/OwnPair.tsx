import { useLayoutEffect, useRef, useState } from 'react';
import { ArrowLeft, Check, ChevronsLeftRight, Download, ImagePlus, RotateCcw, X, ZoomIn } from 'lucide-react';
import { usePicture, type Picture, limit } from './local-picture';
import './own-pair.css';

function Slot({ letter, slot }: { letter: string; slot: ReturnType<typeof usePicture> }) {
  const input = useRef<HTMLInputElement>(null);
  const thumb = useRef<HTMLCanvasElement>(null);
  const { picture, busy, error, choose } = slot;
  useLayoutEffect(() => {
    const ctx = thumb.current?.getContext('2d');
    if (!ctx || !picture) return;
    const { image } = picture;
    const ratio = 96 / Math.max(image.width, image.height);
    const w = ratio * image.width,
      h = ratio * image.height;
    ctx.clearRect(0, 0, 96, 96);
    ctx.drawImage(image, (96 - w) / 2, (96 - h) / 2, w, h);
  }, [picture]);

  return (
    <div className="op-slot" data-filled={!!picture} aria-busy={busy}>
      <input
        type="file"
        accept=".png,.jpg,.jpeg,image/png,image/jpeg"
        hidden
        ref={input}
        aria-label={`${letter} 稿文件`}
        onChange={e => {
          const file = e.currentTarget.files?.[0];
          e.currentTarget.value = '';
          if (file) void choose(file);
        }}
      />
      <button
        className="op-open"
        type="button"
        onClick={() => input.current?.click()}
        aria-label={`${picture ? '替换' : '选择'} ${letter} 稿`}
      >
        {picture ? <canvas width={96} height={96} ref={thumb} aria-hidden /> : <ImagePlus size={22} />}
        <span>
          <strong>{letter} 稿</strong> · {busy ? '读取中…' : picture ? '换图' : '选择图片'}
        </span>
      </button>
      {(picture || busy) && (
        <button type="button" className="op-remove" aria-label={`移除 ${letter} 稿`} onClick={slot.clear}>
          <X size={16} />
        </button>
      )}
      {picture && (
        <div className="op-info">
          <bdi title={picture.file.name}>{picture.file.name}</bdi>
          <span>
            {picture.image.width} × {picture.image.height} px
          </span>
          <span>
            {picture.file.type === 'image/png' ? 'PNG' : 'JPEG'} ·{' '}
            {new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 1 }).format(picture.file.size / 1024)}{' '}
            KiB
          </span>
        </div>
      )}
      {error && (
        <p role="alert">
          {letter} 稿{picture ? '换图失败，已保留原图。' : '读取失败。'}
          {error}
        </p>
      )}
    </div>
  );
}

const center = { x: 0, y: 0 };
const clamp = (n: number) => Math.max(-1, Math.min(n, 1));

function Review({ a, b, busy }: { a: Picture; b: Picture; busy: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [wipe, setWipe] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [line, setLine] = useState(50);
  const [pan, setPan] = useState(center);
  const [winner, setWinner] = useState<'A' | 'B'>();
  const drag = useRef<{ id: number; split: boolean; x: number; y: number; pan: typeof center }>();
  const selected = winner === 'A' ? a : b;

  const [viewport, setViewport] = useState({ w: 0, h: 0 });
  const ratio = Math.max(a.image.height / a.image.width, b.image.height / b.image.width);

  useLayoutEffect(() => {
    const el = canvas.current!;
    function resize() {
      if (!el.clientWidth || !el.clientHeight) return;
      const scale = Math.min(window.devicePixelRatio, 2);
      const w = Math.round(el.clientWidth * scale),
        h = Math.round(el.clientHeight * scale);
      if (el.width !== w || el.height !== h) setViewport({ w, h });
    }
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useLayoutEffect(() => {
    const ctx = canvas.current!.getContext('2d');
    const { w, h } = viewport;
    if (!ctx || !w || !h) return;
    ctx.clearRect(0, 0, w, h);
    const slot = wipe ? w : w / 2;
    const edge = Math.round(w * (wipe ? line / 100 : 0.5));
    // Clip both originals independently so transparent pixels never reveal the other image.
    for (const [i, { image }] of [a, b].entries()) {
      const fit = zoom * Math.min(slot / image.width, h / image.height);
      const width = image.width * fit,
        height = image.height * fit;
      const left = !wipe && i ? slot : 0;
      ctx.save();
      ctx.beginPath();
      ctx.rect(i ? edge : 0, 0, i ? w - edge : edge, h);
      ctx.clip();
      ctx.drawImage(
        image,
        left + (slot - width) / 2 + (pan.x * Math.max(0, width - slot)) / 2,
        (h - height) / 2 + (pan.y * Math.max(0, height - h)) / 2,
        width,
        height,
      );
      ctx.restore();
    }
  }, [a, b, pan, wipe, line, zoom, viewport]);

  function move(e: React.PointerEvent<HTMLCanvasElement>) {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const r = e.currentTarget.getBoundingClientRect();
    if (d.split) {
      setLine(Math.max(0, Math.min(100, Math.round((100 * (e.clientX - r.left)) / r.width))));
    } else if (zoom > 1) {
      const dx = (e.clientX - d.x) / (r.width * (wipe ? 1 : 0.5));
      const dy = (e.clientY - d.y) / r.height;
      setPan({ x: clamp(d.pan.x + (2 * dx) / (zoom - 1)), y: clamp(d.pan.y + (2 * dy) / (zoom - 1)) });
    }
  }

  function download() {
    if (!winner || busy) return;
    const anchor = document.createElement('a');
    const url = URL.createObjectURL(selected.file);
    anchor.href = url;
    anchor.download = `${winner}-${selected.file.name}`;
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <div className="op-review">
      <div className="op-toolbar">
        <div className="op-modes">
          <button type="button" aria-pressed={!wipe} onClick={() => setWipe(false)}>
            并排看
          </button>
          <button type="button" aria-pressed={wipe} onClick={() => setWipe(true)}>
            左右刮开
          </button>
        </div>
        <label className="op-zoom">
          <ZoomIn size={16} />
          <input
            aria-label="同步放大"
            type="range"
            min={1}
            max={8}
            step={0.25}
            value={zoom}
            onChange={e => {
              const z = e.currentTarget.valueAsNumber;
              setZoom(z);
              if (z === 1) setPan(center);
            }}
          />
          <output>{zoom}×</output>
        </label>
        <button
          className="op-reset"
          type="button"
          onClick={() => {
            setPan(center);
            setLine(50);
            setZoom(1);
          }}
        >
          <RotateCcw size={14} />
          复位
        </button>
      </div>
      <div className="op-view">
        <canvas
          ref={canvas}
          width={viewport.w}
          height={viewport.h}
          className="op-stage"
          aria-label="左侧 A 稿，右侧 B 稿。放大后可用方向键平移。"
          tabIndex={zoom > 1 ? 0 : -1}
          style={{
            height: `clamp(155px, ${ratio * (wipe ? 100 : 50)}cqi, min(56vh, 480px))`,
            touchAction: zoom > 1 ? 'none' : wipe ? 'pan-y' : 'auto',
            cursor: zoom > 1 ? 'grab' : wipe ? 'ew-resize' : 'default',
          }}
          onKeyDown={e => {
            if (zoom === 1 || !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) return;
            e.preventDefault();
            setPan({
              x: clamp(pan.x + (e.key === 'ArrowLeft' ? -0.2 : e.key === 'ArrowRight' ? 0.2 : 0)),
              y: clamp(pan.y + (e.key === 'ArrowUp' ? -0.2 : e.key === 'ArrowDown' ? 0.2 : 0)),
            });
          }}
          onPointerDown={e => {
            if (e.button !== 0 || !e.isPrimary || (!wipe && zoom === 1)) return;
            const r = e.currentTarget.getBoundingClientRect();
            const split = wipe && (zoom === 1 || Math.abs(e.clientX - r.left - (r.width * line) / 100) < 24);
            e.currentTarget.setPointerCapture(e.pointerId);
            drag.current = { id: e.pointerId, split, x: e.clientX, y: e.clientY, pan };
            move(e);
          }}
          onPointerMove={move}
          onLostPointerCapture={() => {
            drag.current = undefined;
          }}
        />
        <span className="op-edge" style={{ left: `${wipe ? line : 50}%` }}>
          {wipe && <ChevronsLeftRight size={15} />}
        </span>
        {(!wipe || line > 10) && <b>A</b>}
        {(!wipe || line < 90) && <b className="op-right">B</b>}
      </div>
      {wipe && (
        <label className="op-line">
          A
          <input
            type="range"
            min={0}
            max={100}
            value={line}
            aria-label="对比分界"
            aria-valuetext={`A 稿显示 ${line}%，B 稿显示 ${100 - line}%`}
            onChange={e => setLine(e.currentTarget.valueAsNumber)}
          />
          B
        </label>
      )}
      <p>
        {a.image.width * b.image.height !== b.image.width * a.image.height ? '比例不同，各自居中适配。' : ''}
        {wipe ? '拖动分界线，核对轮廓与留白。' : '先看构图，再同步放大检查细节。'}
        {zoom > 1 && '拖动画面或用方向键平移。'}
      </p>
      <div className="op-decision">
        {(['A', 'B'] as const).map(id => (
          <button
            key={id}
            type="button"
            aria-pressed={winner === id}
            disabled={busy}
            onClick={() => setWinner(id)}
          >
            {winner === id && <Check size={15} />}选 {id} 稿
          </button>
        ))}
        <button className="button main" type="button" disabled={!winner || busy} onClick={download}>
          <Download size={15} />
          {winner ? `下载 ${winner} 稿原件` : '下载原件'}
        </button>
      </div>
      <p>原件保留拍摄时间、位置等已有元数据，分享前请检查。</p>
    </div>
  );
}

export function OwnPair({ leave }: { leave: () => void }) {
  const a = usePicture(),
    b = usePicture();
  return (
    <section className="own-pair" aria-label="本机选稿">
      <div className="op-head">
        <button type="button" onClick={leave}>
          <ArrowLeft size={15} />
          返回示例
        </button>
        <strong>本机选稿</strong>
        <button
          type="button"
          disabled={![a, b].some(s => s.picture || s.busy || s.error)}
          onClick={() => {
            a.clear();
            b.clear();
          }}
        >
          清空
        </button>
      </div>
      <p>图片只在本页比较，不会上传。切换示范时保留，刷新或离开本页后清空。</p>
      <div className="op-slots">
        <Slot letter="A" slot={a} />
        <Slot letter="B" slot={b} />
      </div>
      {a.picture && b.picture ? (
        <Review
          key={`${a.picture.revision}-${b.picture.revision}`}
          a={a.picture}
          b={b.picture}
          busy={a.busy || b.busy}
        />
      ) : (
        <p>选两张静态 PNG 或 JPEG，文件可同名。{limit}</p>
      )}
    </section>
  );
}
