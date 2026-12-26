import { useEffect, useRef, useState } from 'react';
import { BookOpen, X } from 'lucide-react';
import { LessonFilm } from './LessonFilm';
import { CitrusExample, Compare, Connect, type Cable } from './CitrusProof';
import { CitrusHistory } from './CitrusHistory';
import { CitrusWork } from './CitrusWork';
import { loadShelf, shelfKey } from './citrus-shelf';
import { citrusFilm } from './citrus-film';
import { stageOf, steps } from './citrus-guide';
import './citrus.css';

function Film({ leave }: { leave: () => void }) {
  const v = useRef<HTMLVideoElement>(null),
    query = new URLSearchParams(location.search);
  return (
    <div className="ct-grid">
      <div className="ct-line ct-sides">
        <strong>白底实录 · 从原片开始加字</strong>
        <button className="ct-btn" onClick={leave}>
          <X size={15} />
          关闭实录
        </button>
      </div>
      <p>
        用浅底图演示普通画布上的手动排版与历史恢复。片中先做三层文字。回到课堂试排，再加上第四组香调说明。
      </p>
      <LessonFilm
        video={v}
        course={{ video: '', recording: citrusFilm }}
        step={Number(query.get('chapter')) - 1}
        cueMs={query.has('cue') ? Number(query.get('cue')) : undefined}
        practice={{ label: '回到排字', open: leave }}
      />
    </div>
  );
}
function read() {
  try {
    return loadShelf(sessionStorage.getItem(shelfKey));
  } catch {
    return loadShelf(null);
  }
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
export function CitrusLab({ step, active, exercise, start, move, watch, guide }: Props) {
  const [batch, simulate] = useState(
    () => exercise && step === 11 && new URLSearchParams(location.search).has('batch'),
  );
  const [shelf, set] = useState(read);
  const [saved, ok] = useState(true);
  const [wire, patch] = useState<Cable>();
  const [film, show] = useState(() => exercise && new URLSearchParams(location.search).has('typefilm'));
  const section = useRef<HTMLElement>(null);
  const stage = stageOf(step);
  useEffect(() => {
    if (!exercise || !active) return;
    try {
      sessionStorage.setItem(shelfKey, JSON.stringify(shelf));
      ok(true);
    } catch {
      ok(false);
    }
  }, [shelf, exercise, active]);
  useEffect(() => {
    if (!exercise || !active || step !== 11) simulate(false);
    if (!exercise || !active || step !== 12) show(false);
    if (!exercise || !active) return;
    // The lesson controls can change chapters outside the studio. Keep a
    // reload on that chapter while preserving links into the extra film.
    const q = new URLSearchParams(location.search);
    if (q.has('typefilm') && step === 12 && film) return;
    if (q.has('batch') && step === 11 && batch) return;
    if (q.has('typefilm') || q.has('batch') || Number(q.get('step')) !== step + 1) url(step);
  }, [step, active, exercise, film, batch]);
  function url(i: number, movie = false, historyDemo = false) {
    const u = new URL(location.href);
    for (const k of ['chapter', 'cue', 'step', 'typefilm', 'batch']) u.searchParams.delete(k);
    if (movie) u.searchParams.set('typefilm', '1');
    else u.searchParams.set('step', String(i + 1));
    if (historyDemo) u.searchParams.set('batch', '1');
    history.replaceState(null, '', u);
  }
  function jump(i: number, movie = false, historyDemo = false) {
    simulate(historyDemo);
    show(movie);
    url(i, movie, historyDemo);
    move(i);
    if (section.current && section.current.getBoundingClientRect().top < 0)
      section.current.scrollIntoView({ block: 'start' });
  }
  const state = wire ?? { on: step >= 7, stock: 'water', message: step === 8 ? guide : '' };
  if (!active) return null;
  if (!exercise) return <CitrusExample start={start} />;
  return (
    <section ref={section} aria-label="晨光柑橘排版工作室" className="ct-lab ct-grid">
      {film ? (
        <Film leave={() => jump(12)} />
      ) : (
        <>
          <div className="ct-line ct-sides">
            <strong>晨光柑橘 · 排版练习</strong>
            {watch && (
              <button className="ct-btn" onClick={() => watch(step)}>
                <BookOpen size={15} />
                看这一章
              </button>
            )}
          </div>
          <div className="ct-tabs">
            {steps.map(([name, index], i) => (
              <button className="ct-btn" key={name} aria-pressed={i === stage} onClick={() => jump(index)}>
                {name}
              </button>
            ))}
          </div>
          {stage === 0 && <Compare advance={() => jump(12)} />}
          {stage === 1 && <Connect state={state} patch={patch} example={guide} advance={() => jump(9)} />}
          {stage === 2 && !batch && (
            <div className="ct-line ct-sides ct-history-jump">
              <small>主站「本批原稿」是哪一版？</small>
              <button className="ct-btn" onClick={() => jump(11, false, true)}>
                演练 AI 排版历史
              </button>
            </div>
          )}
          {stage === 2 && batch && <CitrusHistory leave={() => jump(11)} />}
          {stage >= 2 && !batch && (
            <CitrusWork
              key={stage}
              {...{ shelf, set, saved, stage }}
              move={jump}
              film={() => jump(12, true)}
            />
          )}
        </>
      )}
    </section>
  );
}
