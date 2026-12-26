import { useEffect, useMemo, useState, useRef } from 'react';
import { Download, GripVertical } from 'lucide-react';
import { photoBlob } from './pitch-slide';
import { saveFile } from './depth-render';
import { type Recipe, frame, regions } from './facade-model';
import { type Study, type Work, type Result } from './facade-pixels';

// Recompute the comparison only while the proof is open. Both versions start
// with the same decoded pixels, even when comparing the original and a preset.
type Props = { study: Study; work: Work; out: Result; zone: number };
function delta(a: HTMLCanvasElement, b: HTMLCanvasElement) {
  const pixels = (x: HTMLCanvasElement) =>
    new Uint32Array(x.getContext('2d')!.getImageData(0, 0, frame.w, frame.h).data.buffer);
  const first = pixels(a),
    second = pixels(b);
  let count = 0,
    x0 = frame.w,
    x1 = 0,
    y0 = frame.h,
    y1 = 0;
  for (let i = 0; i < first.length; i++) {
    if (first[i] === second[i]) continue;
    count++;
    const x = i % frame.w,
      y = Math.floor(i / frame.w);
    if (x < x0) x0 = x;
    if (x > x1) x1 = x;
    if (y < y0) y0 = y;
    y1 = y;
  }
  return { count, extent: count ? x1 - x0 + 1 + ' × ' + (y1 - y0 + 1) : '' };
}
function details(plan: Recipe) {
  const g = plan.grade,
    local = plan.localGrade;
  return [
    '色温 ' + g.temperature,
    '亮度 ' + g.brightness,
    '对比 ' + g.contrast,
    '饱和 ' + g.saturation,
    local?.strokes.length ? '局部 ' + local.strokes.length + ' 笔' : '无局部笔迹',
  ].join('   ');
}
function sheet(pairs: [HTMLCanvasElement, Recipe, string][], zone: number) {
  const c = document.createElement('canvas');
  c.width = 1920;
  c.height = 1432;
  const ctx = c.getContext('2d')!;
  const ink = '#212428',
    soft = '#61666e';
  const text = (value: string, x: number, y: number, size: number, weight = 500, color = ink) => {
    ctx.font = weight + ' ' + size + 'px -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.fillStyle = color;
    ctx.fillText(value, x, y);
  };
  ctx.fillStyle = '#F8F8F6';
  ctx.fillRect(0, 0, c.width, c.height);
  text('Tupu   /   建筑摄影', 64, 68, 25, 600);
  text('美术馆外景调色对照', 64, 147, 55, 600);
  const date = '原图 1280 × 960     /     同位置取样';
  ctx.textAlign = 'right';
  text(date, 1856, 145, 26, 450, soft);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#d5d7d7';
  ctx.fillRect(64, 181, 1792, 2);
  for (const [i, [photo, draft, title]] of pairs.entries()) {
    const x = i ? 980 : 64;
    text((i ? 'B     ' : 'A     ') + title, x, 242, 32, 600);
    ctx.drawImage(photo, x, 272, 876, 657);
    text(details(draft), x, 977, 25, 450, soft);
    const side = zone === 1 ? 0 : 1;
    for (const [j, index] of [zone, side].entries()) {
      const column = x + j * 448;
      const [sx, sy, sw, sh] = regions[index].crop;
      ctx.drawImage(photo, sx, sy, sw, sh, column, 1020, 428, 248);
      text(regions[index].name, column, 1310, 25, 500);
    }
  }
  ctx.fillStyle = '#d5d7d7';
  ctx.fillRect(64, 1348, 1792, 2);
  text('看稿时检查门框、玻璃和天空。请另取原尺寸文件交付。', 64, 1399, 24, 450, soft);
  return c;
}
const names = ['原片', '去掉局部', '记住的稿'];
function Review({ study, work, out, zone }: Props) {
  const [choice, select] = useState(work.saved ? 2 : out.mask ? 1 : 0),
    [pos, adjust] = useState(50),
    [zoom, enlarge] = useState(true);
  const [msg, note] = useState('');
  const ref = useRef<HTMLCanvasElement>(null);
  const selected = (choice === 2 && !work.saved) || (choice === 1 && !out.mask) ? 0 : choice;
  const previous = useMemo(() => {
    const draft =
      selected === 2 && work.saved
        ? work.saved
        : selected === 1
          ? { grade: work.draft.grade }
          : { grade: study.engine.defaultGrade() };
    return { draft, canvas: study.engine.gradedImage(study.base, frame, draft) };
  }, [study, selected, work.saved, work.draft.grade]);
  const stats = useMemo(() => delta(previous.canvas, out.canvas), [previous, out]);
  const [x, y, w, h] = zoom ? regions[zone].crop : [0, 0, frame.w, frame.h];
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(out.canvas, x, y, w, h, 0, 0, w, h);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, (w * pos) / 100, h);
    ctx.clip();
    ctx.drawImage(previous.canvas, x, y, w, h, 0, 0, w, h);
    ctx.restore();
  }, [x, y, w, h, previous, out, pos]);
  async function download() {
    try {
      const image = sheet(
        [
          [previous.canvas, previous.draft, names[selected]],
          [out.canvas, work.draft, '当前稿'],
        ],
        zone,
      );
      saveFile(await photoBlob(image), '美术馆调色对照.png');
      note('已准备对照 PNG。另去交付页下载原尺寸调色稿。');
    } catch {
      note('对照图未导出。请再试一次。');
    }
  }
  return (
    <div className="tp-grid fc-gap">
      <div role="group" className="tp-seg" aria-label="对照左图">
        {names.map((s, k) => (
          <button
            key={s}
            disabled={(k === 1 && !out.mask) || (k === 2 && !work.saved)}
            aria-pressed={selected === k}
            onClick={() => {
              select(k);
              note('');
            }}
          >
            {s}
          </button>
        ))}
      </div>
      <div className="tp-photo fc-view" style={{ aspectRatio: w + '/' + h }}>
        <canvas ref={ref} width={w} height={h} role="img" aria-label="美术馆同位置对照" />
        {pos > 18 && <span className="tp-chip">{names[selected]}</span>}
        {pos < 82 && <span className="tp-chip tp-end">当前稿</span>}
        <span className="tp-split" style={{ left: pos + '%' }}>
          <GripVertical />
        </span>
        <input aria-label="核对调色变化" type="range" value={pos} onChange={(e) => adjust(+e.target.value)} />
      </div>
      <div className="tp-row tp-sides">
        <button className="tp-btn" onClick={() => enlarge(!zoom)}>
          {zoom ? '退到整张图' : '放大' + regions[zone].name}
        </button>
        <button className="tp-btn" onClick={download} disabled={!stats.count}>
          <Download size={15} />
          导出对照 PNG
        </button>
      </div>
      <small role="status">
        {stats.count
          ? '整幅有 ' +
            stats.count.toLocaleString('zh-CN') +
            ' 个像素不同，变化范围的外框为 ' +
            stats.extent +
            ' 像素。'
          : '两张图的像素相同。试着调一个参数，或换一张左图。'}
      </small>
      <small>
        {msg ||
          '在上面切换要放大的位置。「去掉局部」只暂时隐藏左图笔迹。想并排看两稿，先记住一稿再调另一稿。'}
      </small>
    </div>
  );
}
export function FacadeProof(props: Props) {
  const [open, toggle] = useState(false);
  return (
    <details className="fc-method" open={open} onToggle={(e) => toggle(e.currentTarget.open)}>
      <summary>拖动对比两稿，导出看稿图</summary>
      {open && <Review {...props} />}
    </details>
  );
}
