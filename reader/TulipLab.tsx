import { useEffect, useMemo, useState, useRef } from 'react';
import { ArrowRight, BookOpen, Check, Link2, Play, PenLine, Unlink2, X, Download } from 'lucide-react';
import { LessonFilm } from './LessonFilm';
import { TulipExample, Scope, Detail, type WorkProps } from './TulipScope';
import {
  after,
  before,
  notes,
  marked,
  swap,
  remove,
  readReceipt,
  sections,
  stageOf,
  inspectBrief,
  tulipBoard,
  type Receipt,
} from './tulip';
import { memoryKey, emptyWork, restore, diagnosis, progressLine, type Source } from './tulip-logic';
import { prepare, analyse, render, exportStudy, type Study, type Result } from './tulip-pixels';
import { tulipFilm } from './tulip-film';
import { annotationFrom } from './sketch-sheet';
import { PngIssue } from './alpha-pixels';
import './tulip.css';

function Film({ leave }: { leave: () => void }) {
  const v = useRef<HTMLVideoElement>(null);
  const query = new URLSearchParams(location.search);
  return (
    <div className="tp-grid">
      <div className="tp-row tp-sides">
        <strong>普通画布 · 画板实录</strong>
        <button className="tp-btn" onClick={leave}>
          <X size={14} />
          关掉实录
        </button>
      </div>
      <p>看魔棒什么时候变成实线，再用两种工具分开标出瓶子和影子。实录到填写说明为止，未提交生成。</p>
      <LessonFilm
        video={v}
        course={{ video: '', recording: tulipFilm }}
        step={Number(query.get('chapter')) - 1}
        cueMs={query.has('cue') ? Number(query.get('cue')) : undefined}
        practice={{ label: '回到圈选', open: leave }}
      />
    </div>
  );
}
const images: Record<Source, string> = { water: before, notes, flowers: after };
const sources: Record<Source, string> = { water: '早餐原片', notes: '画板标注', flowers: '白花样片' };
function Brief({ work, set, move, film, step }: { film: () => void; step: number } & WorkProps) {
  const [played, show] = useState(false);
  const [error, warn] = useState('');
  const { source, linked, text } = work;
  const clean = source === 'water',
    hasColour = /红框|红色|蓝色/.test(text);
  function change(src: Source) {
    set({ ...work, source: src, linked: false });
    show(false);
  }
  function write(value: string) {
    set({ ...work, text: value });
    show(false);
    warn('');
  }
  function board() {
    try {
      sessionStorage.setItem('tupu.table.transfer', text.trim());
      location.assign(tulipBoard + '&brief=1');
    } catch {
      warn('无法暂存说明。请先复制需要的文字，再打开画板。');
    }
  }
  return (
    <div className="tp-grid">
      <div className="tp-row tp-sides">
        <strong>{step === 10 ? '换成白花，还是清空桌面？' : '接的是哪张图？'}</strong>
        <button className="tp-btn" onClick={film}>
          <Play size={14} />
          看画板实录
        </button>
      </div>
      <div className="tp-seg">
        {(Object.keys(sources) as Source[]).map((k) => (
          <button key={k} aria-pressed={source === k} onClick={() => change(k)}>
            {sources[k]}
          </button>
        ))}
      </div>
      <div className="tp-wire">
        <div className="tp-grid">
          <img src={images[source]} alt={sources[source]} />
          <small>{sources[source]}</small>
        </div>
        <button
          type="button"
          className="tp-btn tp-icon"
          aria-label={linked ? '断开输入' : '接出图片'}
          aria-pressed={linked}
          onClick={() => {
            set({ ...work, linked: !linked });
            show(false);
          }}
        >
          {linked ? <Unlink2 size={18} /> : <Link2 size={18} />}
          <span>{linked ? '断开' : '接图'}</span>
        </button>
        <div className="tp-grid">
          {played ? (
            <img src={after} alt="固定白花样片" />
          ) : (
            <div className="tp-node">
              {linked && <img src={images[source]} alt="图片输入缩略图" />}
              <small>{linked ? '已接入' + sources[source] : '还没有输入'}</small>
            </div>
          )}
          <small>{played ? '课程回放' : '下游图片'}</small>
        </div>
      </div>
      <div role="status" className="tp-pad">
        {!linked
          ? '点中间的接图按钮。主站操作是从原片右侧加号选择「图片」。'
          : !clean
            ? source === 'notes'
              ? '这张图已印着红蓝线。要复现主课，请改接早餐原片。要试主站画板，可在下方带说明去标注。'
              : '这是换好花的参考稿。回到早餐原片，从还有水瓶的那张图开始。'
            : played
              ? '这是固定的白花样片。即使改成紫色鸢尾或移除水瓶，画面也一样。说明已经保留在这里。'
              : '核对缩略图里有没有水瓶。主课接入原片，没有把画板的红框带过来。'}
      </div>
      <div className="tp-row tp-sides">
        <strong>修图说明</strong>
        <small>{text.length} / 500</small>
      </div>
      <div className="tp-row">
        {[
          [swap, '换成白花'],
          [remove, '只移除水瓶'],
          [marked, '分色标注'],
        ].map(([body, name]) => (
          <button key={name} className="tp-btn" onClick={() => write(body)} aria-pressed={text === body}>
            {name}
          </button>
        ))}
      </div>
      <textarea
        value={text}
        maxLength={500}
        rows={4}
        aria-label="修图说明"
        onChange={(e) => write(e.target.value)}
        placeholder="打算如何处理水瓶、长影和反光？要保留什么？"
      />
      <div className="tp-checks">
        {inspectBrief(text).map(([name, yes]) => (
          <div key={name} data-pass={yes}>
            {yes ? <Check size={15} /> : <PenLine size={14} />}
            {name}
          </div>
        ))}
      </div>
      <small>
        这里只查关键词。
        {hasColour && source !== 'notes'
          ? '原片没有颜色标记。请改用位置描述，或去画板补上对应颜色。'
          : '还要核对花的数量、光线和保留项。'}
      </small>
      <div className="tp-row">
        <button
          className="tp-btn tp-main"
          disabled={!clean || !linked || !text.trim()}
          onClick={() => show(true)}
        >
          回放白花样片
        </button>
        <button className="tp-btn" disabled={!text.trim()} onClick={board}>
          带说明去画板 <ArrowRight size={14} />
        </button>
        <button className="tp-btn" onClick={() => move(11)}>
          检查交付
        </button>
      </div>
      {played && (
        <div className="tp-grid">
          <img className="tp-preview" src={after} alt="白花样片在主站课程里反复使用" />
          <small>课程样片 · 这张图与说明无关。清空桌面的版本需要另外出图。</small>
        </div>
      )}
      {error && (
        <p role="alert">
          {error} <a href={tulipBoard}>打开画板</a>
        </p>
      )}
      <small>
        带去画板的只有文字。画板始终从早餐原片开始，圈线需要自己画，点「检查输入」可看标注图。这里不连接主站账号或模型。
      </small>
    </div>
  );
}
function Output({
  data,
  output,
  work,
  receipt,
  annotation,
  attach,
  move,
}: {
  data: Study;
  output: Result;
  receipt?: Receipt;
  annotation?: HTMLCanvasElement;
  attach: (item?: HTMLCanvasElement) => void;
} & WorkProps) {
  const [message, tell] = useState('');
  const [busy, lock] = useState(false);
  const ref = useRef<HTMLCanvasElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const sample = useRef<HTMLCanvasElement>(null);
  const pending = useRef(0);
  useEffect(
    () => () => {
      pending.current++;
    },
    [],
  );
  useEffect(() => {
    if (annotation) sample.current?.getContext('2d')?.drawImage(annotation, 0, 0);
  }, [annotation]);
  async function choose(blob: File) {
    const n = ++pending.current;
    lock(true);
    tell('');
    try {
      const { art } = await annotationFrom(blob);
      if (art.width !== 1280 || art.height !== 960) throw new PngIssue('请选早餐画板导出的 1280 × 960 PNG。');
      if (n === pending.current) attach(art);
    } catch (err) {
      if (n === pending.current)
        tell(
          (err instanceof PngIssue ? err.message : '图片无法打开。') +
            (annotation ? '已保留上一张标注。' : ''),
        );
    } finally {
      if (n === pending.current) lock(false);
    }
  }
  useEffect(() => {
    ref.current?.getContext('2d')?.putImageData(render(data, output.mask, 'proof'), 0, 0);
  }, [data, output]);
  const { summary } = output;
  const ready = summary.pixels > 0;
  async function save(kind: 'proof' | 'mask' | 'zip') {
    lock(true);
    tell('');
    try {
      const blob = await exportStudy(kind, data, output, work, receipt, annotation);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download =
        kind === 'zip'
          ? '窗边早餐修图交接.zip'
          : kind === 'proof'
            ? '窗边早餐试拼.png'
            : '窗边早餐黑白范围.png';
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 15000);
      tell('已准备好「' + a.download + '」。');
    } catch {
      tell('未能导出，请重新加载原片后重试。');
    } finally {
      lock(false);
    }
  }
  return (
    <div className="tp-grid">
      {receipt && (
        <div className="tp-pad tp-grid">
          <strong>画板检查 · {receipt.count} 个标记</strong>
          <div className="tp-readings">
            {receipt.region ? '改选中区域' : '整张重画'} · {receipt.copy ? '新建节点' : '覆盖本图'}
          </div>
          <p>{receipt.prompt}</p>
          <small>
            {!receipt.copy ? '覆盖前先保存原片。' : ''}
            {!receipt.region ? '只换右侧摆件时，请核对生成方式。' : ''}
            这里只带回上次检查的文字和选项。下方显示课堂选区。
          </small>
        </div>
      )}
      <div className="tp-row tp-sides">
        <strong>{ready ? '课堂试拼 · 沿范围拼合样片' : '还没有圈选，先看早餐原片'}</strong>
        <button className="tp-btn" onClick={() => move(9)}>
          {ready ? '调整范围' : '去圈选'}
        </button>
      </div>
      <div className="tp-photo">
        <canvas width="1280" height="960" ref={ref} aria-label="当前范围的试拼图" />
      </div>
      <div className="tp-pad tp-grid">
        <div className="tp-readings">{progressLine(summary)}</div>
        <p>{diagnosis(summary)}</p>
        <small>直接拼合两张课件，边界没有羽化。白花样片不能用于验收「只移除水瓶」的要求。</small>
      </div>
      <Detail data={data} output={output} />
      <div className="tp-pad tp-grid">
        <div className="tp-row tp-sides">
          <strong>交接前，重读说明</strong>
          <button className="tp-btn" onClick={() => move(7)}>
            修改说明
          </button>
        </div>
        <p>{work.text || '还没有写说明，可以先保存范围，再写替换要求。'}</p>
      </div>
      <div className="tp-pad tp-grid">
        <div className="tp-row tp-sides">
          <strong>{annotation ? '我的画板标注' : '附上自己的圈线'}</strong>
          <input
            type="file"
            accept="image/png"
            aria-label="早餐画板 PNG"
            ref={file}
            hidden
            onChange={(e) => {
              const image = e.target.files?.[0];
              e.target.value = '';
              if (image) void choose(image);
            }}
          />
          <div className="tp-row">
            <button className="tp-btn" disabled={busy} onClick={() => file.current?.click()}>
              {annotation ? '换一张' : '选择画板 PNG'}
            </button>
            {annotation && (
              <button
                className="tp-btn"
                disabled={busy}
                onClick={() => {
                  attach();
                  tell('已移出个人标注。');
                }}
              >
                移出交接包
              </button>
            )}
          </div>
        </div>
        {annotation && (
          <canvas
            ref={sample}
            width={1280}
            height={960}
            className="tp-preview"
            aria-label="我的早餐标注预览"
          />
        )}
        <small>
          {annotation
            ? '请对照说明检查颜色和轮廓。图片只在本页保留，刷新后需重新选择。'
            : '可选。使用早餐画板下载的 1280 × 960 PNG，只在本机打开。'}{' '}
          仅在导出交接包时附上，不改变选区和试拼。
        </small>
      </div>
      <div className="tp-row">
        {(['proof', 'mask', 'zip'] as const).map((k) => (
          <button
            className={'tp-btn' + (k === 'zip' ? ' tp-main' : '')}
            key={k}
            disabled={(!ready && !(k === 'zip' && annotation)) || busy}
            onClick={() => save(k)}
          >
            <Download size={14} />
            {{ proof: '试拼 PNG', mask: '黑白范围 PNG', zip: '交接包 ZIP' }[k]}
          </button>
        ))}
      </div>
      {message && <p role="status">{message}</p>}
      <small>
        交接包带上两张照片、示意标注和修图说明。
        {ready ? '另有课堂范围和试拼。' : '尚未圈选，不含范围和试拼。'}
        {annotation ? '另附刚选的画板 PNG。' : ''}想在主站导入起步画布，请用页面下方的练习包。
      </small>
    </div>
  );
}
function initial() {
  try {
    return restore(sessionStorage.getItem(memoryKey));
  } catch {
    return emptyWork();
  }
}
function receipt() {
  try {
    return readReceipt(sessionStorage.getItem('tupu.table.receipt'));
  } catch {}
}
type Props = {
  active: boolean;
  exercise: boolean;
  step: number;
  move: (i: number) => void;
  watch?: (i: number) => void;
  start: () => void;
};
export function TulipLab({ active, exercise, step, move, watch, start }: Props) {
  const [work, set] = useState(initial);
  const [data, load] = useState<Study>();
  const [failed, fail] = useState(false);
  const [saved, store] = useState(true);
  const [show, play] = useState(() => exercise && new URLSearchParams(location.search).has('boardfilm'));
  const stage = stageOf(step);
  const [last] = useState(receipt);
  const [annotation, attach] = useState<HTMLCanvasElement>();
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!exercise || !active || data) return;
    let here = true;
    prepare()
      .then((x) => {
        if (here) load(x);
      })
      .catch(() => {
        if (here) fail(true);
      });
    return () => {
      here = false;
    };
  }, [exercise, active, data]);
  const output = useMemo(() => (data ? analyse(data, work.past) : undefined), [data, work.past]);
  useEffect(() => {
    if (!active || !exercise) return;
    try {
      sessionStorage.setItem(memoryKey, JSON.stringify(work));
      store(true);
    } catch {
      store(false);
    }
  }, [work, active, exercise]);
  function sync(i: number, clip: boolean) {
    const u = new URL(location.href);
    for (const name of ['step', 'boardfilm', 'chapter', 'cue']) u.searchParams.delete(name);
    if (clip) u.searchParams.set('boardfilm', '1');
    else u.searchParams.set('step', String(i + 1));
    history.replaceState(null, '', u);
  }
  useEffect(() => {
    if (!active || !exercise || step !== 4) play(false);
    if (!active || !exercise) return;
    const q = new URLSearchParams(location.search);
    if (show && q.has('boardfilm') && step === 4) return;
    if (q.has('boardfilm') || Number(q.get('step')) !== step + 1) sync(step, false);
  }, [show, step, active, exercise]);
  function jump(i: number, movie = false) {
    play(movie);
    sync(i, movie);
    move(i);
    const node = ref.current;
    if (node && node.getBoundingClientRect().top < 60) node.scrollIntoView({ block: 'start' });
  }
  if (!active) return null;
  if (!exercise) return <TulipExample start={start} />;
  const run = { work, set, move: jump };
  const film = () => jump(4, true);
  return (
    <section ref={ref} className="tp-box tp-grid" aria-label="早餐修图台">
      {show ? (
        <Film leave={() => jump(4)} />
      ) : (
        <>
          <div className="tp-row tp-sides">
            <strong>窗边早餐 · 局部修图</strong>
            {watch && (
              <button className="tp-btn" onClick={() => watch(step)}>
                <BookOpen size={15} />
                看这一章
              </button>
            )}
          </div>
          <div className="tp-seg" role="group" aria-label="修图步骤">
            {sections.map(([t, i], k) => (
              <button key={t} aria-pressed={k === stage} onClick={() => jump(i)}>
                {t}
              </button>
            ))}
          </div>
          {stage === 0 ? (
            <TulipExample start={() => jump(4)} />
          ) : stage === 2 ? (
            <Brief {...run} step={step} film={film} />
          ) : data && output ? (
            stage === 1 ? (
              <Scope {...run} data={data} output={output} film={film} />
            ) : (
              <Output
                {...run}
                data={data}
                output={output}
                receipt={last}
                annotation={annotation}
                attach={attach}
              />
            )
          ) : failed ? (
            <p role="alert">
              课堂图片没有载入。
              <button className="tp-btn" onClick={() => location.reload()}>
                重新加载
              </button>
            </p>
          ) : (
            <p role="status">正在打开两张早餐照片…</p>
          )}
          <div className="tp-foot tp-row tp-sides">
            <small>{saved ? '范围和说明留在当前标签页。' : '无法暂存，离开前请先下载。'}</small>
            <a href={tulipBoard} target="_blank" rel="noreferrer">
              在独立画板试圈水瓶 ↗
            </a>
          </div>
        </>
      )}
    </section>
  );
}
