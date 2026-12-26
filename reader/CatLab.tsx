import { useRef, useState, useEffect } from 'react';
import { BookOpen, Film, X } from 'lucide-react';
import { CatExample, Choose, Compose, Connect } from './CatWindow';
import { CatPress } from './CatPress';
import { type Order, defaultOrder } from './cat-poster';
import { type Desk, noonPrompt, shortPrompt, setup, stageOf, stages } from './cat-model';
import { catFilm } from './cat-film';
import { LessonFilm } from './LessonFilm';
import './cat.css';

function Walk({ leave }: { leave: () => void }) {
  const q = new URLSearchParams(location.search),
    video = useRef<HTMLVideoElement>(null);
  return (
    <div className="tp-grid">
      <div className="tp-row tp-sides">
        <strong>普通画布 · 两张猫咖宣传图</strong>
        <button className="tp-btn" onClick={leave}>
          <X size={15} />
          关掉实录
        </button>
      </div>
      <p>
        看普通画布里怎样找回参考、对比和打包。演示使用本机模拟服务，返回固定样片。真实画布生成前请看报价。
      </p>
      <LessonFilm
        video={video}
        course={{ video: '', recording: catFilm }}
        step={Number(q.get('chapter')) - 1}
        cueMs={q.has('cue') ? Number(q.get('cue')) : undefined}
        practice={{ label: '回到练习', open: leave }}
      />
    </div>
  );
}
const key = 'tupu.cat.order.v1';
function initialOrder(): Order {
  try {
    const raw = JSON.parse(sessionStorage.getItem(key) || 'null');
    if (typeof raw?.shop === 'string' && raw.shop.length <= 20 && typeof raw.full === 'boolean')
      return { shop: raw.shop, full: raw.full, hideIssue: !!raw.hideIssue, lockPhoto: !!raw.lockPhoto };
  } catch {}
  return defaultOrder;
}
type Props = {
  active: boolean;
  exercise: boolean;
  step: number;
  move: (i: number) => void;
  watch?: (i: number) => void;
  start: () => void;
};
export function CatLab({ active, exercise, step, move, watch, start }: Props) {
  const [clip, play] = useState(() => exercise && new URLSearchParams(location.search).has('catfilm'));
  const ref = useRef<HTMLElement>(null);
  const [words, write] = useState({ a: shortPrompt, b: noonPrompt });
  // A learner can enter through any movie chapter. Seed that chapter only until
  // the first interaction, then keep their choices when they return from video.
  const [changed, update] = useState<Desk>();
  const desk = changed ?? setup(step);
  const [order, set] = useState(initialOrder);
  const slot = stageOf(step);
  const [anchor, hold] = useState(step);
  function sync(i: number, movie = false) {
    const u = new URL(location.href);
    for (const k of ['chapter', 'cue', 'step', 'catfilm', 'editor']) u.searchParams.delete(k);
    if (movie) u.searchParams.set('catfilm', '1');
    else u.searchParams.set('step', String(i + 1));
    history.replaceState(null, '', u);
  }
  useEffect(() => {
    if (!active || !exercise) {
      play(false);
      return;
    }
    const q = new URLSearchParams(location.search);
    if (clip && q.has('catfilm') && anchor === step) return;
    if (q.has('catfilm') || Number(q.get('step')) !== step + 1) {
      play(false);
      sync(step);
    }
  }, [step, active, exercise, clip, anchor]);
  function jump(i: number) {
    play(false);
    sync(i);
    move(i);
    if (ref.current && ref.current.getBoundingClientRect().top < 60)
      ref.current.scrollIntoView({ block: 'start' });
  }
  const work = {
    move: jump,
    d: desk,
    change: (patch: Partial<Desk>) => update((v) => ({ ...(v ?? setup(step)), ...patch })),
  };
  if (!active) return null;
  if (!exercise) return <CatExample start={start} />;
  return (
    <section className="tp-box tp-grid cat-box" aria-label="猫咖橱窗工作台" ref={ref}>
      {clip ? (
        <Walk leave={() => jump(step)} />
      ) : (
        <>
          <div className="tp-row tp-sides">
            <strong>猫咖橱窗</strong>
            <div className="tp-row">
              {watch && (
                <button className="tp-btn" onClick={() => watch(step)}>
                  <BookOpen size={14} />
                  看这一章
                </button>
              )}
              <button
                className="tp-btn"
                onClick={() => {
                  hold(step);
                  sync(step, true);
                  play(true);
                }}
              >
                <Film size={14} />
                普通画布实录
              </button>
            </div>
          </div>
          <div className="tp-seg" role="group" aria-label="橘猫步骤">
            {stages.map(([t, i], k) => (
              <button key={t} aria-pressed={slot === k} onClick={() => jump(i)}>
                {t}
              </button>
            ))}
          </div>
          {step === 0 ? (
            <>
              <CatExample />
              <button className="tp-btn tp-main" onClick={() => jump(4)}>
                试建第一个图片节点
              </button>
            </>
          ) : slot === 0 ? (
            <Compose key={step} step={step} move={jump} words={words} write={write} />
          ) : slot === 1 ? (
            <Choose {...work} words={words} />
          ) : slot === 2 ? (
            <Connect {...work} />
          ) : (
            <CatPress
              order={order}
              update={(v) => {
                set(v);
                try {
                  sessionStorage.setItem(key, JSON.stringify(v));
                } catch {}
              }}
              remember={() => sessionStorage.setItem(key, JSON.stringify(order))}
            />
          )}
        </>
      )}
    </section>
  );
}
