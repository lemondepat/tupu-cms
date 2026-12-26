import { useEffect, useRef, useState } from 'react';
import { ArrowRight, BookOpen, Check, Clapperboard, Film, Plus, RotateCcw, X } from 'lucide-react';
import { FrameSheet } from './frame-sheet';
import { FrameCompare } from './frame-compare';
import { FrameDesk } from './FrameDesk';
import { LessonFilm } from './LessonFilm';
import { handoffFilm } from './frame-film';
import {
  cameraAt,
  cameraTips,
  classify,
  coffeeUrl,
  orderAt,
  params,
  partAt,
  references,
  wireTip,
  type Inlets,
  type Setup,
  type Source,
} from './frames';
import './frame-lab.css';

function Sample() {
  return (
    <div className="fl-player">
      <video
        aria-label="晨光咖啡无声样片"
        poster="/learn/kits/coffee-frame-0.jpg"
        src={coffeeUrl}
        controls
        playsInline
        muted
        preload="metadata"
      />
      <div className="fl-timeline">
        <span>晨光咖啡 · 无声样片</span>
        <span>5.04 秒 · 24 帧/秒</span>
      </div>
    </div>
  );
}

export function FrameExample({ start }: { start?: () => void }) {
  const [paused, freeze] = useState(false);
  return (
    <section className="fl-lab" aria-label="晨光咖啡样片与对照">
      <div className="fl-row fl-spread">
        <strong>从广角到特写</strong>
        <button className="fl-btn" onClick={() => freeze(!paused)}>
          <Clapperboard size={16} />
          {paused ? '回看短片' : '五帧对照'}
        </button>
      </div>
      {paused ? (
        <FrameCompare />
      ) : (
        <>
          <Sample />
          <p>先看一遍。镜头推近时，杯口大了多少？点「五帧对照」，看光线和杯柄有没有跟着变。</p>
        </>
      )}
      {start && (
        <div className="fl-row">
          <button className="fl-btn fl-solid" onClick={start}>
            试做首尾帧
            <ArrowRight size={15} />
          </button>
          <small>在本页练习，不会花费金币</small>
        </div>
      )}
    </section>
  );
}

function Handoff({ leave }: { leave: () => void }) {
  const player = useRef<HTMLVideoElement>(null);
  const query = new URLSearchParams(location.search);
  return (
    <section className="fl-grid">
      <div className="fl-row fl-spread">
        <strong>普通画布 · 从片尾接出下一镜</strong>
        <button className="fl-btn" onClick={leave}>
          <X size={15} />
          关闭演示
        </button>
      </div>
      <p>本机演练。先看提取完成后画布上多了什么，再看新视频左边接的是哪一个节点。</p>
      <LessonFilm
        video={player}
        course={{ video: '', recording: handoffFilm }}
        step={Number(query.get('chapter')) - 1}
        cueMs={query.has('cue') ? Number(query.get('cue')) : undefined}
        practice={{ label: '回到提帧台', open: leave }}
      />
    </section>
  );
}
const status = { pair: '首尾帧', none: '尚未接图', one: '单图起拍', reference: '参考素材' };
function Wire({ s, change, advance }: { s: Inlets; change: (value: Inlets) => void; advance: () => void }) {
  const mode = classify(s);
  const tip = wireTip(s);
  const swap = (i: Source) =>
    change({ ...s, links: s.links.includes(i) ? s.links.filter((x) => x !== i) : [...s.links, i] });
  return (
    <div className="fl-tools fl-grid">
      <div className="fl-row fl-spread">
        <strong>从哪一张开始推近？</strong>
        <button onClick={() => change(orderAt(4))}>
          <RotateCcw size={14} />
          清空接线
        </button>
      </div>
      <div className="fl-ends">
        {([0, 1] as const).map((i) => {
          const selected = s.links.includes(i);
          const still = references[i];
          return (
            <button
              className="fl-end"
              aria-label={(selected ? '断开' : '接入') + still.title}
              aria-description={still.alt}
              key={i}
              aria-pressed={selected}
              onClick={() => swap(i)}
            >
              <img src={still.src} alt={still.alt} />
              <span>
                {selected ? <X size={14} /> : <Plus size={14} />}
                {selected ? '断开' : '接入'}
                {still.title}
              </span>
            </button>
          );
        })}
      </div>
      <div className="fl-node">
        <div className="fl-row fl-spread">
          <span>
            <Film size={16} /> 视频 · Seedance {s.mini ? '2.0 Mini' : '2.5'}
          </span>
          <b>{status[mode]}</b>
        </div>
        <div className="fl-row">
          {s.links.map((i, n) => (
            <button
              key={i}
              aria-label={'移除' + references[i].title}
              onClick={() => swap(i)}
              title={'@image' + (n + 1)}
            >
              <img src={references[i].src} alt="" />
              {mode === 'pair' || mode === 'one' ? (n === 0 ? '首帧' : '尾帧') : '参考 ' + (n + 1)}
              <X size={13} />
            </button>
          ))}
          {s.audio && (
            <button onClick={() => change({ ...s, audio: false })}>
              旁白
              <X size={13} />
            </button>
          )}
          {!s.links.length && !s.audio && <small>在上方依次选两张图，接到同一个视频。</small>}
        </div>
      </div>
      <div className="fl-note" role="status">
        {tip || '广角在前，特写在后。现在可以给这次推进写一条运镜说明。'}
      </div>
      <div className="fl-row">
        <button disabled={!!tip} className="fl-solid" onClick={advance}>
          写运镜说明
          <ArrowRight size={15} />
        </button>
        <button onClick={() => change({ links: [1, 0], audio: false, mini: false })}>试试接反</button>
      </div>
      <details>
        <summary>为什么我的尾帧没有生效？</summary>
        <p>试着改变一个条件，观察上方输入的用途。本页只演练这两款模型，主站请检查当前版本支持的输入。</p>
        <div className="fl-row">
          <button aria-pressed={s.links.includes(2)} onClick={() => swap(2)}>
            {s.links.includes(2) ? '断开中段参考' : '加一张中段参考'}
          </button>
          <button aria-pressed={s.audio} onClick={() => change({ ...s, audio: !s.audio })}>
            {s.audio ? '断开参考音频' : '接入参考音频'}
          </button>
          <button aria-pressed={s.mini} onClick={() => change({ ...s, mini: !s.mini })}>
            {s.mini ? '换回 Seedance 2.5' : '换成 2.0 Mini'}
          </button>
        </div>
      </details>
    </div>
  );
}
function Camera({
  s,
  ports,
  change,
  example,
  jump,
}: {
  s: Setup;
  ports: Inlets;
  change: (v: Setup) => void;
  example: string;
  jump: (step: number) => void;
}) {
  const opts = cameraTips(s);
  const fault = wireTip(ports);
  const patch = (v: Partial<Setup>) => change({ ...s, view: false, ...v });
  return (
    <div className="fl-grid fl-tools">
      <div className="fl-row fl-spread">
        <strong>五秒广告开场</strong>
        <button onClick={() => jump(6)}>查看接线</button>
      </div>
      {fault ? (
        <div className="fl-note">{fault} 请先检查接线。</div>
      ) : (
        <div className="fl-row fl-mini">
          {([0, 1] as const).map((i) => (
            <span key={i}>
              <img alt="" src={references[i].src} />
              {references[i].name}
            </span>
          ))}
        </div>
      )}
      <label>
        运镜说明
        <textarea
          rows={3}
          maxLength={500}
          value={s.description}
          placeholder="从哪里出发？镜头怎么走？蒸汽如何变化？"
          onChange={(e) => patch({ description: e.target.value })}
        />
      </label>
      <div className="fl-row">
        <button onClick={() => patch({ description: example })}>一键填入示例提示词</button>
        <button onClick={() => patch({ description: '' })}>清空文字</button>
      </div>
      <div className="fl-controls">
        <label>
          分辨率
          <select
            aria-label="分辨率"
            value={s.definition}
            onChange={(e) => patch({ definition: e.target.value })}
          >
            {['480p', '720p', '1080p'].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
        <label>
          比例
          <select aria-label="比例" value={s.ratio} onChange={(e) => patch({ ratio: e.target.value })}>
            {['16:9', '9:16', '4:3', '1:1'].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
        <label>
          时长（秒）
          <input
            type="number"
            min="1"
            step="1"
            value={s.seconds || ''}
            onChange={(e) => patch({ seconds: Number(e.target.value) })}
          />
        </label>
        <label>
          声音
          <select
            aria-label="声音"
            value={s.sound ? '有声' : '无声'}
            onChange={(e) => patch({ sound: e.target.value === '有声' })}
          >
            <option>有声</option>
            <option>无声</option>
          </select>
        </label>
      </div>
      <div className="fl-note" role="status">
        {opts.length ? (
          opts.map((x) => <div key={x}>{x}</div>)
        ) : fault ? (
          '参数已对齐。还需调整输入。'
        ) : (
          <>
            <Check size={15} /> 已对齐这次练习的交付要求。请自己检查动作是否连贯。
          </>
        )}
      </div>
      <div className="fl-row">
        <button onClick={() => patch({ ...cameraAt(10, s.description) })}>按样片设置</button>
        <button
          className="fl-solid"
          disabled={!!fault || !!opts.length}
          onClick={() => {
            change({ ...s, view: true });
            jump(10);
          }}
        >
          查看样片
          <ArrowRight size={15} />
        </button>
      </div>
      <small>这里播放固定样片，参数和文字只用于自查。去主站生成前，请重新核对设置与计费。</small>
    </div>
  );
}

type Props = {
  active: boolean;
  exercise: boolean;
  step: number;
  guide: string;
  start: () => void;
  move: (i: number) => void;
  watch?: (i: number) => void;
};
export function FrameLab({ active, exercise, step, guide, start, move, watch }: Props) {
  const [ports, setPorts] = useState<Inlets>();
  const [setup, setSetup] = useState<Setup>();
  const [selected, select] = useState(0);
  const [take, setTake] = useState(120);
  const [extra, setExtra] = useState(() => exercise && new URLSearchParams(location.search).has('extract'));
  const top = useRef<HTMLElement>(null);
  const part = partAt(step);
  const [keepDesk, keep] = useState(false);
  useEffect(() => {
    if (part !== 3 || (active && !exercise)) keep(false);
    else if (active && exercise && !extra) keep(true);
  }, [part, active, exercise, extra]);
  const s = setup || cameraAt(step, guide);
  const links = ports || orderAt(step);
  const sample = step === 10 && (setup?.view ?? true) && !wireTip(links);
  const jump = (n: number) => {
    if (n === 6 && part === 1 && !ports) setPorts(links);
    move(n);
    if (top.current && top.current.getBoundingClientRect().top < 0)
      top.current.scrollIntoView({ block: 'start' });
  };
  function film(show: boolean) {
    setExtra(show);
    const u = new URL(location.href);
    for (const key of ['chapter', 'cue', 'extract', 'step']) u.searchParams.delete(key);
    if (show) u.searchParams.set('extract', '1');
    else u.searchParams.set('step', '15');
    history.replaceState(null, '', u);
    top.current?.scrollIntoView({ block: 'start' });
  }
  useEffect(() => {
    if (!exercise || !active || step !== 14) setExtra(false);
  }, [step, active, exercise]);
  useEffect(() => {
    if (part !== 2) select(0);
    if (part !== 3) setTake(120);
  }, [part]);
  // A single-chapter replay must leave the open still, note and local clip intact.
  if (!exercise && (active || !keepDesk)) return active ? <FrameExample start={start} /> : null;
  return (
    <section ref={top} className="fl-lab" aria-label="晨光咖啡运镜练习" hidden={!active}>
      {active && extra && step === 14 && <Handoff leave={() => film(false)} />}
      <div hidden={extra || !active} className="fl-grid">
        <div className="fl-row fl-spread">
          <strong>晨光咖啡 · 本机练习</strong>
          {watch && (
            <button className="fl-btn" onClick={() => watch(step)}>
              <BookOpen size={15} />
              看这一章
            </button>
          )}
        </div>
        <div className="fl-tabs">
          {params.map(([name, at], i) => (
            <button key={at} className="fl-btn" aria-pressed={part === i} onClick={() => jump(at)}>
              {name}
            </button>
          ))}
        </div>
        {part === 0 && (
          <Wire
            s={links}
            change={(v) => {
              setPorts(v);
              if (setup) setSetup({ ...s, view: false });
            }}
            advance={() => jump(7)}
          />
        )}
        {part === 1 &&
          (sample ? (
            <>
              <Sample />
              <p>固定样片 · 观察杯口从画面左下方推向中央。先完整播放，再停下来量一量。</p>
              <div className="fl-row">
                <button
                  className="fl-btn"
                  onClick={() => {
                    setSetup({ ...s, view: false });
                    jump(9);
                  }}
                >
                  调整参数
                </button>
                <button className="fl-btn fl-solid" onClick={() => jump(11)}>
                  检查五帧
                  <ArrowRight size={15} />
                </button>
              </div>
            </>
          ) : (
            <Camera s={s} ports={links} change={setSetup} example={guide} jump={jump} />
          ))}
        {part === 2 && (
          <>
            <FrameCompare onSelect={select} />
            <div className="fl-row">
              <button
                className="fl-btn fl-solid"
                onClick={() => {
                  setTake(selected * 30);
                  jump(14);
                }}
              >
                提取这一帧
                <ArrowRight size={15} />
              </button>
              <button
                className="fl-btn"
                onClick={() => {
                  setTake(120);
                  jump(14);
                }}
              >
                用尾帧接下一镜
              </button>
            </div>
            <FrameSheet />
          </>
        )}
        {part === 3 && ((!extra && active) || keepDesk) && (
          <div className="fl-tools">
            <FrameDesk initial={take} active={active && !extra} film={() => film(true)} />
          </div>
        )}
      </div>
    </section>
  );
}
