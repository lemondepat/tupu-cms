import { useEffect, useState, useRef, type PointerEvent } from 'react';
import { GripVertical, Undo2, Redo2, WandSparkles, Square, Brush, Eraser } from 'lucide-react';
import { before, after, notes } from './tulip';
import {
  width,
  height,
  coords,
  diagnosis,
  progressLine,
  zones,
  difference,
  type Action,
  type Tool,
  type Work,
  type Stroke,
  undo,
  redo,
  push,
} from './tulip-logic';
import { draw, render, type Study, type Result, type Display } from './tulip-pixels';
import './tulip.css';

export function TulipExample({ start }: { start?: () => void }) {
  const [view, select] = useState(0),
    [position, set] = useState(77),
    [zone, pick] = useState(0);
  const choices = ['拖动对照', '画板标注', '白花样片', '早餐原片'];
  const b = zones[zone];
  return (
    <section className="tp-box tp-grid" aria-label="窗边早餐对照">
      <div className="tp-row tp-sides">
        <strong>水瓶换了，亮斑还在吗？</strong>
        <span className="tp-tag">1280 × 960</span>
      </div>
      <div className="tp-photo">
        <img
          src={[after, notes, after, before][view]}
          alt={
            [
              '白陶瓶和两支白色郁金香',
              '红框圈住水瓶，蓝色套索圈住右下长影',
              '白陶瓶和两支白色郁金香',
              '早餐桌上的塑料水瓶',
            ][view]
          }
        />
        {!view && (
          <>
            <img
              src={before}
              alt="透明水瓶和桌面反光"
              className="tp-top"
              style={{ clipPath: 'inset(0 ' + (100 - position) + '% 0 0)' }}
            />
            <span className="tp-chip">原片</span>
            <span className="tp-chip tp-end">样片</span>
            <i className="tp-split" style={{ left: position + '%' }}>
              <GripVertical aria-hidden size={24} />
            </i>
            <input
              type="range"
              aria-label="对照原片与样片"
              min={0}
              max={100}
              value={position}
              onChange={(e) => set(Number(e.target.value))}
            />
          </>
        )}
      </div>
      <div role="group" className="tp-seg" aria-label="对照素材">
        {choices.map((x, i) => (
          <button key={x} onClick={() => select(i)} aria-pressed={i === view}>
            {x}
          </button>
        ))}
      </div>
      <div className="tp-row tp-sides">
        <strong>放大看细节</strong>
        <div className="tp-row">
          {zones.map((z, i) => (
            <button key={z.name} className="tp-btn" aria-pressed={zone === i} onClick={() => pick(i)}>
              {z.name}
            </button>
          ))}
        </div>
      </div>
      <div className="tp-duo">
        {[before, after].map((src, i) => (
          <div key={src} className="tp-crop" style={{ aspectRatio: b.w + '/' + b.h }}>
            <img
              src={src}
              alt={(i ? '样片' : '原片') + '的' + b.name}
              style={{
                width: (width / b.w) * 100 + '%',
                left: (-100 * b.x) / b.w + '%',
                top: (-100 * b.y) / b.h + '%',
              }}
            />
            <span className="tp-chip">{i ? '样片' : '原片'}</span>
          </div>
        ))}
      </div>
      <p>{b.note}</p>
      {start && (
        <button className="tp-btn tp-main" onClick={start}>
          试着圈出水瓶和长影
        </button>
      )}
    </section>
  );
}
export type WorkProps = { work: Work; set: (next: Work) => void; move: (index: number) => void };
type PixelProps = { data: Study; output: Result };
const modes = [
  ['tint', '看范围'],
  ['proof', '试拼'],
  ['mask', '黑白图'],
] as const;
const tools = [
  ['wand', '魔棒', WandSparkles],
  ['rect', '矩形', Square],
  ['brush', '画笔', Brush],
  ['erase', '擦除', Eraser],
] as const;
export function Scope({
  data,
  output,
  work,
  set,
  move,
  film,
}: { film: () => void } & WorkProps & PixelProps) {
  const [tool, choose] = useState<Tool>('wand');
  const [tolerance, adjust] = useState(18);
  const [size, resize] = useState(80);
  const [mode, look] = useState<Display>('tint');
  const [feedback, notify] = useState('');
  const original = useRef<HTMLCanvasElement>(null),
    overlay = useRef<HTMLCanvasElement>(null);
  const draft = useRef<Stroke>(),
    active = useRef<number>();
  const { summary: s, mask } = output;
  const valid = !!s.pixels;
  const tx = tool === 'wand' ? tolerance : size;
  const point = (e: PointerEvent<HTMLCanvasElement>) => {
    const b = e.currentTarget.getBoundingClientRect();
    return coords(((e.clientX - b.left) / b.width) * width, ((e.clientY - b.top) / b.height) * height);
  };
  useEffect(() => {
    original.current?.getContext('2d')?.putImageData(render(data, mask, mode), 0, 0);
  }, [data, mask, mode]);
  function add(action: Action) {
    const next = push(work, action);
    if (next === work) {
      notify('已记下六十笔。可以撤销一笔，或先导出再清空。');
      return;
    }
    set(next);
    if (action.tool === 'wand') notify('这一次点选使用容差 ' + action.size + '。拖动滑杆只影响下一次点选。');
    else notify('');
  }
  function drawMark(e: PointerEvent<HTMLCanvasElement>) {
    const a = draft.current;
    if (!a || active.current !== e.pointerId) return;
    const xy = point(e);
    if (a.tool === 'rect' || a.points.length >= 600) a.points[a.tool === 'rect' ? 1 : 599] = xy;
    else a.points.push(xy);
    const ctx = e.currentTarget.getContext('2d')!;
    ctx.clearRect(0, 0, width, height);
    ctx.strokeStyle = a.tool === 'erase' ? '#ffffffbf' : '#fa524dcc';
    ctx.lineWidth = 6;
    draw(ctx, a, true);
  }
  function reset() {
    draft.current = undefined;
    active.current = undefined;
    overlay.current?.getContext('2d')?.clearRect(0, 0, width, height);
  }
  function pointerDown(e: PointerEvent<HTMLCanvasElement>) {
    if (e.button !== 0 || !e.isPrimary || active.current !== undefined) return;
    look('tint');
    e.currentTarget.setPointerCapture(e.pointerId);
    active.current = e.pointerId;
    draft.current = { tool, points: [point(e)], size: tx };
    if (tool !== 'wand') drawMark(e);
  }
  function complete(e: PointerEvent<HTMLCanvasElement>) {
    const a = draft.current;
    if (active.current !== e.pointerId || !a) return;
    if (a.tool !== 'wand') drawMark(e);
    reset();
    if (
      a.tool === 'rect' &&
      (Math.abs(a.points[1][0] - a.points[0][0]) < 2 || Math.abs(a.points[1][1] - a.points[0][1]) < 2)
    ) {
      notify('按住拖动，框住从瓶盖到瓶底的整段。');
      return;
    }
    add(a);
  }
  return (
    <>
      <div className="tp-row tp-sides">
        <strong>
          {s.spare > 0
            ? '左侧也选中了，先看杯子'
            : s.bottle < 90
              ? '先圈水瓶，再找投影'
              : s.shadow < 90
                ? '圈到瓶底，还差一块'
                : '瓶身和长影都圈到了'}
        </strong>
        <button className="tp-btn" onClick={film}>
          看画板实录
        </button>
      </div>
      <div className="tp-layout">
        <div className="tp-grid">
          <div className="tp-row tp-sides">
            <div className="tp-row">
              {tools.map(([k, label, Icon]) => (
                <button
                  className="tp-btn tp-icon"
                  key={k}
                  title={label}
                  aria-label={label}
                  aria-pressed={tool === k}
                  onClick={() => {
                    choose(k);
                    look('tint');
                    notify('');
                  }}
                >
                  <Icon size={15} />
                  <span>{label}</span>
                </button>
              ))}
            </div>
            <div className="tp-row">
              <button
                title="撤销一笔"
                aria-label="撤销一笔"
                className="tp-btn tp-icon"
                disabled={!work.past.length}
                onClick={() => {
                  set(undo(work));
                  notify('已撤销一笔。');
                }}
              >
                <Undo2 size={16} />
              </button>
              <button
                title="重做一笔"
                aria-label="重做一笔"
                className="tp-btn tp-icon"
                disabled={!work.future.length}
                onClick={() => {
                  set(redo(work));
                  notify('已恢复一笔。');
                }}
              >
                <Redo2 size={16} />
              </button>
            </div>
          </div>
          <div className="tp-photo tp-draw">
            <canvas
              width={width}
              height={height}
              ref={original}
              role="img"
              aria-label={
                mode === 'tint'
                  ? '红色表示已圈出的部分'
                  : mode === 'proof'
                    ? '原片上试拼白花样片'
                    : '白色部分取自白花样片'
              }
            />
            <canvas
              ref={overlay}
              className="tp-top"
              width={width}
              height={height}
              aria-label="在早餐图上圈选"
              onPointerDown={pointerDown}
              onPointerMove={drawMark}
              onPointerUp={complete}
              onPointerCancel={reset}
              onLostPointerCapture={reset}
            />
          </div>
          <div className="tp-seg">
            {modes.map(([k, title]) => (
              <button key={k} aria-pressed={k === mode} onClick={() => look(k)}>
                {title}
              </button>
            ))}
          </div>
          <small>
            {mode === 'proof'
              ? '白花样片只在选中处出现。这里直接拼合两张图，没有羽化或生成。'
              : mode === 'mask'
                ? '白色取自样片，黑色留原片。主站普通画板使用带颜色的轮廓图。'
                : '红色是课堂选区。魔棒或画笔可增加范围。主站普通画笔只画标记。'}
          </small>
        </div>
        <div className="tp-grid tp-settings">
          {tool === 'wand' ? (
            <>
              <label className="tp-slider">
                容差
                <input
                  type="range"
                  min="0"
                  max="100"
                  step="1"
                  value={tolerance}
                  aria-label="魔棒容差"
                  onChange={(e) => adjust(+e.target.value)}
                />
                <b>{tolerance}</b>
              </label>
              <div className="tp-row">
                {[6, 18].map((n) => (
                  <button className="tp-btn" key={n} aria-pressed={n === tolerance} onClick={() => adjust(n)}>
                    容差 {n}
                  </button>
                ))}
              </div>
              <button
                className="tp-btn"
                onClick={() => {
                  look('tint');
                  add({ tool: 'wand', points: [[1040, 176]], size: tolerance });
                }}
              >
                点瓶盖同一处
              </button>
              <small>用 18 点一次，撤销，改到 6 再点。魔棒沿相近颜色扩展，瓶身太透时换矩形。</small>
            </>
          ) : tool === 'rect' ? (
            <p>矩形 · 从瓶盖的左上方拖到瓶底右下角，松开后再检查影子。</p>
          ) : (
            <label className="tp-slider">
              {tool === 'brush' ? '画笔' : '擦除'}直径
              <input
                aria-label="画笔直径"
                min={16}
                max={200}
                type="range"
                value={size}
                onChange={(e) => resize(+e.target.value)}
              />
              <b>{size}</b>
            </label>
          )}
          <div className="tp-pad tp-grid">
            <strong>试一次漏选</strong>
            <button
              className="tp-btn"
              onClick={() => {
                look('tint');
                add({ tool: 'bottle' });
              }}
            >
              框住瓶身
            </button>
            <button
              className="tp-btn"
              onClick={() => {
                look('proof');
                add({ tool: 'shadow' });
              }}
            >
              补上长影
            </button>
            <button
              className="tp-text"
              disabled={!valid}
              onClick={() => {
                look('tint');
                add({ tool: 'clear' });
              }}
            >
              清空范围
            </button>
          </div>
        </div>
      </div>
      <div className="tp-grid tp-pad" role="status">
        <strong>
          选中 {s.percent.toFixed(2)}% · {s.pixels.toLocaleString('zh-CN')} 像素
        </strong>
        <div className="tp-readings">{progressLine(s)}</div>
        <p>{diagnosis(s)}</p>
        <small>{feedback}覆盖率按本课预先标出的三个区域估算。</small>
      </div>
      <div className="tp-row tp-sides">
        <button className="tp-btn" onClick={() => move(7)}>
          下一项，写修图说明
        </button>
        <button className="tp-btn tp-main" onClick={() => move(11)}>
          验收试拼
        </button>
      </div>
    </>
  );
}
export function Detail({ data, output }: { data: Study; output: Result }) {
  const [at, pick] = useState(1);
  const [vs, select] = useState(0);
  const box = zones[at];
  const pair = useRef<HTMLCanvasElement>(null);
  const [diff, measure] = useState(0);
  useEffect(() => {
    const second = vs === 0 ? render(data, output.mask, 'proof') : data.flowers;
    const canvas = pair.current!;
    const ctx = canvas.getContext('2d')!;
    ctx.putImageData(second, -box.x, -box.y, box.x, box.y, box.w, box.h);
    measure(difference(data.original.data, second.data, box));
  }, [data, vs, output, box]);
  return (
    <div className="tp-grid">
      <div className="tp-row tp-sides">
        <strong>同一块区域，放大看</strong>
        <div className="tp-row">
          {zones.map((z, i) => (
            <button key={z.name} className="tp-btn" onClick={() => pick(i)} aria-pressed={i === at}>
              {z.name}
            </button>
          ))}
        </div>
      </div>
      <div className="tp-seg">
        <button aria-pressed={vs === 0} onClick={() => select(0)}>
          与试拼比
        </button>
        <button aria-pressed={vs === 1} onClick={() => select(1)}>
          与白花样片比
        </button>
      </div>
      <div className="tp-duo">
        <div className="tp-crop" style={{ aspectRatio: box.w + '/' + box.h }}>
          <img
            src={before}
            alt={'原片的' + box.name}
            style={{
              width: (width / box.w) * 100 + '%',
              left: (-100 * box.x) / box.w + '%',
              top: (-100 * box.y) / box.h + '%',
            }}
          />
          <span className="tp-chip">原片</span>
        </div>
        <div className="tp-crop">
          <canvas width={box.w} height={box.h} ref={pair} aria-label={'放大' + box.name} />
          <span className="tp-chip">{vs === 0 ? '试拼' : '样片'}</span>
        </div>
      </div>
      <p role="status">
        {box.note} 这块区域的平均色差为 <b>{diff.toFixed(2)} / 255</b>。
      </p>
      <small>
        按每个像素的红、绿、蓝三通道绝对差取平均。压缩和解码也可能产生差异。零只说明这块区域的像素相同。
      </small>
    </div>
  );
}
