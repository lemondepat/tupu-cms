import { useState, type KeyboardEvent } from 'react';
import { Check, ChevronsLeftRight, Columns2, Layers2, RotateCcw } from 'lucide-react';
import './sketch-compare.css';

const sketch = '/learn/media/lesson07-sketch.jpg';
const render = '/learn/media/lesson07-render.jpg';

// The two samples use the same 1280 × 960 coordinate system. Keep the label
// outside the silhouette and use the same crop on each side to expose drift.
const checks = [
  {
    name: '上口',
    title: '先看椭圆的倾角',
    x: 654,
    y: 128,
    pinX: 270,
    pinY: 188,
    width: 310,
    note: '灯罩上口左高右低，草图和样片的两端几乎重合。沿着轮廓看，别把内壁的金色反光当成外沿。',
  },
  {
    name: '下沿',
    title: '把轮廓和高光分开看',
    x: 468,
    y: 462,
    pinX: 214,
    pinY: 423,
    width: 244,
    note: '左侧斜边在这里折进灯罩底口。样片多出竖向亮带和细横纹，外缘依然落在草图的转角上。',
  },
  {
    name: '接头',
    title: '跟着灯杆往上找',
    x: 645,
    y: 503,
    pinX: 1054,
    pinY: 423,
    width: 202,
    note: '直杆向左弯进灯罩。草图中的口沿横穿接头，样片里这段口沿被灯杆挡住了。沿两侧边线看，灯杆仍然连着。',
  },
  {
    name: '落点',
    title: '灯杆原本就偏右',
    x: 646,
    y: 768,
    pinX: 1030,
    pinY: 838,
    width: 326,
    note: '比较灯杆两侧露出的底盘，左宽右窄。按原图尺寸量，两张图里的灯杆中心都比底盘中心向右偏约 26 像素。',
  },
  {
    name: '底缘',
    title: '检查底盘有没有悬空',
    x: 620,
    y: 842,
    pinX: 278,
    pinY: 838,
    width: 326,
    note: '石纹底座上亮下暗，前沿紧贴一条深色接触阴影。先分清实体和投影，再判断底座的厚度有没有变。',
  },
];

function Detail({ src, label, point }: { src: string; label: string; point: (typeof checks)[number] }) {
  // The viewing window is 2:1. Derive both offsets from its width in source pixels.
  const scale = 100 / point.width;
  return (
    <div className="skc-detail">
      <img
        src={src}
        alt={label + ' · ' + point.name + '局部'}
        draggable={false}
        style={{
          width: 1280 * scale + '%',
          left: 50 - point.x * scale + '%',
          top: 50 - 2 * point.y * scale + '%',
        }}
      />
      <span>{label}</span>
    </div>
  );
}

export function SketchCompare({ onInspect }: { onInspect?: (index: number) => void }) {
  const [selected, setSelected] = useState(0);
  const [inspected, setInspected] = useState<number[]>([]);
  const [split, setSplit] = useState(50);
  const [overlay, setOverlay] = useState(false);
  const point = checks[selected];

  function select(index: number) {
    setSelected(index);
    if (onInspect) setInspected((seen) => (seen.includes(index) ? seen : [...seen, index]));
    onInspect?.(index);
  }
  function navigate(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    let next: number;
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') next = index + 1;
    else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') next = index - 1;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = checks.length - 1;
    else return;
    event.preventDefault();
    event.stopPropagation();
    const target = (next + checks.length) % checks.length;
    event.currentTarget.parentElement?.querySelectorAll('button')[target]?.focus({ preventScroll: true });
    select(target);
  }

  return (
    <div className="skc" role="group" aria-label="台灯草图与样片对照练习">
      <div className="skc-tools">
        <div className="skc-modes">
          <button type="button" aria-pressed={!overlay} onClick={() => setOverlay(false)}>
            <Columns2 size={15} />
            滑动对比
          </button>
          <button type="button" aria-pressed={overlay} onClick={() => setOverlay(true)}>
            <Layers2 size={15} />
            线稿叠图
          </button>
        </div>
        <span>1280 × 960 · 4:3</span>
        <button
          className="skc-reset"
          type="button"
          aria-label="分界线回到中间"
          title="分界线回到中间"
          onClick={() => {
            setOverlay(false);
            setSplit(50);
          }}
        >
          <RotateCcw size={16} />
        </button>
      </div>
      <div className="skc-layout">
        <div className="skc-main">
          <div className="skc-board">
            <img src={render} alt="金属灯罩与石纹底座的台灯样片" draggable={false} />
            <img
              src={sketch}
              alt="同一视角的台灯结构草图"
              draggable={false}
              style={
                overlay
                  ? { mixBlendMode: 'screen', filter: 'invert(1)', opacity: 0.95 }
                  : { clipPath: 'inset(0 ' + (100 - split) + '% 0 0)' }
              }
            />
            {!overlay && (
              <>
                <div className="skc-rule" aria-hidden="true" style={{ left: split + '%' }} />
                <div
                  className="skc-handle"
                  aria-hidden="true"
                  style={{ left: 'clamp(17px,' + split + '%,100% - 17px)' }}
                >
                  <ChevronsLeftRight size={17} />
                </div>
                <input
                  type="range"
                  aria-label="草图与样片分界"
                  aria-valuetext={'左侧草图 ' + split + '%，右侧样片 ' + (100 - split) + '%'}
                  min={0}
                  max={100}
                  step={1}
                  value={split}
                  onChange={(event) => setSplit(event.currentTarget.valueAsNumber)}
                  onKeyDown={(event) => {
                    if (event.key.startsWith('Arrow')) event.stopPropagation();
                  }}
                />
              </>
            )}
            <svg className="skc-lead" aria-hidden="true" viewBox="0 0 1280 960">
              <line x1={point.pinX} x2={point.x} y1={point.pinY} y2={point.y} />
              <circle cx={point.x} cy={point.y} r={14} />
            </svg>
            <div className="skc-pins" role="group" aria-label="选择检查点，可用方向键切换">
              {checks.map((item, index) => (
                <button
                  type="button"
                  key={item.name}
                  aria-pressed={selected === index}
                  aria-label={'检查' + item.name}
                  aria-description={inspected.includes(index) ? '已选看' : undefined}
                  style={{ left: item.pinX / 12.8 + '%', top: item.pinY / 9.6 + '%' }}
                  onKeyDown={(event) => navigate(event, index)}
                  onClick={() => select(index)}
                >
                  <span>
                    <b>{index + 1}</b>
                    {item.name}
                    {inspected.includes(index) && <Check aria-hidden="true" size={15} />}
                  </span>
                </button>
              ))}
            </div>
          </div>
          <div className="skc-hint">
            {overlay ? '白线是草图轮廓，点编号看局部' : '左右拖动分界线，点编号看局部'}
          </div>
        </div>
        <div className="skc-inspect">
          <div className="skc-pair">
            <Detail src={sketch} label="草图" point={point} />
            <Detail src={render} label="样片" point={point} />
          </div>
          <div className="skc-copy" aria-live="polite" aria-atomic="true">
            <strong>
              <span>0{selected + 1}</span>
              {point.title}
            </strong>
            <div>{point.note}</div>
          </div>
        </div>
      </div>
    </div>
  );
}
