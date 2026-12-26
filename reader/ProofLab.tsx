import { useEffect, useRef, useState } from 'react';
import { ArrowRight, BookOpen, Check, Download, FileArchive, Images, Play, RotateCcw, X } from 'lucide-react';
import { readLocal, writeLocal } from './data';
import {
  proofStep,
  newProof,
  primary,
  orders,
  artwork,
  restoreProof,
  toggleIndex,
  deliveryZip,
  auditProof,
  type Proof,
} from './proof';
import { LessonFilm } from './LessonFilm';
import { ProofStage } from './ProofStage';
import { OwnPair } from './OwnPair';
import { drawProof, proofPhotos } from './proof-sheet';
import { photoBlob } from './pitch-slide';
import { historyFilm } from './history-film';
import './proof.css';

const pref = 'proof.citrus.v1';
const restore = () => restoreProof(readLocal(pref, null));
export const proofResume = () =>
  new URLSearchParams(location.search).has('gallery') ? 4 : proofStep(restore());

type Props = {
  exercise: boolean;
  active: boolean;
  step: number;
  start: () => void;
  move: (i: number) => void;
  watch?: (i: number) => void;
};
function download(blob: Blob, name: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
function HistoryFilm({ leave }: { leave: () => void }) {
  const player = useRef<HTMLVideoElement>(null);
  const params = new URLSearchParams(location.search);
  const [selected, select] = useState(0);
  const tips = [
    '在画布上先看图片节点右上角的历史张数。相册里的「当前主图」和你正在看的那张可以不同。',
    '平级对比只选同一个节点的历史稿。并排顺序按历史排列，与你勾选的先后无关。',
    '在主站并排模式滚动鼠标或按加减键同步缩放。拖动看同一位置，按数字 0 复位。',
    '两张时能用差异叠加，三张时进入网格。点画面定住分隔线，点第二次恢复跟随。',
    '勾选只决定对比哪些图。相册顶部的下载和设为主图仍可能用上次单看的版本。先退出对比。',
    '单看后检查尺寸和文件。设为主图会换画面，当前节点的提示词、模型与格式仍要单独核对。',
    '「上游对比」用连线另一头的图做参照。上游有多张图时先在菜单选定一张。',
    '跨节点用右键「对比…」再点第二个图片节点。需要多版原件时，到「历史素材」多选打包。',
  ];
  return (
    <section className="proof-film">
      <div className="proof-row">
        <strong>画布实录 · 历史选稿</strong>
        <button className="proof-link" onClick={leave}>
          <X size={16} />
          关闭演示
        </button>
      </div>
      <p>普通画布的本机演练，使用预置的三个历史版本。{tips[selected]}</p>
      <LessonFilm
        video={player}
        course={{ video: '', recording: historyFilm }}
        step={Number(params.get('chapter')) - 1}
        cueMs={params.has('cue') ? Number(params.get('cue')) : undefined}
        onChapter={ch => select((ch?.step ?? 1) - 1)}
        practice={{ label: '回到选稿台', open: leave }}
      />
    </section>
  );
}

function FormatDesk({ p, set }: { p: Proof; set: (next: Partial<Proof>) => void }) {
  const [mat, dye] = useState('棋盘格');
  const [large, zoom] = useState(false);
  const [playing, play] = useState(() => !matchMedia('(prefers-reduced-motion: reduce)').matches);
  const item = artwork[p.format];
  const chosen = p.formats.includes(p.format);
  return (
    <div className="proof-formats">
      <div className="proof-row">
        <div className="proof-options">
          {artwork.map((a, i) => (
            <button
              key={a.id}
              aria-pressed={i === p.format}
              onClick={() => {
                zoom(false);
                set({ format: i });
              }}
            >
              {p.formats.includes(i) && <Check size={13} />}
              {a.format}
            </button>
          ))}
        </div>
        <span>
          {item.size}
          {p.format === 2 ? ' · 9 帧' : ''}
        </span>
      </div>
      <div className="proof-format-stage" data-mat={mat} data-large={large}>
        {p.format !== 2 || playing ? (
          <img src={item.src} key={item.id} alt={item.name} />
        ) : (
          <button className="button main" onClick={() => play(true)}>
            <Play size={15} />
            播放循环动效
          </button>
        )}
      </div>
      <div className="proof-row">
        <div className="proof-options">
          {['棋盘格', '浅底', '深底'].map(opt => (
            <button key={opt} aria-pressed={opt === mat} onClick={() => dye(opt)}>
              {opt}
            </button>
          ))}
        </div>
        {p.format === 2 ? (
          <button className="proof-link" onClick={() => play(!playing)}>
            {playing ? '停止动效' : '重新播放'}
          </button>
        ) : (
          <button className="proof-link" onClick={() => zoom(!large)}>
            {large ? '看完整图' : '放大标签'}
          </button>
        )}
      </div>
      <h3>
        {item.name} · {item.brief}
      </h3>
      <p>{item.tip}</p>
      <div className="proof-row">
        <button
          className={'button ' + (chosen ? 'subtle' : 'main')}
          aria-pressed={chosen}
          onClick={() => set({ formats: toggleIndex(p.formats, p.format) })}
        >
          {chosen ? <X size={15} /> : <Check size={15} />}
          {chosen ? '移出' : '加入'} {item.format}
        </button>
        <a className="proof-link" href={item.src} download={item.file}>
          <Download size={15} />
          单独下载 {item.format}
        </a>
      </div>
      <small>三份文件是示例插画，各自独立制作。不会把已选照片转换成另一种格式。</small>
    </div>
  );
}
function Delivery({ p, set }: { p: Proof; set: (next: Partial<Proof>) => void }) {
  const [reset, confirmReset] = useState(false);
  const issues = auditProof(p);
  const image = primary[p.winner];
  const sheet = useRef<HTMLCanvasElement>(null);
  const [photos, load] = useState<HTMLImageElement[]>();
  const [busy, saving] = useState(false);
  const [error, fail] = useState('');
  const [message, say] = useState('');
  const [attempt, retry] = useState(0);
  useEffect(() => {
    let live = true;
    proofPhotos()
      .then(data => {
        if (live) load(data);
      })
      .catch(() => {
        if (live) fail('图片没有完整载入。请重试。');
      });
    return () => {
      live = false;
    };
  }, [attempt]);
  useEffect(() => {
    if (photos && sheet.current) drawProof(sheet.current, photos, p);
    say('');
    confirmReset(false);
  }, [photos, p]);
  async function save(zip: boolean) {
    if (!photos || !sheet.current || busy) return;
    saving(true);
    fail('');
    say('');
    try {
      const blob = zip ? await deliveryZip(p) : await photoBlob(sheet.current);
      download(blob, zip ? '朝雾柑橘-' + orders[p.order].name + '.zip' : '朝雾柑橘-内部选稿单.png');
      say(
        zip
          ? '已打包主图、两份插画和交付清单。解压后再核对一次。'
          : '已导出 1920 × 1200 内部选稿单，含两版对照和审稿意见。',
      );
    } catch {
      fail('文件未能完整导出，请检查本机素材后重试。');
    } finally {
      saving(false);
    }
  }
  return (
    <section className="proof-delivery" aria-label="核对交付文件">
      <div className="proof-list">
        <button onClick={() => set({ tab: 0 })}>
          {image ? (
            <>
              <img alt="" src={image.src} />
              <span>
                {image.id} 版主图
                <small>
                  {image.format} · {image.size}
                </small>
              </span>
            </>
          ) : (
            <span>未选主图</span>
          )}
        </button>
        {artwork.map(
          (a, i) =>
            p.formats.includes(i) && (
              <button key={a.id} onClick={() => set({ tab: 1, format: i })}>
                {i === 2 ? (
                  <span className="proof-motion">
                    <Play size={18} />
                  </span>
                ) : (
                  <img src={a.src} alt="" />
                )}
                <span>
                  {a.name}
                  <small>
                    {a.format} · {a.size}
                  </small>
                </span>
              </button>
            ),
        )}
        {!p.formats.length && <button onClick={() => set({ tab: 1 })}>去选配套插画</button>}
      </div>
      <div className="proof-check" data-ready={!issues.length} role="status">
        {issues.length ? (
          <div>
            {issues.map(t => (
              <p key={t}>{t}</p>
            ))}
            <small>点上方文件或切换步骤修改。</small>
          </div>
        ) : (
          <>
            <Check size={16} />
            主图角度和两份插画符合本次任务。
          </>
        )}
      </div>
      <label>
        内部审稿意见 <small>只写入选稿单</small>
        <textarea
          rows={2}
          aria-label="内部审稿意见"
          value={p.note}
          maxLength={72}
          placeholder="例如，保留瓶底阴影，检查缩小后能否看清磨砂边缘。"
          onChange={e => set({ note: e.target.value })}
        />
      </label>
      <canvas
        ref={sheet}
        width="1920"
        height="1200"
        role="img"
        aria-label={'内部选稿单 · ' + (image?.id ?? '未定稿')}
      />
      <div className="proof-row">
        <button
          className="button main"
          disabled={busy || !photos || !!issues.length}
          onClick={() => save(true)}
        >
          <FileArchive size={16} />
          下载交付 ZIP
        </button>
        <button className="button subtle" disabled={busy || !photos} onClick={() => save(false)}>
          <Download size={16} />
          内部选稿单 PNG
        </button>
      </div>
      {error ? (
        <p role="alert">
          {error}{' '}
          <button
            className="proof-link"
            onClick={() => {
              fail('');
              retry(x => x + 1);
            }}
          >
            重新载入
          </button>
        </p>
      ) : message ? (
        <p role="status">{message}</p>
      ) : null}
      <small>
        交付 ZIP
        只收定稿照片、所需的插画原件与文件清单。备选照片和审稿意见留在内部选稿单里。当前选择和意见保存在本机浏览器。
      </small>
      {reset ? (
        <div className="proof-row proof-reset" role="group" aria-label="确认清空选稿">
          <span>清空本机的示例选稿和审稿意见？课程跟读进度会保留。</span>
          <button className="proof-link" onClick={() => confirmReset(false)}>
            取消
          </button>
          <button
            className="button subtle"
            onClick={e => {
              const container = e.currentTarget.closest('.proof');
              set(newProof());
              container?.scrollIntoView({ block: 'start' });
            }}
          >
            确认清空
          </button>
        </div>
      ) : (
        <button className="proof-link" disabled={busy} onClick={() => confirmReset(true)}>
          清空示例选稿和意见
        </button>
      )}
    </section>
  );
}

export function ProofLab({ exercise, active, step, start, move, watch }: Props) {
  const [p, update] = useState(restore);
  const [showHistory, film] = useState(() => exercise && new URLSearchParams(location.search).has('gallery'));
  const [personal, own] = useState(false);
  const [mounted, keep] = useState(false);
  const [visited, visit] = useState(exercise);
  const host = useRef<HTMLElement>(null);
  const task = orders[p.order];
  function save(patch: Partial<Proof>) {
    const next = { ...p, ...patch };
    update(next);
    writeLocal(pref, next);
    const nextIndex = proofStep(next);
    if (nextIndex !== step) move(nextIndex);
  }
  useEffect(() => {
    if (!active || !exercise) {
      film(false);
      return;
    }
    visit(true);
    if (personal || showHistory) return;
    // 根据讲解定位工作台，保留已经勾选的原件，不改变右侧课程的进度。
    const tab = step >= 5 && step <= 8 ? 1 : step === 9 ? 2 : 0;
    const format = tab === 1 ? Math.max(0, step - 6) : p.format;
    if (p.tab !== tab || p.format !== format) {
      const next = { ...p, tab, format };
      update(next);
      writeLocal(pref, next);
    }
  }, [active, exercise, personal, showHistory, step]);
  function changeFilm(value: boolean) {
    film(value);
    if (step !== 4) move(4);
    const u = new URL(location.href);
    for (const key of ['gallery', 'chapter', 'cue']) u.searchParams.delete(key);
    if (value) u.searchParams.set('gallery', '1');
    history.replaceState(null, '', u);
    if ((host.current?.getBoundingClientRect().top ?? 0) < 65)
      host.current?.scrollIntoView({ block: 'start' });
  }
  function tab(i: number) {
    save({ tab: i });
    if ((host.current?.getBoundingClientRect().top ?? 0) < 65)
      host.current?.scrollIntoView({ block: 'start' });
  }
  return (
    <section ref={host} hidden={!active} className="proof" aria-label="香水选稿台">
      {mounted && (
        <div hidden={!personal || !exercise}>
          <OwnPair leave={() => own(false)} />
        </div>
      )}
      {active && !exercise && (
        <>
          <header className="proof-row">
            <strong>朝雾柑橘 · 两款模型的棚拍样片</strong>
            <small>1280 × 960</small>
          </header>
          <ProofStage winner={-1} />
          <p>
            看左边的磨砂瓶肩，再看右边透过玻璃的吸管。两张样图对应同一段提示词，瓶身角度、光线和投影都有变化。
          </p>
          <div className="proof-row">
            <button className="button main" onClick={start}>
              试做选稿与交付
              <ArrowRight size={15} />
            </button>
            {watch && (
              <button className="proof-link" onClick={() => watch(4)}>
                <Play size={14} />
                看第 5 步选主图
              </button>
            )}
          </div>
        </>
      )}
      {exercise && showHistory && active && <HistoryFilm leave={() => changeFilm(false)} />}
      {(visited || exercise) && (
        <div hidden={!exercise || personal || showHistory} className="proof-work">
          <header className="proof-row">
            <strong>香水选稿台</strong>
            <button
              className="proof-link"
              onClick={() => {
                keep(true);
                own(true);
              }}
            >
              <Images size={15} />
              比较自己的图片
            </button>
          </header>
          <div className="proof-job">
            <div className="proof-row">
              <b>客户需求</b>
              <div className="proof-options">
                {orders.map((v, i) => (
                  <button key={v.name} aria-pressed={i === p.order} onClick={() => save({ order: i })}>
                    {v.name}
                  </button>
                ))}
              </div>
            </div>
            <p>{task.brief}</p>
          </div>
          <div className="proof-nav">
            {['选主图', '配文件', '验收交付'].map((t, i) => (
              <button key={t} aria-pressed={p.tab === i} onClick={() => tab(i)}>
                <span aria-hidden="true">{i + 1}</span>
                {t}
              </button>
            ))}
          </div>
          {p.tab === 0 ? (
            <ProofStage
              winner={p.winner}
              pick={winner => {
                save({ winner, tab: 1 });
                if ((host.current?.getBoundingClientRect().top ?? 0) < 65) host.current?.scrollIntoView();
              }}
              showGuide={() => changeFilm(true)}
            />
          ) : p.tab === 1 ? (
            <FormatDesk p={p} set={save} />
          ) : (
            <Delivery p={p} set={save} />
          )}
          <footer className="proof-row">
            {watch && (
              <button className="proof-link" onClick={() => watch(proofStep(p))}>
                <BookOpen size={15} />
                看第 {proofStep(p) + 1} 步
              </button>
            )}
            <small>
              {p.winner === -1 ? '未定主图' : '主图 ' + primary[p.winner].id}　已选 {p.formats.length} 份插画
            </small>
            {p.tab === 1 && (
              <button className="proof-link" onClick={() => tab(2)}>
                核对交付 <ArrowRight size={15} />
              </button>
            )}
            {p.tab === 2 && (
              <button className="proof-link" onClick={() => tab(0)}>
                <RotateCcw size={14} />
                返回选稿
              </button>
            )}
          </footer>
        </div>
      )}
    </section>
  );
}
