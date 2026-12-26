import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import { ArrowRight, BookOpen, Layers, Plus, X } from 'lucide-react';
import { LessonFilm } from './LessonFilm';
import { DepthPoster } from './DepthPoster';
import { assets, standard, safePlan, type Plan } from './depth-model';
import { stages, phaseAt, targetRegion, regionTip, areaPrompt, type Region } from './depth-guide';
import { depthFilm } from './depth-film';
import './depth-lab.css';

const pct = (v: number) => v + '%';
function bounds(b: Region): CSSProperties {
  return {
    left: pct(b.left / 12.8),
    top: pct(b.top / 9.6),
    width: pct((b.right - b.left) / 12.8),
    height: pct((b.bottom - b.top) / 9.6),
  };
}
const original = { left: 571, top: 531, right: 696, bottom: 722 };
const studio = { left: 448, top: 182, right: 839, bottom: 790 };
const focusTabs = ['画面占比', '同宽看主体', '银色顶盖', '发声孔'] as const;
const captions = [
  '两张图都是横向 4:3。音箱从画宽的约一成变成三成，顶盖上方的空间反而少了。大标题不一定能原样搬过来。',
  '把两只音箱放到相近宽度。客厅图里的音箱只有约 125 像素宽，放大后会模糊。外形相近，还需要对照核准的产品图。',
  '金属顶面的可见面积和高光方向会随角度与光线变化。沿着外圈看一圈，检查椭圆有没有断开。',
  '两张图都能看出四排孔。把目光移到最右端。孔阵收尾的位置接近，低清的原图无法确认每一个孔。',
];
function ProductCheck({ next }: { next?: () => void }) {
  const [focus, pick] = useState(0);
  return (
    <div className="dp-grid">
      <div className="dp-line" role="group" aria-label="选择产品检查位置">
        {focusTabs.map((name, i) => (
          <button key={name} className="dp-btn" aria-pressed={focus === i} onClick={() => pick(i)}>
            {name}
          </button>
        ))}
      </div>
      <div className="dp-pair">
        {[original, studio].map((box, i) => {
          const w = box.right - box.left,
            h = box.bottom - box.top;
          const width = [1280, w * 1.38, w * 0.96, w * 0.81][focus];
          const cx = focus === 0 ? 640 : box.left + w * (focus === 3 ? 0.347 : 0.5);
          const cy = focus === 0 ? 480 : box.top + h * [0, 0.5, 0.125, 0.42][focus];
          const height = width * (focus === 1 ? 1.24 : 0.75);
          const style = {
            width: pct((1280 * 100) / width),
            height: pct((960 * 100) / height),
            left: pct(50 - (cx * 100) / width),
            top: pct(50 - (cy * 100) / height),
          };
          return (
            <figure key={i}>
              <div style={{ aspectRatio: width / height }}>
                <img
                  alt={(i ? '影棚' : '客厅') + ' · ' + focusTabs[focus]}
                  src={i ? assets.studio : assets.room}
                  style={style}
                  draggable={false}
                />
                {!focus && <i style={bounds(box)} />}
              </div>
              <figcaption>
                {i ? '影棚样片' : '客厅主图'}
                {!focus && <small>主体约占画宽 {i ? '31%' : '10%'}</small>}
              </figcaption>
            </figure>
          );
        })}
      </div>
      <p role="status">{captions[focus]}</p>
      {next && (
        <div className="dp-line">
          <button className="dp-btn dp-main" onClick={next}>
            试排影棚海报
            <ArrowRight size={15} />
          </button>
          <small>使用手工准备的图层</small>
        </div>
      )}
    </div>
  );
}
export function DepthExample({ start }: { start?: () => void }) {
  const [tab, change] = useState(0);
  return (
    <section className="dp-lab dp-grid" aria-label="影棚音箱主视觉">
      <div className="dp-line dp-spread">
        <strong>听见层次</strong>
        <div className="dp-line">
          {['成稿', '初稿', '对照产品'].map((n, i) => (
            <button key={n} className="dp-btn" onClick={() => change(i)} aria-pressed={tab === i}>
              {n}
            </button>
          ))}
        </div>
      </div>
      {tab === 2 ? (
        <ProductCheck />
      ) : (
        <>
          <div className="dp-proof">
            <img
              width="1280"
              height="960"
              alt={tab ? '初稿 · 浅绿字母盖住银色顶盖' : '成稿 · 音箱挡住部分浅绿字母，标题在左侧'}
              src={'/learn/kits/studio-' + (tab ? 'start' : 'end') + '.png'}
            />
          </div>
          <p>
            {tab
              ? 'ECHO 排在最上面，字母压住了金属顶盖。把字往后移一层，主体就会重新露出来。'
              : '银色顶盖挡住了大字的一部分。真正要读清的四个字留在产品左侧。切换到初稿，看层序改变了什么。'}
          </p>
        </>
      )}
      {start && (
        <div className="dp-line">
          <button onClick={start} className="dp-btn dp-main">
            <Layers size={15} />
            试做图文穿插
          </button>
          <small>本机练习 · 无需生成</small>
        </div>
      )}
    </section>
  );
}
function Film({ leave }: { leave: () => void }) {
  const v = useRef<HTMLVideoElement>(null),
    query = new URLSearchParams(location.search);
  return (
    <div className="dp-grid">
      <div className="dp-line dp-spread">
        <strong>普通画布 · 从初稿到交付</strong>
        <button className="dp-btn" onClick={leave}>
          <X size={15} />
          关闭演示
        </button>
      </div>
      <p>用准备好的分层稿实操。看大字、音箱和投影的先后，再试一次另存和导出。</p>
      <LessonFilm
        video={v}
        course={{ video: '', recording: depthFilm }}
        step={Number(query.get('chapter')) - 1}
        cueMs={query.has('cue') ? Number(query.get('cue')) : undefined}
        practice={{ label: '回到试排', open: leave }}
      />
    </div>
  );
}
type Branch = { attached: boolean; request: string };
function Wire({
  state,
  change,
  guide,
  next,
}: {
  state: Branch;
  change: (s: Branch) => void;
  guide: string;
  next: () => void;
}) {
  const linked = state.attached;
  const [show, toggle] = useState(false);
  return (
    <div className="dp-grid">
      <strong>先换场景，再想文字放哪里</strong>
      <div className="dp-wire">
        <figure>
          <img src={assets.room} alt="客厅里的鼠尾草绿音箱" />
          <figcaption>客厅主图</figcaption>
        </figure>
        <ArrowRight size={19} />
        <button
          className="dp-branch"
          aria-pressed={linked}
          aria-label={linked ? '断开主图' : '从主图接出图片'}
          onClick={() => change({ ...state, attached: !linked })}
        >
          {linked ? (
            <>
              <span>
                <img alt="" src={assets.room} />
                <X size={15} />
              </span>
              已接入客厅主图
            </>
          ) : (
            <>
              <Plus size={20} />
              接出图片
            </>
          )}
        </button>
      </div>
      <div className="dp-line">
        <button className="dp-btn" onClick={() => toggle(!show)} aria-expanded={show}>
          <Layers size={15} />
          这里要先分层吗？
        </button>
      </div>
      {show && (
        <div className="dp-note">
          本次先从客厅整图演练换场景。接出图片会得到一张新的平面图。要把文字塞到背后，先核对产品，再单独分出主体。主站这节课里直接拆分可能出现预设花展素材。
        </div>
      )}
      {linked ? (
        <>
          <label className="dp-label">
            换背景说明
            <textarea
              rows={4}
              maxLength={640}
              value={state.request}
              onChange={(e) => change({ ...state, request: e.target.value })}
              placeholder="保留什么？把客厅换成哪里？标题要留多少空间？"
            />
          </label>
          <div className="dp-line">
            <button className="dp-btn" onClick={() => change({ ...state, request: guide })}>
              一键填入示例提示词
            </button>
            <button disabled={!state.request.trim()} className="dp-btn dp-main" onClick={next}>
              查看影棚样片
              <ArrowRight size={15} />
            </button>
          </div>
          <small>内容可以自己改。下一步展示固定样片，文字不会送到模型。</small>
        </>
      ) : (
        <p>主站点原图右侧的加号，选「图片」。在这里点「接出图片」，看新节点收到的是哪张图。</p>
      )}
    </div>
  );
}
function Mask({
  box,
  set,
  copy,
  write,
  next,
}: {
  box?: Region;
  set: (b?: Region) => void;
  copy: string;
  write: (s: string) => void;
  next: () => void;
}) {
  const origin = useRef<{ x: number; y: number; id: number }>();
  function position(e: PointerEvent<HTMLDivElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: Math.round(Math.max(0, Math.min(1, (e.clientX - rect.x) / rect.width)) * 1280),
      y: Math.round(Math.max(0, Math.min(1, (e.clientY - rect.y) / rect.height)) * 960),
    };
  }
  function update(e: PointerEvent<HTMLDivElement>) {
    const p = origin.current;
    if (!p || p.id !== e.pointerId) return;
    const q = position(e);
    set({
      left: Math.min(p.x, q.x),
      top: Math.min(p.y, q.y),
      right: Math.max(p.x, q.x),
      bottom: Math.max(p.y, q.y),
    });
  }
  const message = regionTip(box);
  return (
    <div className="dp-grid">
      <strong>练习自定义拆分 · 框住音箱</strong>
      <p>把产品框完整，影子留给下一层。这里练习一个区域，不会提交拆分或生成素材。</p>
      <div
        className="dp-mask"
        role="group"
        aria-label="在影棚图上拖出区域"
        onPointerDown={(e) => {
          if (!e.isPrimary || e.button !== 0) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          origin.current = { ...position(e), id: e.pointerId };
          update(e);
        }}
        onPointerMove={update}
        onPointerUp={(e) => {
          update(e);
          if (origin.current?.id === e.pointerId) origin.current = undefined;
        }}
        onLostPointerCapture={() => {
          origin.current = undefined;
        }}
      >
        <img alt="深色影棚中的音箱" width={1280} height={960} draggable={false} src={assets.studio} />
        {box && (
          <div className="dp-region" style={bounds(box)}>
            <span>1</span>
          </div>
        )}
      </div>
      <div className="dp-line">
        <button className="dp-btn" onClick={() => set({ ...targetRegion })}>
          用示例框
        </button>
        <button className="dp-btn" disabled={!box} onClick={() => set()}>
          清除框选
        </button>
        {box && (
          <small>
            {box.right - box.left} × {box.bottom - box.top} 像素
          </small>
        )}
      </div>
      <div role="status" className="dp-note">
        {message || '顶盖、机身和底座都在框里。框选只告诉模型看哪里，边缘仍需单独检查。'}
      </div>
      {box && (
        <details>
          <summary>微调四条边</summary>
          <div className="dp-adjustments">
            {(['left', 'top', 'right', 'bottom'] as const).map((key, i) => {
              const min = [0, 0, box.left + 1, box.top + 1][i],
                max = [box.right - 1, box.bottom - 1, 1280, 960][i];
              return (
                <label className="dp-adjust" key={key}>
                  {['左边', '上边', '右边', '下边'][i]}
                  <input
                    type="range"
                    min={min}
                    max={max}
                    value={box[key]}
                    onChange={(e) => set({ ...box, [key]: e.target.valueAsNumber })}
                  />
                  {box[key]}
                </label>
              );
            })}
          </div>
        </details>
      )}
      <label className="dp-label">
        拆分说明 {box ? '· 【区域1】' : ''}
        <textarea value={copy} maxLength={320} rows={3} onChange={(e) => write(e.target.value)} />
      </label>
      <small>
        主站先点「框选内容」再拖动。框选产生的区域标记和框是关联的，替换整段文字可能连框一起删掉。自定义的张数包含底图。
      </small>
      <div className="dp-line">
        <button className="dp-btn" onClick={() => write(areaPrompt)}>
          填入拆分示例
        </button>
        <button className="dp-btn dp-main" onClick={next}>
          回到分层稿
          <ArrowRight size={15} />
        </button>
      </div>
    </div>
  );
}
const stagingKey = 'tupu.learn.studio.attempt.v1';
function restore(): Plan | undefined {
  try {
    const prior = sessionStorage.getItem(stagingKey);
    if (prior) return safePlan(JSON.parse(prior));
  } catch {}
}
type Props = {
  step: number;
  active: boolean;
  exercise: boolean;
  start: () => void;
  move: (step: number) => void;
  watch?: (step: number) => void;
  guide: string;
};
export function DepthLab({ step, active, exercise, start, move, watch, guide }: Props) {
  const [branch, change] = useState<Branch>();
  const [art, setArt] = useState<Plan | undefined>(restore);
  useEffect(() => {
    if (!art) return;
    try {
      sessionStorage.setItem(stagingKey, JSON.stringify(art));
    } catch {}
  }, [art]);
  const [region, setRegion] = useState<Region>();
  const [note, setNote] = useState('');
  const [film, show] = useState(() => exercise && new URLSearchParams(location.search).has('studio'));
  const section = useRef<HTMLElement>(null);
  const part = phaseAt(step);
  const defaultArt = useRef({ start: standard(), final: standard(true) });
  const draft = art || (part === 4 ? defaultArt.current.final : defaultArt.current.start);
  const wire = branch ?? { attached: step >= 6, request: '' };
  function position() {
    if (section.current && section.current.getBoundingClientRect().top < 0)
      section.current.scrollIntoView({ block: 'start' });
  }
  function jump(i: number) {
    if ((part === 2 || part === 4) && !art) setArt(draft);
    move(i);
    position();
  }
  function toggle(on: boolean) {
    const u = new URL(location.href);
    for (const key of ['chapter', 'cue', 'step', 'studio']) u.searchParams.delete(key);
    if (on) u.searchParams.set('studio', '1');
    else u.searchParams.set('step', '9');
    history.replaceState(null, '', u);
    if (!on && part !== 2) jump(8);
    show(on);
    position();
  }
  useEffect(() => {
    if (!exercise || !active) show(false);
  }, [exercise, active]);
  if (!active) return null;
  if (!exercise) return <DepthExample start={start} />;
  return (
    <section ref={section} aria-label="音箱分层工作室" className="dp-lab dp-grid">
      {film ? (
        <Film leave={() => toggle(false)} />
      ) : (
        <>
          <div className="dp-line dp-spread">
            <strong>音箱主视觉 · 本机练习</strong>
            {watch && (
              <button className="dp-btn" onClick={() => watch(step)}>
                <BookOpen size={15} />
                看这一章
              </button>
            )}
          </div>
          <div className="dp-tabs">
            {stages.map(([name, idx], i) => (
              <button className="dp-btn" key={name} aria-pressed={i === part} onClick={() => jump(idx)}>
                {name}
              </button>
            ))}
          </div>
          {part === 0 && <Wire state={wire} change={change} guide={guide} next={() => jump(7)} />}
          {part === 1 && <ProductCheck next={() => jump(8)} />}
          {(part === 2 || part === 4) && (
            <DepthPoster
              key={part}
              plan={draft}
              update={setArt}
              delivery={part === 4}
              sample={!art}
              film={() => toggle(true)}
              move={jump}
            />
          )}
          {part === 3 && (
            <Mask box={region} set={setRegion} copy={note} write={setNote} next={() => jump(8)} />
          )}
        </>
      )}
    </section>
  );
}
