import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Download, RotateCcw } from 'lucide-react';
import { scenes, currentLine, oldLine } from './recovery';

const options = ['并排看', '推荐落日', '推荐午后'];
const lines = [
  '先读文案，再看哪束光更像店里的周末。',
  '落日光暖，适合邀请读者下班后坐一坐。',
  '午后的绿意更清爽，和周末慢下来的气氛更配。',
];
const artwork = [scenes.sunset, scenes.noon];
function paint(ctx: CanvasRenderingContext2D, images: HTMLImageElement[], pick: number, caption: string) {
  const dark = '#193e34',
    accent = '#d0582b',
    paper = '#fbf5e9';
  const text = (
    t: string,
    x: number,
    y: number,
    size: number,
    color = dark,
    bold = false,
    serif = false,
    max = 1500,
  ) => {
    ctx.fillStyle = color;
    ctx.font =
      (bold ? '600 ' : '400 ') +
      size +
      'px ' +
      (serif ? '"Songti SC","Noto Serif SC",serif' : 'system-ui,sans-serif');
    ctx.fillText(t, x, y, max);
  };
  const box = (x: number, y: number, w: number, h: number, fill: string) => {
    ctx.fillStyle = fill;
    ctx.fillRect(x, y, w, h);
  };
  box(0, 0, 1680, 1260, paper);
  box(70, 74, 28, 28, accent);
  text('CAT CAFÉ    /    WEEKEND', 123, 99, 29, dark, true);
  ctx.textAlign = 'right';
  text('设计对照     /     01  +  02', 1610, 99, 26);
  ctx.textAlign = 'left';
  box(70, 135, 1540, 2, dark);
  text('木窗猫咖', 68, 262, 102, dark, true, true);
  text('周末海报选稿', 550, 254, 40);
  for (const [i, img] of images.entries()) {
    const x = 70 + i * 788;
    const selected = pick === i + 1;
    ctx.drawImage(img, x, 329, 752, 562);
    box(x, 329, 84, 74, selected ? accent : dark);
    text(i ? 'B' : 'A', x + 27, 381, 41, paper, true);
    text(i ? oldLine : currentLine, x, 979, 49, dark, true, true, 583);
    if (selected) {
      box(x + 624, 929, 128, 64, accent);
      text('推荐', x + 654, 973, 33, paper, true);
    }
    text(i ? '午后   /   历史副本' : '落日   /   当前方案', x, 1044, 30);
  }
  box(70, 1105, 1540, 2, dark);
  text(pick ? '推荐理由' : '看稿提示', 70, 1191, 31, accent, true);
  text(caption, 278, 1191, 35, dark, false, false, 1328);
}
export function RecoveryProof() {
  const [pick, select] = useState(0);
  const [notes, edit] = useState(lines);
  const [photos, load] = useState<HTMLImageElement[]>([]);
  const [error, fail] = useState(false);
  const [attempt, again] = useState(0);
  const [status, say] = useState('');
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let current = true;
    fail(false);
    Promise.all(
      artwork.map(async (path) => {
        const img = new Image();
        img.src = path;
        await img.decode();
        return img;
      }),
    )
      .then((list) => {
        if (current) load(list);
      })
      .catch(() => {
        if (current) fail(true);
      });
    return () => {
      current = false;
    };
  }, [attempt]);
  const valid = notes[pick].trim();
  useLayoutEffect(() => {
    const ctx = canvas.current?.getContext('2d');
    if (ctx && photos.length === 2) paint(ctx, photos, pick, valid);
  }, [pick, valid, photos]);
  function download() {
    if (!valid || !photos.length) return;
    canvas.current?.toBlob((blob) => {
      if (!blob) {
        say('未能导出，请再试一次。');
        return;
      }
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = '木窗猫咖-' + options[pick] + '-1680x1260.png';
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 30000);
      say('已发起下载。请打开 PNG 检查 A、B 编号和底部文字。');
    }, 'image/png');
  }
  return (
    <div className="rv-layout rc-proof">
      <div className="rv-frame">
        {error ? (
          <button className="button subtle" onClick={() => again((v) => v + 1)}>
            重新载入样片
          </button>
        ) : !photos.length ? (
          <div role="status">准备两张随课图…</div>
        ) : null}
        <canvas
          hidden={!photos.length}
          ref={canvas}
          width={1680}
          height={1260}
          aria-label="木窗猫咖两版对照图"
        />
      </div>
      <aside className="rv-coach">
        <div className="rv-row">
          <strong>给店主看的选稿单</strong>
          <small>4:3 · PNG</small>
        </div>
        <h2>哪一版更适合周末？</h2>
        <p>同一扇窗，同一只猫。用一句话说明照片和文案为什么适合放在一起。</p>
        <div className="rv-switch" role="group" aria-label="推荐方案">
          {options.map((v, i) => (
            <button
              key={v}
              aria-pressed={pick === i}
              onClick={() => {
                select(i);
                say('');
              }}
            >
              {v}
            </button>
          ))}
        </div>
        <label>
          {pick ? '推荐理由' : '看稿提示'}
          <textarea
            rows={2}
            maxLength={32}
            value={notes[pick]}
            onChange={(e) => {
              edit(notes.map((v, i) => (i === pick ? e.target.value.replace(/[\r\n]+/g, ' ') : v)));
              say('');
            }}
          />
        </label>
        <button className="button main" disabled={!valid || !photos.length} onClick={download}>
          <Download size={15} />
          下载对照图
        </button>
        <div role="status" className="ac-note">
          {!valid ? '写一句话再下载。' : status || '使用随课图。文字只在本页保留，下载前请检查。'}
        </div>
        <button
          className="rv-link"
          onClick={() => {
            edit(lines);
            select(0);
            say('');
          }}
        >
          <RotateCcw size={15} />
          恢复示例
        </button>
      </aside>
    </div>
  );
}
