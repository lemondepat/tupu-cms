import { FacadeHistory } from './FacadeHistory';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, BookOpen, Download, X } from 'lucide-react';
import { FacadeExample, PhotoView, GradeDesk, type Tools } from './FacadeGrade';
import {
  facadeEditor,
  frame,
  lightBrief,
  printCheck,
  raw,
  sessionKey,
  stageOf,
  stages,
  sunset,
  type Recipe,
} from './facade-model';
import { loadWork, prepare, render, pack, type Work, type Study } from './facade-pixels';
import { LessonFilm } from './LessonFilm';
import { facadeFilm } from './facade-film';
import { saveFile } from './depth-render';
import { photoBlob } from './pitch-slide';
import { checkPng, sizeHint, byteLimit, PngIssue } from './alpha-pixels';

function Film({ leave }: { leave: () => void }) {
  const video = useRef<HTMLVideoElement>(null),
    q = new URLSearchParams(location.search);
  return (
    <div className="tp-grid">
      <div className="tp-row tp-sides">
        <strong>普通画布 · 美术馆调色实录</strong>
        <button className="tp-btn" onClick={leave}>
          <X size={15} />
          关掉实录
        </button>
      </div>
      <p>看怎样用曲线保留明暗细节。实录和课堂试调是同一张照片的不同方案。没有发起高清任务。</p>
      <LessonFilm
        video={video}
        course={{ video: '', recording: facadeFilm }}
        step={Number(q.get('chapter')) - 1}
        cueMs={q.has('cue') ? Number(q.get('cue')) : undefined}
        practice={{ label: '回到调色', open: leave }}
      />
    </div>
  );
}
function Brief({ out, work, move, update, step }: { step: number } & Tools) {
  const [current, choose] = useState(false),
    [wire, link] = useState(step !== 5),
    [play, show] = useState(step === 8);
  const text = work.brief;
  const points = [
    ['光的方向', /左|右|前|后|逆光|侧光/],
    ['光落在哪儿', /墙|窗|入口|玻璃/],
    ['保留结构', /保留|不变|保持|不动/],
    ['检查树或窗格', /树|窗格|窗框/],
  ] as const;
  return (
    <>
      <strong>再做一份邀请函用图</strong>
      <div className="tp-seg" role="group" aria-label="参考图">
        {['阴天原片', '我的调色稿'].map((t, i) => (
          <button
            key={t}
            aria-pressed={current === !!i}
            onClick={() => {
              choose(!!i);
              link(false);
              show(false);
            }}
          >
            {t}
          </button>
        ))}
      </div>
      <div className="fc-pair">
        <div>
          <PhotoView photo={current ? out.canvas : raw} label="换光参考" />
          <small>{current ? '当前调色稿' : '原片'} · 1280 × 960</small>
        </div>
        <div className="fc-pipe">
          <button
            className="tp-btn"
            onClick={() => {
              link(!wire);
              show(false);
            }}
          >
            {wire ? '断开' : '接出图片'}
          </button>
        </div>
        <div>
          {play ? (
            <PhotoView photo={sunset} label="夕阳固定样片" />
          ) : (
            <div className="fc-blank">{wire ? '已连接，写换光要求' : '先接出图片'}</div>
          )}
          <small>{play ? '固定样片 · 1280 × 960' : '图片节点 · 演练'}</small>
        </div>
      </div>
      <p>
        {current
          ? '如果想让换光从已修好的图开始，主站要从保存好的编辑稿接出图片。'
          : '主课从阴天原片接出图片。可以把官网版本和夕阳方案分开保存。'}
      </p>
      <textarea
        aria-label="换光要求"
        rows={4}
        maxLength={360}
        value={text}
        onChange={(e) => {
          update({ brief: e.target.value });
          show(false);
        }}
      />
      <div className="tp-row">
        {points.map(([title, test]) => (
          <span className="tp-tag" key={title}>
            {test.test(text) ? '✓ ' : '补充 '}
            {title}
          </span>
        ))}
      </div>
      <small>这里只检查几个关键词。演练固定回放夕阳样片，换图或改词都不会生成新结果。</small>
      <div className="tp-row tp-sides">
        <button
          className="tp-btn"
          onClick={() => {
            update({ brief: lightBrief });
            show(false);
          }}
        >
          恢复夕阳要求
        </button>
        <button className="tp-btn tp-main" disabled={!wire || !text.trim()} onClick={() => show(true)}>
          回放夕阳样片
        </button>
      </div>
      {play && (
        <div className="tp-grid tp-pad">
          <div className="tp-duo">
            <PhotoView zone={3} photo={current ? out.canvas : raw} label="参考图的窗格" />
            <PhotoView zone={3} photo={sunset} label="夕阳中的玻璃反光" />
          </div>
          <b>玻璃有了新反光，像素尺寸没有变。</b>
          <p>这一步是换光演练。普通画布里的「一键高清」可能直接提交任务。确认费用和选中稿件后再操作。</p>
          <button className="tp-btn" onClick={() => move(6)}>
            算算能印多宽 <ArrowRight size={14} />
          </button>
        </div>
      )}
    </>
  );
}
type Sample = { w: number; h: number };
function Press(props: Tools & { step: number }) {
  const { work, update, out, move, step } = props;
  const [selected, pick] = useState<Sample>(),
    [error, warn] = useState(''),
    [busy, setBusy] = useState(false),
    [note, tell] = useState('');
  const file = useRef<HTMLInputElement>(null);
  const { w, h } = selected || frame;
  const check = printCheck(w, h, work.mm, work.ppi);
  const [cover, select] = useState(0);
  const [old, toggle] = useState(false);
  async function inspect(f: File) {
    setBusy(true);
    pick(undefined);
    warn('');
    try {
      if (f.size > byteLimit) throw new PngIssue(sizeHint);
      const b = new Uint8Array(await f.arrayBuffer());
      const { width, height } = checkPng(b);
      const decoded = await createImageBitmap(f);
      try {
        if (![width, height].includes(decoded.width) || ![height, width].includes(decoded.height))
          throw Error();
        pick({ w: decoded.width, h: decoded.height });
      } finally {
        decoded.close();
      }
    } catch (e) {
      warn(e instanceof PngIssue ? e.message : '读不到这张 PNG。请换一份完整的静态图片。');
    } finally {
      setBusy(false);
    }
  }
  async function download(zip: boolean) {
    setBusy(true);
    tell('');
    try {
      if (zip) saveFile(await pack(work, out), '美术馆调色画布.zip');
      else saveFile(await photoBlob(out.canvas), '美术馆官网调色.png');
      tell('已准备好' + (zip ? '画布、原片、调色稿和交接单。' : '原尺寸 PNG。'));
    } catch {
      tell('导出失败，请检查本机课件是否完整，重试后再交付。');
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      {step === 9 && (
        <div className="tp-grid tp-pad">
          <strong>封面小样 · 选一张代表官网项目</strong>
          <div className="tp-duo">
            {['调色稿', '日落方案'].map((v, i) => (
              <button className="tp-btn fc-card" key={v} aria-pressed={cover === i} onClick={() => select(i)}>
                <PhotoView photo={i ? sunset : out.canvas} label={v} />
                {v}
              </button>
            ))}
          </div>
          <p>
            {cover
              ? '日落是邀请函的换光方案。官网要保留当天的阴天。'
              : '用调色稿代表官网。主站右键节点「设为封面」，再次右键可核对「已是封面」。'}
            这里不修改主站封面。
          </p>
        </div>
      )}
      {step === 10 && (
        <>
          <FacadeHistory {...props} />
          <div className="tp-pad tp-grid">
            <strong>同事要看上周的版本。今天的调整要保留。</strong>
            <div className="tp-row">
              <button className="tp-btn" aria-pressed={!old} onClick={() => toggle(false)}>
                恢复此版本
              </button>
              <button className="tp-btn" aria-pressed={old} onClick={() => toggle(true)}>
                恢复到新画布
              </button>
            </div>
            <p>
              {old
                ? '选新画布可以把两个时间点分开核对。'
                : '直接恢复可能覆盖当前画布。先取消，找「恢复到新画布」。'}
              这里只演练选择。误删的图片可先到历史素材的回收站查找。
            </p>
            <div className="tp-row">
              <a className="tp-btn" href="/academy/canvas-recovery?drill=1&step=3">试着另存旧版画布</a>
              <a className="tp-btn" href="/academy/canvas-recovery?drill=1&case=node">找回图片并补上连线</a>
            </div>
          </div>
        </>
      )}
      <div className="tp-row tp-sides">
        <strong>印厂要多宽？</strong>
        <span className="tp-tag">
          {selected ? '本机 PNG' : '课堂调色稿'} · {w} × {h}
        </span>
      </div>
      <div className="fc-desk fc-press">
        <div className="tp-grid fc-gap">
          {selected ? (
            <div className="fc-blank">
              只读取像素尺寸
              <br />
              {w} × {h}
            </div>
          ) : (
            <PhotoView photo={out.canvas} label="我的交付预览" />
          )}
          <input
            type="file"
            accept="image/png"
            ref={file}
            hidden
            aria-label="本机尺寸检查"
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (f) void inspect(f);
            }}
          />
          <div className="tp-row">
            <button className="tp-btn" disabled={busy} onClick={() => file.current?.click()}>
              检查另一张 PNG
            </button>
            {selected && (
              <button className="tp-btn" disabled={busy} onClick={() => pick(undefined)}>
                回课堂稿
              </button>
            )}
          </div>
          {error && <p role="alert">{error}</p>}
          <small>本机文件仅用于尺寸核对，不上传、不加入交接包。{sizeHint}</small>
        </div>
        <div className="tp-grid fc-gap">
          <div className="tp-seg">
            {[100, 210].map((n) => (
              <button key={n} aria-pressed={work.mm === n} onClick={() => update({ mm: n })}>
                {n} mm
              </button>
            ))}
          </div>
          <div className="fc-sizes">
            <label>
              宽度 mm
              <input
                type="number"
                min={1}
                max={9999}
                step="any"
                value={work.mm || ''}
                onChange={(e) => update({ mm: +e.target.value })}
              />
            </label>
            <label>
              像素密度 ppi
              <input
                type="number"
                min={1}
                max={2400}
                value={work.ppi || ''}
                onChange={(e) => update({ ppi: +e.target.value })}
              />
            </label>
          </div>
          <div className="tp-pad tp-grid fc-gap" role="status">
            {check ? (
              <>
                <strong>{check.pass ? '宽度像素够用' : '还差 ' + (check.need - w) + ' 像素'}</strong>
                <div className="fc-scale">
                  <i style={{ width: Math.min(100, (w / check.need) * 100) + '%' }} />
                </div>
                <p>
                  宽度需要 {check.need} 像素，现有 {w}。按原比例高 {check.h.toFixed(1)} mm，实际约{' '}
                  {check.actual.toFixed(1)} ppi。
                </p>
                <p>
                  按 {work.ppi} ppi 可印约 {check.max.toFixed(1)} mm 宽。
                </p>
              </>
            ) : (
              <p>请输入 1 至 9999 毫米的宽度和 1 至 2400 的像素密度。</p>
            )}
          </div>
          <small>
            宽度毫米数除以 25.4，乘以印厂指定的 ppi，再向上取整。未计裁切或出血。这里不会放大图片。
          </small>
        </div>
      </div>
      <details className="fc-method" open={step === 6}>
        <summary>拿到「高清大图」，去哪里看尺寸？</summary>
        <p>
          主站双击结果，在「信息」里看分辨率。名称相同的文件，尺寸可能不同。先看像素，再看窗格有没有断线、树枝有没有粘连。
        </p>
        <p>
          普通画布的「一键高清」可能直接提交。先确认费用。若从历史缩略图发起，记下原稿，上游对比可能显示父节点的当前主图。
        </p>
      </details>
      <div className="tp-grid tp-pad fc-gap">
        <strong>交付官网调色稿</strong>
        <p>
          {step === 11
            ? '需要贴到演示文稿时，可在主站右键选「复制图片到剪贴板」。交原件请选择下载。'
            : '主站的「批量下载」交付图片。要让同事继续调色，保留带原片和参数的画布。'}
        </p>
        <div className="tp-duo">
          <PhotoView photo={out.canvas} zone={1} label="门洞验收" />
          <PhotoView photo={out.canvas} zone={3} label="窗格验收" />
        </div>
        <small>
          {selected ? '先点「回课堂稿」再导出画布。' : ''}下面只导出当前课堂稿，1280 × 960。画布 ZIP
          另含原片、可编辑的调色参数、局部笔迹和交接单。导入需要管理员权限。
        </small>
        <div className="tp-row">
          <button className="tp-btn" onClick={() => move(4)}>
            再调一版
          </button>
          <button disabled={busy} className="tp-btn" onClick={() => download(false)}>
            <Download size={14} />
            调色 PNG
          </button>
          <button
            disabled={busy || !check || !!selected}
            className="tp-btn tp-main"
            onClick={() => download(true)}
          >
            画布 ZIP
          </button>
        </div>
        {note && <small role="status">{note}</small>}
      </div>
    </>
  );
}
type Props = {
  active: boolean;
  exercise: boolean;
  step: number;
  move: (i: number) => void;
  watch?: (i: number) => void;
  start: () => void;
};
function Bench({
  study,
  step,
  move,
  film,
  receive,
}: {
  study: Study;
  step: number;
  move: (n: number) => void;
  film: () => void;
  receive: boolean;
}) {
  const [work, set] = useState(() => loadWork(study.engine));
  const [stored, store] = useState(true);
  const [before, back] = useState<Recipe[]>([]),
    [after, forward] = useState<Recipe[]>([]);
  const last = useRef({ key: '', t: 0 });
  const out = useMemo(() => render(study, work.draft), [study, work.draft]);
  useEffect(() => {
    try {
      sessionStorage.setItem(sessionKey, JSON.stringify(work));
      store(true);
    } catch {
      store(false);
    }
  }, [work]);
  function update(next: Partial<Work>) {
    if (next.draft) {
      const now = Date.now();
      const one = JSON.stringify(next.draft.grade) === JSON.stringify(work.draft.grade) ? 'local' : 'all';
      const a = one === 'local' ? work.draft.localGrade?.grade : work.draft.grade,
        b = one === 'local' ? next.draft.localGrade?.grade : next.draft.grade;
      const changes = Object.keys(b || {}).filter(
        (k) => JSON.stringify(a?.[k as keyof typeof a]) !== JSON.stringify(b?.[k as keyof typeof b]),
      );
      const key = changes.length === 1 && a && b ? one + changes[0] : '';
      if (!key || key !== last.current.key || now - last.current.t > 600)
        back([...before.slice(-19), work.draft]);
      last.current = { key, t: now };
      forward([]);
    }
    set({ ...work, ...next });
  }
  const tools = { study, out, work, update, move, film };
  const stage = stageOf(step);
  return (
    <>
      {stage === 0 ? (
        <FacadeExample start={() => move(4)} />
      ) : stage === 1 ? (
        <GradeDesk
          {...tools}
          receive={receive}
          undo={
            before.length
              ? () => {
                  last.current.key = '';
                  forward([work.draft, ...after]);
                  set({ ...work, draft: before.at(-1)! });
                  back(before.slice(0, -1));
                }
              : undefined
          }
          redo={
            after.length
              ? () => {
                  last.current.key = '';
                  back([...before, work.draft]);
                  set({ ...work, draft: after[0] });
                  forward(after.slice(1));
                }
              : undefined
          }
        />
      ) : stage === 2 ? (
        <Brief key={step} {...tools} step={step} />
      ) : (
        <Press {...tools} step={step} />
      )}
      <div className="tp-foot tp-row tp-sides">
        <small>{stored ? '课堂稿只留在这个标签页。' : '无法暂存，请在离开前下载。'}</small>
        <a href={facadeEditor} target="_blank" rel="noreferrer">
          打开上次的编辑稿 ↗
        </a>
      </div>
    </>
  );
}
export function FacadeLab({ active, exercise, step, move, watch, start }: Props) {
  const [study, set] = useState<Study>(),
    [error, fail] = useState(false);
  const [clip, play] = useState(() => exercise && new URLSearchParams(location.search).has('gradefilm'));
  const ref = useRef<HTMLElement>(null);
  const [receive] = useState(() => new URLSearchParams(location.search).get('editor') === '1');
  const stage = stageOf(step);
  useEffect(() => {
    if (!exercise || !active || study) return;
    let here = true;
    prepare()
      .then((v) => {
        if (here) set(v);
      })
      .catch(() => {
        if (here) fail(true);
      });
    return () => {
      here = false;
    };
  }, [exercise, active, study]);
  function sync(i: number, movie: boolean) {
    const u = new URL(location.href);
    for (const k of ['gradefilm', 'chapter', 'cue', 'editor', 'step']) u.searchParams.delete(k);
    if (movie) u.searchParams.set('gradefilm', '1');
    else u.searchParams.set('step', String(i + 1));
    history.replaceState(null, '', u);
  }
  useEffect(() => {
    if (!active || !exercise || step !== 4) play(false);
    if (!active || !exercise) return;
    const q = new URLSearchParams(location.search);
    if (clip && q.has('gradefilm') && step === 4) return;
    if (q.has('gradefilm') || Number(q.get('step')) !== step + 1) sync(step, false);
  }, [clip, step, active, exercise]);
  function jump(i: number, movie = false) {
    play(movie);
    sync(i, movie);
    move(i);
    if (ref.current && ref.current.getBoundingClientRect().top < 60)
      ref.current.scrollIntoView({ block: 'start' });
  }
  if (!active) return null;
  if (!exercise) return <FacadeExample start={start} />;
  return (
    <section ref={ref} className="tp-box tp-grid fc-panel" aria-label="建筑调色台">
      {clip ? (
        <Film leave={() => jump(4)} />
      ) : (
        <>
          <div className="tp-row tp-sides">
            <strong>美术馆 · 外景交付</strong>
            {watch && (
              <button className="tp-btn" onClick={() => watch(step)}>
                <BookOpen size={15} />
                看这一章
              </button>
            )}
          </div>
          <div className="tp-seg" role="group" aria-label="建筑交付步骤">
            {stages.map(([t, i], k) => (
              <button key={t} aria-pressed={stage === k} onClick={() => jump(i)}>
                {t}
              </button>
            ))}
          </div>
          {study ? (
            <Bench study={study} step={step} film={() => jump(4, true)} move={jump} receive={receive} />
          ) : error ? (
            <p role="alert">
              建筑课件未打开。
              <button className="tp-btn" onClick={() => location.reload()}>
                重新加载
              </button>
            </p>
          ) : (
            <p role="status">正在加载调色工具…</p>
          )}
        </>
      )}
    </section>
  );
}
