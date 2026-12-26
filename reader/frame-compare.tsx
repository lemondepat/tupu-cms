import { useState, type KeyboardEvent } from 'react';
import { Check, ChevronsLeftRight, Columns2, Image, Ruler } from 'lucide-react';
import './frame-compare.css';

const width = 1280;
const height = 720;
const fps = 24;
type Rim = [left: number, right: number, y: number];
type Point = { n: number; rim: Rim; title: string; note: string; reference?: string };
const checkpoints: Point[] = [
  {
    n: 0,
    rim: [350, 537, 474],
    reference: '/learn/media/lesson02-frame-start.jpg',
    title: '先记住杯柄的方向',
    note: '杯子靠左，杯柄朝右，影子伸向左下。用「滑动对比」左右拖动分界线，看看杯口和窗框能不能接上。',
  },
  {
    n: 30,
    rim: [370, 587, 460],
    title: '沿着蒸汽找起点',
    note: '中段没有输入参考图。顺着白色曲线往下看，蒸汽从杯口里升起。杯柄上下两端仍连着杯身。',
  },
  {
    n: 60,
    rim: [411, 687, 427],
    title: '镜头在往哪儿走？',
    note: '杯口占画宽的比例从约 15% 增到 22%，右侧窗框向画外移。镜头在推近，杯柄依然朝右。',
  },
  {
    n: 90,
    rim: [428, 775, 380],
    title: '检查杯底有没有悬空',
    note: '杯底紧贴一道暗影。杯柄下方的影子里还留着一小块亮色。蒸汽已经飘出画面上沿。',
  },
  {
    n: 120,
    rim: [425, 819, 341],
    reference: '/learn/media/lesson02-frame-end.jpg',
    title: '看看近景停在哪里',
    note: '杯口接近画面中央，宽度约为开头的两倍。对照尾帧参考，杯沿和杯柄基本对齐，仔细看高光和蒸汽。',
  },
];
const shot = (i: number) => '/learn/kits/coffee-frame-' + i + '.jpg';
const seconds = (n: number) => (n / fps).toFixed(2) + ' 秒';
type View = 'still' | 'compare' | 'ruler';

// Rim coordinates are measured on each decoded frame, excluding the handle.
function RimGauge({ rim: [left, right, y] }: { rim: Rim }) {
  const percent = Math.round(((right - left) * 100) / width);
  return (
    <div
      className="fmc-gauge"
      style={{
        left: (left / width) * 100 + '%',
        width: ((right - left) / width) * 100 + '%',
        bottom: (1 - y / height) * 100 + '%',
      }}
    >
      <span>约占画宽 {percent}%</span>
    </div>
  );
}

function ImageWipe({ src, label, rim: [left, right] }: { src: string; label: string; rim: Rim }) {
  // Put the divider through the cup, even when the cup starts off-centre.
  const [position, setPosition] = useState(Math.round(((left + right) * 50) / width));
  return (
    <>
      <img
        src={src}
        alt={label}
        draggable={false}
        style={{ clipPath: 'inset(0 ' + (100 - position) + '% 0 0)' }}
      />
      <div aria-hidden="true" className="fmc-labels">
        <span hidden={position < 34}>{label}</span>
        <span hidden={position > 75}>样片</span>
      </div>
      <div aria-hidden="true" className="fmc-rule" style={{ left: position + '%' }} />
      <div
        aria-hidden="true"
        className="fmc-handle"
        style={{ left: 'clamp(17px,' + position + '%,100% - 17px)' }}
      >
        <ChevronsLeftRight size={17} />
      </div>
      <input
        type="range"
        min={0}
        max={100}
        step={1}
        value={position}
        aria-label="参考图与样片分界"
        aria-valuetext={'左侧' + label + ' ' + position + '%，右侧样片 ' + (100 - position) + '%'}
        onChange={(event) => setPosition(event.currentTarget.valueAsNumber)}
        onKeyDown={(event) => {
          if (event.key.startsWith('Arrow') || event.key === 'Home' || event.key === 'End')
            event.stopPropagation();
        }}
      />
    </>
  );
}

export function FrameCompare({ onSelect }: { onSelect?: (index: number) => void }) {
  const [index, setIndex] = useState(0);
  const [view, setView] = useState<View>('compare');
  const [seen, setSeen] = useState<number[]>([]);
  const current = checkpoints[index];
  const mode = view === 'compare' && !current.reference ? 'ruler' : view;

  function visit(i: number) {
    setIndex(i);
    if (onSelect) setSeen((previous) => (previous.includes(i) ? previous : [...previous, i]));
    onSelect?.(i);
  }
  function navigate(event: KeyboardEvent<HTMLButtonElement>, i: number) {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    let next: number;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') next = i - 1;
    else if (event.key === 'ArrowRight' || event.key === 'ArrowDown') next = i + 1;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = checkpoints.length - 1;
    else return;
    event.preventDefault();
    event.stopPropagation();
    const target = (next + checkpoints.length) % checkpoints.length;
    event.currentTarget.parentElement?.querySelectorAll('button')[target]?.focus({ preventScroll: true });
    visit(target);
  }

  return (
    <div className="fmc" role="group" aria-label="咖啡运镜五帧对照">
      <div className="fmc-tools">
        <div className="fmc-modes" role="group" aria-label="验片方式">
          <button type="button" aria-pressed={mode === 'still'} onClick={() => setView('still')}>
            <Image size={15} />
            看样片
          </button>
          <button
            type="button"
            aria-pressed={mode === 'compare'}
            disabled={!current.reference}
            title={current.reference ? '左右拖动，比较参考图和样片' : '选首帧或末帧，才能和输入参考图对比'}
            onClick={() => setView('compare')}
          >
            <Columns2 size={15} />
            滑动对比
          </button>
          <button type="button" aria-pressed={mode === 'ruler'} onClick={() => setView('ruler')}>
            <Ruler size={15} />
            杯口标尺
          </button>
        </div>
        <span>第 {current.n + 1} / 121 帧</span>
      </div>
      <div className="fmc-board">
        <img src={shot(index)} alt={'黑色咖啡杯样片 · ' + seconds(current.n)} draggable={false} />
        {mode === 'compare' && current.reference && (
          <ImageWipe
            key={current.n}
            src={current.reference}
            rim={current.rim}
            label={index ? '尾帧参考' : '首帧参考'}
          />
        )}
        {mode === 'ruler' && <RimGauge rim={current.rim} />}
      </div>
      <div className="fmc-strip" role="group" aria-label="选择检查点，可用左右方向键切换">
        {checkpoints.map((point, i) => (
          <button
            type="button"
            key={point.n}
            aria-label={'看第 ' + (point.n + 1) + ' 帧'}
            aria-pressed={i === index}
            aria-description={seconds(point.n) + '，' + point.title + (seen.includes(i) ? '，已选看' : '')}
            onClick={() => visit(i)}
            onKeyDown={(event) => navigate(event, i)}
          >
            <img src={shot(i)} alt="" draggable={false} />
            {seen.includes(i) && <Check aria-hidden="true" size={16} />}
            <span>{seconds(point.n)}</span>
          </button>
        ))}
      </div>
      <div className="fmc-copy" aria-live="polite" aria-atomic="true">
        <strong>
          <span>第 {current.n + 1} 帧</span>
          {current.title}
        </strong>
        {current.note}
      </div>
    </div>
  );
}

export { checkpoints, shot, width, height, fps, seconds };
