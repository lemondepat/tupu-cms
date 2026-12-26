import { useRef, useState, type PointerEvent } from 'react';
import { Check, Columns2, GalleryHorizontal, Minus, Plus, RotateCcw, ScanLine } from 'lucide-react';
import { shelf, toggleIndex } from './proof';

const home = { zoom: 1, x: 0, y: 0 };
const clamp = (n: number, max: number, min = -max) => Math.max(min, Math.min(max, n));
type Props = { winner: number; pick?: (i: number) => void; showGuide?: () => void };
export function ProofStage({ winner, pick, showGuide }: Props) {
  const [last, preview] = useState(winner === 1 ? 1 : 0);
  const [compare, pair] = useState(true);
  const [checked, list] = useState([0, 1]);
  const [overlay, wipe] = useState(false);
  const [split, divide] = useState(50);
  const [pinned, freeze] = useState(false);
  const [view, set] = useState(home);
  const [error, fail] = useState(false);
  const [attempt, retry] = useState(0);
  const press = useRef<{ x: number; y: number; left: number; top: number; id: number; moved: boolean }>();
  const active = compare && checked.length === 2 && overlay;
  const display = compare && checked.length > 1 ? checked : [compare ? (checked[0] ?? last) : last];
  const zoom = (amount: number) => {
    const z = clamp(Number((view.zoom + amount).toFixed(2)), 4, 1);
    const edge = (z - 1) * 50;
    set({ zoom: z, x: clamp(view.x, edge), y: clamp(view.y, edge) });
  };
  function reset() {
    set(home);
    divide(50);
    freeze(false);
  }
  function mode(isCompare: boolean) {
    reset();
    pair(isCompare);
    wipe(false);
    if (isCompare && !compare) list([0, 1]);
  }
  function focus(i: number) {
    if (!compare) preview(i);
    else list(toggleIndex(checked, i));
    reset();
    wipe(false);
  }
  function solo(i: number) {
    preview(i);
    mode(false);
  }
  function splitAt(e: PointerEvent<HTMLDivElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    divide(clamp(Math.round(((e.clientX - rect.left) * 100) / rect.width), 98, 2));
  }
  function drag(e: PointerEvent<HTMLDivElement>) {
    const s = press.current;
    if (s && e.pointerId !== s.id) return;
    if (s && Math.hypot(e.clientX - s.x, e.clientY - s.y) > 4) s.moved = true;
    if (active) {
      if ((!pinned && !s) || s?.moved) splitAt(e);
      return;
    }
    if (!s || !s.moved || view.zoom <= 1) return;
    const box = e.currentTarget.querySelector('.proof-frame')!.getBoundingClientRect();
    const limit = (view.zoom - 1) * 50;
    set({
      zoom: view.zoom,
      x: clamp(s.left + ((e.clientX - s.x) * 100) / box.width, limit),
      y: clamp(s.top + ((e.clientY - s.y) * 100) / box.height, limit),
    });
  }
  const selected = shelf[last];
  return (
    <div className="proof-stage">
      <div className="proof-row proof-ops">
        <div className="proof-options">
          <button aria-pressed={!compare} onClick={() => mode(false)}>
            单看
          </button>
          <button aria-pressed={compare && !active} onClick={() => mode(true)}>
            <Columns2 size={14} />
            并排
          </button>
          <button
            disabled={compare && checked.length !== 2}
            aria-pressed={active}
            onClick={() => {
              if (!compare) {
                pair(true);
                list([0, 1]);
              }
              reset();
              wipe(true);
            }}
          >
            <ScanLine size={14} />
            差异叠加
          </button>
        </div>
        {active ? (
          <button className="proof-link" onClick={() => freeze(!pinned)}>
            {pinned ? '继续跟随' : '定住分隔线'}
          </button>
        ) : (
          <div className="proof-options">
            <button disabled={view.zoom <= 1} onClick={() => zoom(-0.5)} aria-label="缩小选稿图">
              <Minus size={15} />
            </button>
            <button onClick={reset} aria-label="复位选稿图">
              {Math.round(view.zoom * 100)}%
            </button>
            <button disabled={view.zoom >= 4} onClick={() => zoom(0.5)} aria-label="放大选稿图">
              <Plus size={15} />
            </button>
          </div>
        )}
      </div>
      <div
        className="proof-panes"
        role="group"
        data-count={display.length}
        data-wipe={active}
        data-move={view.zoom > 1}
        data-lock={pinned}
        aria-label={active ? '叠加预览' : compare ? '并排预览' : '单图预览'}
        tabIndex={0}
        onKeyDown={e => {
          if (e.ctrlKey || e.metaKey || e.altKey) return;
          if (active && ['ArrowLeft', 'ArrowRight'].includes(e.key)) {
            e.preventDefault();
            freeze(true);
            divide(clamp(split + (e.key === 'ArrowRight' ? 2 : -2), 98, 2));
          } else if (!compare && ['ArrowLeft', 'ArrowRight'].includes(e.key)) {
            e.preventDefault();
            solo(clamp(last + (e.key === 'ArrowRight' ? 1 : -1), pick ? 2 : 1, 0));
          } else if (e.key === '0') reset();
          else if (!active && ['=', '+', '-'].includes(e.key)) {
            e.preventDefault();
            zoom(e.key === '-' ? -0.5 : 0.5);
          }
        }}
        onPointerDown={e => {
          if (!e.isPrimary || e.button !== 0) return;
          press.current = {
            x: e.clientX,
            y: e.clientY,
            left: view.x,
            top: view.y,
            id: e.pointerId,
            moved: false,
          };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={drag}
        onPointerCancel={() => {
          press.current = undefined;
        }}
        onPointerUp={e => {
          const s = press.current;
          if (!s || s.id !== e.pointerId) return;
          if (active) {
            if (!s.moved) {
              if (!pinned) splitAt(e);
              freeze(!pinned);
            } else freeze(true);
          }
          press.current = undefined;
        }}
      >
        {display.map((index, j) => {
          const item = shelf[index];
          return (
            <div
              key={index + '-' + attempt}
              className="proof-frame"
              style={active && j === 1 ? { clipPath: 'inset(0 0 0 ' + split + '%)' } : undefined}
            >
              <img
                src={item.src}
                alt={item.id + ' 版 · ' + item.name}
                draggable={false}
                onError={() => fail(true)}
                style={{ transform: 'translate(' + view.x + '%, ' + view.y + '%) scale(' + view.zoom + ')' }}
              />
              <b>
                {item.id}　<span>{item.name.startsWith('Seedream ') && 'Seedream '}</span>
                {item.name.replace('Seedream ', '')}
              </b>
            </div>
          );
        })}
        {active && (
          <div className="proof-line" style={{ left: split + '%' }}>
            <span>‹　›</span>
          </div>
        )}
      </div>
      {active && (
        <input
          type="range"
          min="2"
          max="98"
          aria-label="选稿分隔线"
          value={split}
          onChange={e => {
            freeze(true);
            divide(+e.target.value);
          }}
        />
      )}
      {error ? (
        <button
          type="button"
          className="proof-link"
          onClick={() => {
            fail(false);
            retry(attempt + 1);
          }}
        >
          <RotateCcw size={14} />
          重试读取示例
        </button>
      ) : null}
      <div className="proof-row proof-hint">
        <small>
          {active
            ? pinned
              ? '分隔线已定住。点一下恢复跟随。'
              : '移动分隔线对照瓶肩，点击定住。'
            : compare
              ? checked.length > 2
                ? '差异叠加只适合两张。取消一版后再试。'
                : checked.length < 2
                  ? '再勾选一张才能对比。'
                  : '用加号同步放大，拖动看瓶盖和瓶底。'
              : selected.size + '　' + selected.format + '　' + selected.name}
        </small>
        {!pick && !compare && (
          <div className="proof-options">
            {[0, 1].map(i => (
              <button key={i} aria-pressed={last === i} onClick={() => solo(i)}>
                查看 {shelf[i].id} 版
              </button>
            ))}
          </div>
        )}
        {showGuide && (
          <button className="proof-link" onClick={showGuide}>
            <GalleryHorizontal size={15} />
            看主站选稿演示
          </button>
        )}
      </div>
      {pick && (
        <>
          <div className="proof-thumbs">
            {shelf.map((s, i) => {
              const on = compare ? checked.includes(i) : i === last;
              return (
                <button
                  key={s.id}
                  aria-pressed={on}
                  aria-label={(compare ? '对比 ' : '查看 ') + s.id + ' 版'}
                  onClick={() => focus(i)}
                >
                  <img src={s.src} alt="" />
                  <span>
                    {s.id} 版<small>{i === winner ? '已选主图' : s.format}</small>
                  </span>
                  {on && <Check size={15} />}
                </button>
              );
            })}
          </div>
          {compare ? (
            <div className="proof-review">
              <p>
                上次单看的是 {selected.id} 版。勾选只用于对比，主站顶部「下载」仍可能取到它。先单看再交稿。
              </p>
              <div className="proof-row">
                <button className="button subtle" onClick={() => solo(0)}>
                  单看 A 版
                </button>
                <button className="button subtle" onClick={() => solo(1)}>
                  单看 B 版
                </button>
              </div>
            </div>
          ) : (
            <div className="proof-review">
              <p>
                {last === 2
                  ? '这是一张透明插画。客户要用照片做主图，请选择 A 或 B。'
                  : 'note' in selected
                    ? selected.note
                    : ''}
              </p>
              {last !== 2 && (
                <button className="button main" disabled={error} onClick={() => pick(last)}>
                  <Check size={15} />把 {selected.id} 版设为主图
                </button>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
