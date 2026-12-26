import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Download, ImagePlus, RotateCcw, ZoomIn, X } from 'lucide-react';
import { photos, type Version } from './asset-course';
import { usePicture } from './local-picture';

const palettes = [
  { name: '燕麦纸', paper: '#f8edd4', ink: '#462610', accent: '#b8421a' },
  { name: '松针绿', paper: '#16382f', ink: '#fcf2d1', accent: '#ffc673' },
  { name: '赤陶红', paper: '#8c301e', ink: '#fff1ca', accent: '#ffcd86' },
];
type Settings = { title: string; line: string; offset: number; tone: number };
const initial: Settings = { title: '木窗猫咖', line: '周末一起去看猫', offset: 58, tone: 0 };
type Photo = HTMLImageElement | ImageBitmap;
function size(img: Photo) {
  const w = 'naturalWidth' in img ? img.naturalWidth : img.width;
  const h = 'naturalHeight' in img ? img.naturalHeight : img.height;
  return { w, h, vertical: w * 908 < h * 952, small: w < 952 || h < 908 };
}
function draw(ctx: CanvasRenderingContext2D, img: Photo, version: Version | 'own', s: Settings) {
  const own = version === 'own';
  const stamp = own ? '周末' : photos[version].name;
  const { ink, paper, accent } = palettes[s.tone];
  ctx.fillStyle = paper;
  ctx.fillRect(0, 0, 1080, 1440);
  ctx.textBaseline = 'alphabetic';
  function fit(text: string, size: number, max: number, x: number, y: number, bold = false) {
    const face = bold ? '600 ' : '450 ';
    ctx.font = face + size + 'px "Songti SC","Noto Serif SC",serif';
    const width = ctx.measureText(text).width;
    if (width > max)
      ctx.font = face + Math.floor((size * max) / width) + 'px "Songti SC","Noto Serif SC",serif';
    ctx.fillText(text, x, y);
  }
  function rule(x: number, y: number, end: number) {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(end, y);
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  function sun(x: number, y: number, r: number) {
    ctx.save();
    ctx.translate(x, y);
    ctx.lineWidth = 4;
    ctx.strokeStyle = accent;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.52, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < 16; i++) {
      ctx.rotate(Math.PI / 8);
      ctx.beginPath();
      ctx.moveTo(0, r * 0.69);
      ctx.lineTo(0, i % 2 ? r * 0.9 : r);
      ctx.stroke();
    }
    ctx.restore();
  }
  ctx.strokeStyle = ink;
  ctx.fillStyle = ink;
  ctx.font = '600 24px system-ui';
  ctx.textAlign = 'left';
  ctx.fillText(own ? 'OPEN   /   DAY' : 'CAT   /   CAFÉ', 64, 78);
  ctx.textAlign = 'right';
  ctx.fillText('W E E K E N D', 1016, 78);
  rule(64, 109, 1016);
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(64, 1072);
  ctx.lineTo(64, 640);
  ctx.arc(540, 640, 476, Math.PI, 2 * Math.PI);
  ctx.lineTo(1016, 1072);
  ctx.closePath();
  ctx.clip();
  const w = 952,
    h = 908;
  const { w: iw, h: ih } = size(img);
  const scale = Math.max(w / iw, h / ih);
  ctx.drawImage(
    img,
    64 - ((iw * scale - w) * s.offset) / 100,
    164 - ((ih * scale - h) * s.offset) / 100,
    iw * scale,
    ih * scale,
  );
  ctx.restore();
  sun(121, 222, 49);
  ctx.save();
  ctx.translate(962, 215);
  ctx.rotate(Math.PI / 18);
  ctx.strokeStyle = accent;
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.ellipse(0, 0, 44, 62, 0, 0, Math.PI * 2);
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.textAlign = 'center';
  fit(stamp[0], 33, 39, 0, -4, true);
  fit(stamp[1], 33, 39, 0, 34, true);
  ctx.restore();
  ctx.textAlign = 'left';
  ctx.fillStyle = ink;
  fit(s.title.trim(), 150, 950, 60, 1263, true);
  rule(64, 1303, 1016);
  fit(s.line.trim(), 46, 745, 65, 1380);
  ctx.textAlign = 'right';
  ctx.font = 'italic 43px Georgia,serif';
  ctx.fillStyle = accent;
  ctx.fillText(own ? 'Welcome' : version === 'day' ? 'Afternoon' : 'Sunset', 1016, 1380);
}
function PosterProof({ source, close }: { source: HTMLCanvasElement; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const copy = useRef<HTMLCanvasElement>(null);
  const viewport = useRef<HTMLDivElement>(null);
  const [area, view] = useState<'all' | 'frame' | 'words'>('all');
  useLayoutEffect(() => {
    const d = dialog.current!;
    const ctx = copy.current!.getContext('2d');
    ctx?.drawImage(source, 0, 0);
    d.showModal();
    const dismiss = () => d.close();
    window.addEventListener('pagehide', dismiss);
    return () => {
      window.removeEventListener('pagehide', dismiss);
      d.close();
      ctx?.clearRect(0, 0, 1080, 1440);
    };
  }, [source]);
  useLayoutEffect(() => {
    const v = viewport.current!;
    v.scrollLeft = area === 'frame' ? (v.scrollWidth - v.clientWidth) / 2 : 0;
    v.scrollTop =
      area === 'words' ? v.scrollHeight : area === 'frame' ? Math.max(0, 600 - v.clientHeight / 2) : 0;
  }, [area]);
  return (
    <dialog
      className="ac-proof"
      ref={dialog}
      aria-label="校对周末海报"
      onClose={close}
      onClick={(e) => {
        if (e.target === e.currentTarget) dialog.current?.close();
      }}
    >
      <div>
        <header>
          <strong>校对周末海报</strong>
          <button aria-label="关闭校对" onClick={() => dialog.current?.close()}>
            <X size={19} />
          </button>
        </header>
        <div role="group" aria-label="检查位置">
          <button aria-pressed={area === 'all'} onClick={() => view('all')}>
            整张看
          </button>
          <button aria-pressed={area === 'frame'} onClick={() => view('frame')}>
            看取景
          </button>
          <button aria-pressed={area === 'words'} onClick={() => view('words')}>
            查文字
          </button>
        </div>
        <div
          className="ac-inspect"
          ref={viewport}
          data-fit={area === 'all'}
          role="region"
          aria-label="海报校样"
          tabIndex={0}
        >
          <canvas ref={copy} width={1080} height={1440} aria-label="海报预览副本" />
        </div>
        <small role="status">
          {area === 'all'
            ? '1080 × 1440 · 先看清店名，再看主体有没有被切掉。'
            : area === 'frame'
              ? '原尺寸 · 滚动检查拱窗边缘和主体。'
              : '原尺寸 · 滚动核对店名、短句和右下角的小字。'}
        </small>
      </div>
    </dialog>
  );
}

export function AssetPoster({ version }: { version: Version }) {
  const [settings, update] = useState(initial);
  const [proof, inspect] = useState(false);
  const [image, load] = useState<HTMLImageElement>();
  const [failed, fail] = useState(false);
  const [attempt, retry] = useState(0);
  const [notice, say] = useState('');
  const canvas = useRef<HTMLCanvasElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const { picture, clear, choose, busy, error } = usePicture();
  const selected = picture?.image || (image?.getAttribute('src') === photos[version].src ? image : undefined);
  const frame = selected && size(selected);
  const good = !!settings.title.trim() && !!settings.line.trim();
  const ready = !!selected;
  const focus = useRef<number>();
  useLayoutEffect(() => {
    if (focus.current !== picture?.revision) {
      focus.current = picture?.revision;
      update((s) => ({ ...s, offset: picture ? 50 : initial.offset }));
      say('');
    }
  }, [picture]);
  useLayoutEffect(() => {
    clear();
  }, [version, clear]);
  useEffect(() => {
    let current = true;
    load(undefined);
    fail(false);
    say('');
    const photo = new Image();
    photo.onload = () => {
      if (current) load(photo);
    };
    photo.onerror = () => {
      if (current) fail(true);
    };
    photo.src = photos[version].src;
    return () => {
      current = false;
    };
  }, [version, attempt]);
  useLayoutEffect(() => {
    const ctx = canvas.current?.getContext('2d');
    if (!ctx) return;
    if (selected) draw(ctx, selected, picture ? 'own' : version, settings);
    else ctx.clearRect(0, 0, 1080, 1440);
  }, [selected, picture, version, settings]);
  function edit(change: Partial<Settings>) {
    update({ ...settings, ...change });
    say('');
  }
  function download() {
    if (!ready || !good || busy) return;
    canvas.current?.toBlob((blob) => {
      if (!blob) {
        say('暂时无法导出，请再试一次。');
        return;
      }
      const a = document.createElement('a');
      const url = URL.createObjectURL(blob);
      a.href = url;
      a.download = (picture ? '周末海报' : '猫咖-' + photos[version].name) + '-1080x1440.png';
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
      say('已发起下载，请打开 PNG 检查文字和取景。');
    }, 'image/png');
  }
  return (
    <div className="rv-layout ac-poster">
      <div className="rv-frame">
        <div className="ac-print">
          {ready ? null : failed ? (
            <button className="button subtle" onClick={() => retry((n) => n + 1)}>
              重新载入照片
            </button>
          ) : (
            <span>正在读取随课图…</span>
          )}
          <canvas
            hidden={!ready}
            ref={canvas}
            aria-label={picture ? '本机照片海报预览' : photos[version].name + '猫咖海报预览'}
            width={1080}
            height={1440}
          />
        </div>
      </div>
      <aside className="rv-coach">
        <div className="rv-row">
          <strong>交一张周末海报</strong>
          <small>3:4 · PNG</small>
        </div>
        <p>
          {picture
            ? '试试用自己的照片做一张周末邀约。换上你的店名和短句，注意拱窗上方的留白。'
            : '这是课堂附送的排版练习。用' + photos[version].name + '的照片，给猫耳和窗框留出空间。'}
        </p>
        <div className="ac-own" aria-busy={busy}>
          <input
            type="file"
            accept=".jpg,.jpeg,.png,image/jpeg,image/png"
            ref={input}
            hidden
            aria-label="本机海报照片"
            onChange={(e) => {
              const file = e.currentTarget.files?.[0];
              e.currentTarget.value = '';
              if (file) {
                say('');
                void choose(file);
              }
            }}
          />
          <button className="rv-link" onClick={() => input.current?.click()}>
            <ImagePlus size={15} />
            {picture ? '换一张照片' : '用自己的照片'}
          </button>
          {(picture || busy || error) && (
            <button className="rv-link" onClick={clear}>
              用随课图
            </button>
          )}
          <small>PNG 或 JPG，最多 16 MiB。只在本页处理，不上传。</small>
          <div role="status">
            {busy
              ? '正在读取照片…'
              : error
                ? error + ' 预览未替换。'
                : picture && frame
                  ? frame.w +
                    ' × ' +
                    frame.h +
                    (frame.small ? ' · 原图较小，放大后可能模糊。' : ' · 清晰度请以下载后的图片为准。')
                  : ''}
          </div>
        </div>
        <label>
          店名
          <input maxLength={9} value={settings.title} onChange={(e) => edit({ title: e.target.value })} />
        </label>
        <label>
          海报短句
          <input maxLength={16} value={settings.line} onChange={(e) => edit({ line: e.target.value })} />
        </label>
        <div className="ac-swatches" role="group" aria-label="纸张颜色">
          {palettes.map((item, i) => (
            <button key={item.name} aria-pressed={i === settings.tone} onClick={() => edit({ tone: i })}>
              <span style={{ background: item.paper }} />
              {item.name}
            </button>
          ))}
        </div>
        <label>
          {frame?.vertical ? '上下取景' : '左右取景'}
          <input
            type="range"
            min={0}
            max={100}
            value={settings.offset}
            onChange={(e) => edit({ offset: Number(e.target.value) })}
          />
        </label>
        <button className="rv-link ac-check" disabled={!ready || busy} onClick={() => inspect(true)}>
          <ZoomIn size={16} />
          放大校对
        </button>
        <button className="button main" disabled={!ready || !good || busy} onClick={download}>
          <Download size={16} />
          下载 1080 × 1440
        </button>
        <div role="status" className="ac-note">
          {!good ? '先填好店名和短句。' : notice || '仅在本页排版。离开前请下载，刷新会丢失改动。'}
        </div>
        <button
          className="rv-link"
          onClick={() => {
            clear();
            edit(initial);
          }}
        >
          <RotateCcw size={15} />
          恢复示例
        </button>
      </aside>
      {proof && ready && canvas.current && (
        <PosterProof source={canvas.current} close={() => inspect(false)} />
      )}
    </div>
  );
}
