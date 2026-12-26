import { useEffect, useRef, useState, type PointerEvent as DragEvent } from 'react';
import {
  ArrowRight,
  Check,
  Columns2,
  Download,
  Focus,
  Hand,
  ImageDown,
  LoaderCircle,
  Play,
  RotateCcw,
  Box,
} from 'lucide-react';
import { readLocal, writeLocal } from './data';
import {
  colors,
  exampleChoices,
  freshPalette,
  gradeChoices,
  initialAngle,
  lampModel,
  lampParts,
  paintLamp,
  shadeIndex,
  validChoices,
  type Choices,
  type LampState,
  type Orbit,
  type Paint,
} from './lamp-model';
import type { Stage } from './lamp-renderer';
import './lamp.css';

type Variant = 0 | 1;
type Session = LampState & { opened: boolean; part: number };
type Props = { exercise: boolean; move: (n: number) => void; start: () => void; watch?: (n: number) => void };
const store = 'lamp.v1';
const empty = (): Session => ({
  choices: [freshPalette(), freshPalette()],
  spread: 0,
  active: 0,
  angle: initialAngle,
  compare: false,
  opened: false,
  part: shadeIndex,
});
function resume(): Session {
  const saved = readLocal<Partial<Session>>(store, {});
  if (!validChoices(saved?.choices)) return empty();
  const { choices, spread, opened, active, compare, part, angle } = saved;
  return {
    choices,
    spread:
      typeof spread === 'number' && Number.isInteger(spread) && spread >= 0 && spread <= 100 ? spread : 0,
    active: active === 1 ? 1 : 0,
    compare: compare === true,
    opened: opened === true,
    angle:
      angle &&
      Number.isFinite(angle.yaw) &&
      Math.abs(angle.yaw) <= 360 &&
      Number.isFinite(angle.elevation) &&
      angle.elevation >= 3 &&
      angle.elevation <= 79
        ? angle
        : initialAngle,
    part: typeof part === 'number' && lampParts[part] ? part : shadeIndex,
  };
}
function step(s: Session) {
  if (!s.opened) return 3;
  return gradeChoices(s.choices) || s.spread > 0 ? 4 : 5;
}
export function lampResume() {
  return step(resume());
}
const example = { ...empty(), choices: exampleChoices(), compare: true };
const format = (num: number) => (num === 0 ? 'A' : 'B');
function save(file: Blob, name: string) {
  const url = URL.createObjectURL(file),
    a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));
function turn(from: Orbit, dx: number, dy: number) {
  return { yaw: (from.yaw - dx * 0.55) % 360, elevation: clamp(from.elevation + dy * 0.32, 3, 79) };
}

export function Lamp({ exercise, move, start, watch }: Props) {
  const [session, update] = useState(resume);
  const [display, changeDisplay] = useState(example);
  const state = exercise ? session : display;
  const { angle, active, spread, compare, part, choices, opened } = state;
  const stage = useRef<Stage>();
  const source = useRef<ArrayBuffer>();
  const latest = useRef(state);
  latest.current = state;
  const canvas = useRef<HTMLCanvasElement>(null);
  const [loaded, ready] = useState(false),
    [error, fail] = useState(''),
    [version, retry] = useState(0);
  const [note, say] = useState('');
  const [exporting, busy] = useState(false);
  const drag = useRef<{ id: number; x: number; y: number; from: Orbit; moved: boolean }>();
  useEffect(() => {
    const node = canvas.current!;
    const controller = new AbortController();
    const observer = new ResizeObserver(() => stage.current?.render(latest.current));
    const lost = (e: Event) => {
      e.preventDefault();
      ready(false);
      fail('三维预览已暂停，请重新载入模型。');
    };
    node.addEventListener('webglcontextlost', lost);
    ready(false);
    fail('');
    void (async () => {
      try {
        const [{ createLampStage }, res] = await Promise.all([
          import('./lamp-renderer'),
          fetch(lampModel, { signal: controller.signal }),
        ]);
        if (!res.ok) throw Error();
        const file = await res.arrayBuffer();
        if (controller.signal.aborted) return;
        const api = await createLampStage(node, file);
        if (controller.signal.aborted) {
          api.dispose();
          return;
        }
        stage.current = api;
        source.current = file;
        api.render(latest.current);
        observer.observe(node);
        ready(true);
      } catch {
        if (!controller.signal.aborted) fail('台灯没有载入，原有配色已保留。');
      }
    })();
    return () => {
      controller.abort();
      observer.disconnect();
      node.removeEventListener('webglcontextlost', lost);
      stage.current?.dispose();
      stage.current = undefined;
    };
  }, [version]);
  useEffect(() => {
    if (!loaded) return;
    const frame = requestAnimationFrame(() => stage.current?.render(state));
    return () => cancelAnimationFrame(frame);
  }, [state, loaded]);
  useEffect(() => {
    writeLocal(store, session);
  }, [session]);
  function change(patch: Partial<Session>, index?: number) {
    say('');
    if (!exercise) {
      changeDisplay(s => ({ ...s, ...patch }));
      return;
    }
    update(s => ({ ...s, ...patch }));
    if (index != null) move(index);
  }
  function down(e: DragEvent<HTMLCanvasElement>) {
    if (!e.isPrimary || e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, from: angle, moved: false };
  }
  function motion(e: DragEvent<HTMLCanvasElement>) {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const dx = e.clientX - d.x,
      dy = e.clientY - d.y;
    if (Math.hypot(dx, dy) < 4 && !d.moved) return;
    d.moved = true;
    change({ angle: turn(d.from, dx, dy) });
  }
  function up(e: DragEvent<HTMLCanvasElement>) {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = undefined;
    if (!exercise || d.moved) return;
    const picked = stage.current?.pick(state, e.clientX, e.clientY);
    if (picked) change({ part: picked.part, active: picked.variant }, 4);
  }
  const original = (p: number) => stage.current?.sourcePaint[p] || { hex: '#aaaaaa', opacity: 100 };
  const paint = choices[active][part] || original(part);
  function patchColor(next: Paint | null) {
    const copy = choices.map(arr => arr.slice()) as Choices;
    copy[active][part] = next;
    change({ choices: copy }, 4);
  }
  function open(value: number) {
    change({ spread: value, opened: opened || value >= 35 }, value ? 3 : 4);
  }
  function resetOthers() {
    const copy = choices.map(arr => arr.map((p, i) => (i === shadeIndex ? p : null))) as Choices;
    change({ choices: copy, part: shadeIndex }, 4);
  }
  const issue = gradeChoices(choices);
  const problem = !opened
    ? '将「炸开」拖到 35% 以上，看看外灯罩和灯芯的位置。'
    : issue ||
      (spread > 0
        ? '颜色已选好。先合拢台灯，再用同一个视角比较两版。'
        : !compare
          ? '点「并排看」，核对两版的灯柱和底座。'
          : '');
  const complete = !problem;
  async function download(model: boolean) {
    if (!stage.current || !source.current || exporting) return;
    try {
      busy(true);
      if (model) {
        const bytes = paintLamp(source.current, choices[active]);
        save(new Blob([bytes.buffer], { type: 'model/gltf-binary' }), '台灯-' + format(active) + '.glb');
        say('已导出 ' + format(active) + ' 版 GLB，保留五个零件和炸开动画。');
      } else {
        save(await stage.current.board(state), '台灯配色提案-AB.png');
        say('已导出 1920 × 1200 对比图，使用当前视角和合拢状态。');
      }
      move(5);
    } catch {
      say('导出失败，请重新载入再试。');
    } finally {
      busy(false);
    }
  }
  const otherChanges = choices.some(c => c.some((p, i) => i !== shadeIndex && !!p));
  const shade = (i: number) => choices[i][shadeIndex] || original(shadeIndex);
  return (
    <section className="lamp" aria-label="台灯配色工作台">
      <div
        className={'lamp-view' + (compare ? ' dual' : '')}
        data-mode={loaded ? stage.current?.mode : 'loading'}
      >
        <canvas
          key={version}
          ref={canvas}
          tabIndex={0}
          aria-label="三维台灯，可拖动或用方向键旋转"
          onPointerDown={down}
          onPointerMove={motion}
          onPointerUp={up}
          onPointerCancel={() => {
            drag.current = undefined;
          }}
          onKeyDown={e => {
            const key = e.key;
            if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home'].includes(key)) return;
            e.preventDefault();
            change({
              angle:
                key === 'Home'
                  ? initialAngle
                  : turn(
                      angle,
                      key === 'ArrowLeft' ? -25 : key === 'ArrowRight' ? 25 : 0,
                      key === 'ArrowDown' ? 30 : key === 'ArrowUp' ? -30 : 0,
                    ),
            });
          }}
        />
        {!loaded && (
          <div className="lamp-load" role="status">
            {error ? (
              <>
                <span>{error}</span>
                <button className="button main" onClick={() => retry(v => v + 1)}>
                  重新载入
                </button>
              </>
            ) : (
              <>
                <LoaderCircle size={18} />
                加载本机模型
              </>
            )}
          </div>
        )}
        {loaded && (
          <>
            {(compare ? [0, 1] : [active]).map(i => (
              <div className={'lamp-tag ' + (compare && i ? 'right' : '')} key={i}>
                <b>{format(i)}</b>
                <span>
                  <i style={{ background: shade(i).hex }} />
                  {colors.find(c => c[1] === shade(i).hex)?.[0] || shade(i).hex.toUpperCase()}
                </span>
                {shade(i).opacity < 100 && <span>{shade(i).opacity}%</span>}
              </div>
            ))}
            <span className="lamp-hint">
              <Hand size={13} />
              拖动旋转{exercise ? ' · 轻点选件' : ''}
            </span>
            <button
              type="button"
              className="lamp-reset"
              onClick={() => change({ angle: initialAngle })}
              aria-label="重置台灯视角"
              title="重置视角"
            >
              <Focus size={17} />
            </button>
          </>
        )}
      </div>
      {!exercise ? (
        <div className="lamp-summary">
          <div>
            <strong>同一盏灯，两种气质</strong>
            <p>只换外灯罩。转动模型，对照暖白和烟灰两版。</p>
          </div>
          <button type="button" className="button main" onClick={start}>
            试做配色提案 <ArrowRight size={14} />
          </button>
        </div>
      ) : (
        <>
          <div className="lamp-tools">
            <div className="lamp-spread">
              <label>
                炸开
                <input
                  type="range"
                  aria-label="炸开程度"
                  min={0}
                  max={100}
                  value={spread}
                  onChange={e => open(e.target.valueAsNumber)}
                />
                <output>{spread}%</output>
              </label>
              <button onClick={() => open(spread > 0 ? 0 : 85)}>{spread > 0 ? '合拢' : '展开零件'}</button>
              <button aria-pressed={compare} onClick={() => change({ compare: !compare }, 4)}>
                <Columns2 size={15} />
                并排看
              </button>
            </div>
            <div className="lamp-chips" aria-label="编辑方案">
              <div>
                {([0, 1] as Variant[]).map(i => (
                  <button key={i} aria-pressed={active === i} onClick={() => change({ active: i }, 4)}>
                    {format(i)} 版
                  </button>
                ))}
              </div>
              {lampParts.map((name, i) => (
                <button key={name} aria-pressed={part === i} onClick={() => change({ part: i }, 4)}>
                  {name}
                </button>
              ))}
            </div>
            <fieldset
              disabled={!loaded}
              className="lamp-paint"
              aria-label={format(active) + ' 版' + lampParts[part]}
            >
              <div className="lamp-colors">
                {colors.map(([name, hex]) => (
                  <button
                    key={hex}
                    style={{ background: hex }}
                    title={name}
                    aria-label={name}
                    aria-pressed={paint.hex === hex}
                    onClick={() => patchColor({ ...paint, hex })}
                  >
                    {paint.hex === hex && <Check size={15} />}
                  </button>
                ))}
                <label className="lamp-custom">
                  <i style={{ background: paint.hex }} />
                  {paint.hex.toUpperCase()}
                  <input
                    type="color"
                    aria-label="自定零件颜色"
                    value={paint.hex}
                    onChange={e => patchColor({ ...paint, hex: e.target.value })}
                  />
                </label>
              </div>
              <label className="lamp-opacity">
                不透明度
                <input
                  type="range"
                  aria-label="零件不透明度"
                  min={0}
                  max={100}
                  value={paint.opacity}
                  onChange={e => patchColor({ ...paint, opacity: e.target.valueAsNumber })}
                />
                <output>{paint.opacity}%</output>
              </label>
              <button disabled={!choices[active][part]} onClick={() => patchColor(null)}>
                <RotateCcw size={13} />
                还原此件
              </button>
            </fieldset>
            <div className="lamp-task">
              <div>
                <strong>
                  {complete ? (
                    <>
                      <Check size={15} />
                      两版已对齐
                    </>
                  ) : (
                    '只换外灯罩'
                  )}
                </strong>
                <span>
                  正在调整 {format(active)} 版 · 零件 {part + 1} · {lampParts[part]}
                </span>
              </div>
              <p aria-live="polite">
                {problem || '底座、灯柱和灯芯保持原样，两版外灯罩的不透明度相同。可以导出提案了。'}
              </p>
              {otherChanges && <button onClick={resetOthers}>只保留灯罩改色</button>}
              {watch && (
                <button onClick={() => watch(step(state))}>
                  <Play size={13} />
                  看这一步
                </button>
              )}
            </div>
            <div className="lamp-actions">
              <button className="button main" disabled={exporting || !loaded} onClick={() => download(false)}>
                <ImageDown size={16} />
                导出对比图
              </button>
              <button
                className="button subtle"
                disabled={exporting || !loaded}
                onClick={() => download(true)}
              >
                <Download size={15} />
                下载 {format(active)} 版 GLB
              </button>
              <a href={lampModel} download>
                <Box size={14} />
                练习模型
              </a>
            </div>
            <p className="lamp-notice" role="status">
              {note || '使用已拆件的本地副本，已校正侧面朝向。配色只记在本机，导出时自动合拢。'}
            </p>
          </div>
        </>
      )}
    </section>
  );
}
