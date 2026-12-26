import { FacadeProof } from './FacadeProof';
import { useEffect, useRef, useState } from 'react';
import { GripVertical, ArrowRight, Undo2, Redo2 } from 'lucide-react';
import {
  raw,
  finalShot,
  sunset,
  regions,
  orders,
  fields,
  house,
  curveStudy,
  facadeEditor,
  frame,
  type Grade,
  type Recipe,
  type Stats,
} from './facade-model';
import { copyForEditor, retrieve, type Study, type Result, type Work } from './facade-pixels';
import './tulip.css';
import './facade.css';

type Photo = string | HTMLCanvasElement;
export function PhotoView({
  photo,
  zone,
  label,
  mask,
}: {
  photo: Photo;
  zone?: number;
  label: string;
  mask?: HTMLCanvasElement;
}) {
  const c = useRef<HTMLCanvasElement>(null);
  const region = zone !== undefined ? regions[zone].crop : undefined;
  const [x, y, w, h] = region || [0, 0, frame.w, frame.h];
  useEffect(() => {
    if (typeof photo === 'string' || !c.current) return;
    const ctx = c.current.getContext('2d')!;
    ctx.drawImage(photo, x, y, w, h, 0, 0, w, h);
    if (mask) {
      ctx.globalAlpha = 0.55;
      ctx.drawImage(mask, x, y, w, h, 0, 0, w, h);
      ctx.globalAlpha = 1;
    }
  }, [photo, mask, x, y, w, h]);
  return (
    <div className="fc-photo" style={{ aspectRatio: w + '/' + h }}>
      {typeof photo === 'string' ? (
        <img
          alt={label}
          src={photo}
          style={{ width: 128000 / w + '%', left: (-100 * x) / w + '%', top: (-100 * y) / h + '%' }}
        />
      ) : (
        <canvas ref={c} role="img" aria-label={label} width={w} height={h} />
      )}
    </div>
  );
}
const labels = ['天空近白', '门洞近黑', '墙面红蓝差', '玻璃亮度'];
function reading(m: Stats, i: number) {
  return i === 0
    ? m.white.toFixed(2) + '%'
    : i === 1
      ? m.black.toFixed(2) + '%'
      : i === 2
        ? m.warmth.toFixed(1)
        : m.mean.toFixed(1);
}
function Detail({
  photo,
  label,
  baseline,
  current,
  zone,
  set,
}: {
  photo: Photo;
  label: string;
  baseline?: Stats[];
  current?: Stats[];
  zone: number;
  set: (i: number) => void;
}) {
  return (
    <div className="tp-grid fc-gap">
      <div className="tp-row tp-sides">
        <strong>看细节</strong>
        <div className="tp-row">
          {regions.map((r, i) => (
            <button key={i} className="tp-btn" aria-pressed={i === zone} onClick={() => set(i)}>
              {r.name}
            </button>
          ))}
        </div>
      </div>
      <div className="tp-duo">
        {([raw, photo] as const).map((src, k) => (
          <div className="fc-detail" key={k}>
            <PhotoView photo={src} zone={zone} label={regions[zone].name + (k ? label : '原片')} />
            <div className="tp-row tp-sides">
              <span>{k ? label : '原片'}</span>
              <b>{(k ? current : baseline) && reading((k ? current : baseline)![zone], zone)}</b>
            </div>
          </div>
        ))}
      </div>
      <small>
        {baseline && labels[zone] + ' · '}
        {regions[zone].hint}
      </small>
    </div>
  );
}
export function FacadeExample({ start }: { start?: () => void }) {
  const [brief, choose] = useState(0),
    [pos, slide] = useState(56),
    [zone, focus] = useState(1);
  const right = brief ? sunset : finalShot;
  const label = brief ? '夕阳样片' : '调色实稿';
  return (
    <section className="tp-box tp-grid" aria-label="美术馆外景对照">
      <div className="tp-row tp-sides">
        <strong>美术馆要交两张图</strong>
        <span className="tp-tag">1280 × 960</span>
      </div>
      <div className="tp-seg" role="group" aria-label="交稿用途">
        {orders.map(([t], i) => (
          <button
            key={t}
            onClick={() => {
              choose(i);
              focus(i ? 3 : 1);
              slide(i ? 45 : 56);
            }}
            aria-pressed={brief === i}
          >
            {t}
          </button>
        ))}
      </div>
      <p>{orders[brief][1]}</p>
      <div className="tp-photo">
        <img src={right} alt={label} />
        <img
          className="tp-top"
          src={raw}
          alt="美术馆阴天原片"
          style={{ clipPath: 'inset(0 ' + (100 - pos) + '% 0 0)' }}
        />
        {pos > 10 && <span className="tp-chip">原片</span>}
        {pos < 84 && <span className="tp-chip tp-end">{label}</span>}
        <span className="tp-split" style={{ left: pos + '%' }}>
          <GripVertical />
        </span>
        <input
          type="range"
          min="0"
          max="100"
          value={pos}
          aria-label="对比美术馆原片与交稿"
          onChange={(e) => slide(+e.target.value)}
        />
      </div>
      <small>
        {brief
          ? '主站课程回放的固定样片。画面多了夕阳和投影，像素尺寸没变。'
          : '主站编辑器实调导出的 PNG。看门洞里地面亮了多少，再比一下水泥墙。'}
      </small>
      <Detail photo={right} label={label} zone={zone} set={focus} />
      {start && (
        <button className="tp-btn tp-main" onClick={start}>
          自己试调色 <ArrowRight size={15} />
        </button>
      )}
    </section>
  );
}
export type Tools = {
  study: Study;
  out: Result;
  work: Work;
  update: (next: Partial<Work>) => void;
  move: (i: number) => void;
  film: () => void;
};
export function GradeDesk({
  study,
  out,
  work,
  update,
  move,
  film,
  undo,
  redo,
  receive,
}: Tools & { undo?: () => void; redo?: () => void; receive: boolean }) {
  const { engine, base } = study,
    { draft } = work;
  const [zone, focus] = useState(0),
    [view, look] = useState(0),
    [note, tell] = useState(''),
    [local, setLocal] = useState(false);
  const scoped = local && !!draft.localGrade;
  const grade = scoped ? draft.localGrade!.grade : draft.grade;
  const preset = engine.matchPresetKey(grade);
  function change(next: Recipe, message = '') {
    update({ draft: next });
    tell(message);
    look(0);
  }
  function adjust(g: Grade) {
    if (scoped) change({ ...draft, localGrade: { ...draft.localGrade!, grade: g } });
    else change({ ...draft, grade: g });
  }
  function select(k: number) {
    setLocal(false);
    focus(1);
    change(
      house(engine.defaultGrade, k === 0),
      k === 0
        ? '第一稿用一笔大笔刷，门框也被提亮了。放大看门洞右边。'
        : '第二稿用两笔小笔刷，把局部亮度从 19 减到 9。看看右侧门框。',
    );
  }
  function edit() {
    try {
      copyForEditor(draft);
      location.assign(facadeEditor);
    } catch {
      tell('浏览器没有存下副本。请先下载调色稿或允许本站使用本地存储。');
    }
  }
  function pull() {
    try {
      const v = retrieve(engine);
      setLocal(false);
      focus(1);
      change(v, '已取回编辑器保存的调色和笔迹。可撤销。');
    } catch (e) {
      tell(e instanceof Error ? e.message : '无法取回调色。');
    }
  }
  const marker = view === 2 ? out.mask : undefined;
  const examples = [
    house(engine.defaultGrade, true),
    house(engine.defaultGrade),
    curveStudy(engine.defaultGrade),
  ];
  const chosen = examples.findIndex((s) => JSON.stringify(s) === JSON.stringify(draft));
  const curve = () => {
    setLocal(false);
    focus(0);
    change(
      examples[2],
      '实录里把色温调到 16，对比度调到 12。曲线中点不变，左端提到 16，右端压到 236。带这稿去编辑，在进阶里继续调。',
    );
  };
  const label = view === 1 ? '阴天原片' : marker ? '局部范围' : scoped ? '局部叠在整张图上' : '当前稿';
  return (
    <>
      <div className="tp-row tp-sides">
        <strong>给水泥墙去蓝，留住门洞细节</strong>
        <button className="tp-btn" onClick={film}>
          看调色实录
        </button>
      </div>
      {receive && (
        <div className="tp-pad tp-grid fc-gap">
          <b>已回到课堂。要对照刚才的编辑稿吗？</b>
          <p>取回最近保存的整张调色和局部涂抹。编辑器里没有保存的修改不会跟过来。</p>
          <button className="tp-btn" onClick={pull}>
            取回编辑稿
          </button>
          {note && <small role="status">{note}</small>}
        </div>
      )}
      <div className="fc-desk">
        <div className="tp-grid fc-gap">
          <div className="fc-stage">
            <PhotoView photo={view === 1 ? base.src : out.canvas} mask={marker} label={label} />
            <span className="tp-chip">{label}</span>
          </div>
          <div className="tp-seg" aria-label="调色预览" role="group">
            {['当前效果', '看原片', '看涂抹范围'].map((t, i) => (
              <button
                key={t}
                disabled={i === 2 && !out.mask}
                onClick={() => look(i)}
                aria-pressed={i === view}
              >
                {t}
              </button>
            ))}
          </div>
          <div className="fc-meters" role="group" aria-label="局部取样">
            {[0, 1, 2].map((i) => (
              <button className="tp-btn" key={i} aria-pressed={zone === i} onClick={() => focus(i)}>
                <span>{labels[i]}</span>
                <b>{reading(out.metrics[i], i)}</b>
              </button>
            ))}
          </div>
          <small>
            {chosen === 0
              ? '第一稿的笔刷较大。点「看涂抹范围」找出越过门框的部分。'
              : chosen === 1
                ? '第二稿用两笔把范围收回门洞。放大看右侧门框，再检查交付。'
                : chosen === 2
                  ? '这版仅用整张调色。点「带这稿去编辑」，在「进阶」看 RGB 曲线两端的变化。'
                  : out.metrics[0].white > 5
                    ? '云层里有大块接近白色。试试降低对比度，再看天空。'
                    : out.metrics[1].black > 10
                      ? '门洞的暗面快连成一片了。试试第二稿，或降低对比度。'
                      : '先试「通透」，看天空和门洞。再把两次局部试调和实录里的曲线稿放在一起比较。'}
          </small>
        </div>
        <div className="tp-grid fc-gap">
          <div className="tp-seg">
            {['第一稿', '第二稿'].map((t, i) => (
              <button key={t} aria-pressed={chosen === i} onClick={() => select(i)}>
                {t}
              </button>
            ))}
            <button aria-pressed={chosen === 2} onClick={curve}>
              曲线稿
            </button>
            <button
              onClick={() => {
                setLocal(false);
                change({ grade: engine.defaultGrade() }, '已回原片，可撤销。');
              }}
            >
              从头调
            </button>
          </div>
          <div className="tp-seg" role="group" aria-label="调整范围">
            <button aria-pressed={!scoped} onClick={() => setLocal(false)}>
              整张图
            </button>
            <button
              aria-pressed={scoped}
              onClick={() => {
                setLocal(true);
                focus(1);
                if (!draft.localGrade)
                  change(
                    { ...draft, localGrade: house(engine.defaultGrade).localGrade },
                    '已加上门洞处的两笔，亮度 9。到编辑器里可以自己涂。',
                  );
              }}
            >
              门洞局部
            </button>
          </div>
          <div className="fc-presets" role="group" aria-label="预设滤镜">
            {engine.GRADE_PRESETS.map((p) => (
              <button
                key={p.key}
                title={p.hint}
                className="tp-btn"
                aria-pressed={p.key === preset}
                onClick={() => adjust(p.grade)}
              >
                {p.label}
              </button>
            ))}
          </div>
          {fields.map(([key, name]) => (
            <label className="tp-slider" key={key}>
              {name}
              <input
                type="range"
                aria-label={name}
                min="-100"
                max="100"
                value={grade[key]}
                onChange={(e) => adjust({ ...grade, [key]: +e.target.value })}
              />
              <b>{grade[key]}</b>
            </label>
          ))}
          <div className="tp-row tp-sides">
            <button
              className="tp-btn"
              aria-label="撤销调色"
              title="撤销调色"
              disabled={!undo}
              onClick={() => {
                undo?.();
                look(0);
                tell('已撤销。');
              }}
            >
              <Undo2 size={15} />
            </button>
            <button
              className="tp-btn"
              disabled={!redo}
              aria-label="重做调色"
              title="重做调色"
              onClick={() => {
                redo?.();
                look(0);
                tell('已重做。');
              }}
            >
              <Redo2 size={15} />
            </button>
            <button
              className="tp-btn"
              onClick={() => {
                update({ saved: draft });
                tell('已记住这一稿，再记一次会替换。');
              }}
            >
              记住这稿
            </button>
            <button
              className="tp-btn"
              disabled={!work.saved}
              onClick={() => {
                if (work.saved) change(work.saved, '已取回记住的版本。');
              }}
            >
              调回来
            </button>
          </div>
          {scoped && (
            <button
              className="tp-text"
              onClick={() => {
                setLocal(false);
                change({ grade: draft.grade }, '局部笔迹和参数已移除。整张调色仍在。');
              }}
            >
              清除局部
            </button>
          )}
          <small>
            {scoped ? '预设只替换涂抹区的参数。点「原图」保留笔迹。' : '预设会替换整张图的参数。'}
            {!scoped && out.mask ? '局部调色仍在。' : ''}
          </small>
        </div>
      </div>
      {!receive && note && (
        <div className="tp-pad" role="status">
          {note}
        </div>
      )}
      <Detail
        photo={out.canvas}
        label="当前稿"
        zone={zone}
        set={focus}
        baseline={study.reference}
        current={out.metrics}
      />
      <FacadeProof study={study} work={work} out={out} zone={zone} />
      <details className="fc-method">
        <summary>读数怎么来的？</summary>
        <div className="fc-hist" role="img" aria-label="当前稿亮度分布，左暗右亮">
          {out.bins.map((n, i) => (
            <i key={i} style={{ height: Math.max(0.8, n * 100) + '%' }} />
          ))}
        </div>
        <small>
          在图中固定区域取样。按 RGB 亮度加权，天空高于 249 算近白，门洞低于 6
          算近黑。墙面比较红、蓝通道均值，负数偏蓝。玻璃显示平均亮度。数值只用于比较同一处，不能单独决定画面好坏。
        </small>
      </details>
      <div className="tp-grid tp-pad fc-gap">
        <strong>亲手涂门洞</strong>
        <p>
          带当前稿到本机图片编辑器。选「局部涂抹」，试画两笔，调亮后标记会自动隐藏。点「完成」再「保存修改」。回课堂可取回整张调色和局部笔迹。
        </p>
        <div className="tp-row">
          <button className="tp-btn" onClick={edit}>
            带这稿去编辑
          </button>
          {!receive && (
            <button className="tp-btn" onClick={pull}>
              取回编辑稿
            </button>
          )}
        </div>
      </div>
      <div className="tp-row tp-sides">
        <button className="tp-btn" onClick={() => move(7)}>
          试另一份换光要求
        </button>
        <button className="tp-btn tp-main" onClick={() => move(12)}>
          检查交付 <ArrowRight size={15} />
        </button>
      </div>
    </>
  );
}
