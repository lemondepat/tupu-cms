import { useState, useEffect, useRef, type ReactNode } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  ArrowDownToLine,
  Check,
  CirclePlus,
  Film,
  Image as Picture,
  MoveRight,
  PackageOpen,
  RotateCcw,
  Unlink2,
} from 'lucide-react';
import { SketchCompare } from './sketch-compare';
import { loadPhoto, photoBlob } from './pitch-slide';
import {
  drawing,
  still,
  marked,
  sheets,
  phaseAt,
  phases,
  frameOptions,
  cropWidth,
  linkAt,
  needed,
  choices,
  proposal,
  prepare,
  alternate,
  sourceNote,
  type Frame,
  type LinkState,
  type Plan,
} from './sketch';
import { PngIssue } from './alpha-pixels';
import { paintStudy, packStudy, annotationFrom, type Annotation } from './sketch-sheet';
import './sketch-lab.css';

type Props = {
  active: boolean;
  exercise: boolean;
  step: number;
  guide: string;
  start: () => void;
  move: (i: number) => void;
  watch?: (i: number) => void;
};
type LinkProps = { sheet: keyof typeof sheets; children: ReactNode; primary?: boolean };
function ToBoard({ sheet, children, primary }: LinkProps) {
  return (
    <a
      className={'button ' + (primary ? 'main' : 'subtle')}
      target="_blank"
      href={sheets[sheet]}
      rel="noreferrer"
    >
      {children}
      <ArrowUpRight size={15} />
    </a>
  );
}
export function SketchExample({ start, resume }: { start?: () => void; resume?: boolean }) {
  return (
    <section className="sk-box sk-example" aria-label="台灯草图与效果图">
      <div className="sk-row">
        <strong>把灯罩和底盘对齐看</strong>
        <small>原始线稿 × 课程样片</small>
      </div>
      <SketchCompare />
      {start && (
        <div className="sk-row">
          <ToBoard sheet="blank">从白纸起稿</ToBoard>
          <button className="button main" onClick={start}>
            {resume ? '继续台灯练习' : '从线稿开始'}
            <ArrowRight size={14} />
          </button>
        </div>
      )}
    </section>
  );
}
function MaterialOptions({ value, set }: { value: number; set: (n: number) => void }) {
  return (
    <div className="sk-options" aria-label="B 版灯罩材质" role="group">
      {choices.map((c, i) => (
        <button key={c.name} onClick={() => set(i)} aria-pressed={value === i}>
          <i style={{ background: c.ink }} />
          {c.name}
        </button>
      ))}
    </div>
  );
}
function Wire({ step, next }: { step: number; next: () => void }) {
  const [grid, toggle] = useState(true);
  const [guess, pick] = useState(0);
  const [frame, select] = useState<Frame>('4:3');
  return (
    <>
      <div className="sk-row">
        <strong>手绘草图 · 极简台灯</strong>
        <button className="sk-link" aria-pressed={grid} onClick={() => toggle(!grid)}>
          {grid ? '收起构图网格' : '打开构图网格'}
        </button>
      </div>
      <div className="sk-open">
        <div className="sk-picture">
          <img src={drawing} alt="极简台灯的手绘工业设计线稿" />
          {grid && <i />}
          <div className="sk-crop" style={{ width: cropWidth(frame) + '%' }} />
        </div>
        <div className="sk-side">
          <small>构图试框 · 1280 × 960 px</small>
          <strong>哪种比例能保留整个画面？</strong>
          <div className="sk-options">
            {frameOptions.slice(1).map((f) => (
              <button key={f} aria-pressed={frame === f} onClick={() => select(f)}>
                {f}
              </button>
            ))}
          </div>
          <p role="status">
            {frame === '4:3'
              ? '横向 4:3，左右的留白都能保留。'
              : '暗部是按中心裁切时会失去的留白。实际生成可能重新构图。'}
          </p>
          <ToBoard sheet="blank">打开白纸画板</ToBoard>
        </div>
      </div>
      <div className="sk-hint">
        <strong>灯杆落在底座的正中心吗？</strong>
        <div className="sk-options">
          {['正中心', '略偏右'].map((s, i) => (
            <button key={s} aria-pressed={guess === i + 1} onClick={() => pick(i + 1)}>
              {s}
            </button>
          ))}
        </div>
        {guess > 0 ? (
          <p role="status">
            {guess === 1 ? '再对照网格看一眼。' : '观察到了。'}
            灯杆在底盘中心右侧。细小的偏移也是设计的一部分。
          </p>
        ) : (
          <p>沿着窄灯杆往下看，比较它和底盘两边的距离。</p>
        )}
      </div>
      <div className="sk-row">
        <a className="sk-link" href={drawing} download="台灯线稿.jpg">
          下载线稿 <ArrowDownToLine size={15} />
        </a>
        <button className="button main" onClick={next}>
          从线稿接出图片
          <ArrowRight size={15} />
        </button>
      </div>
      <small>
        {step === 3 ? '先在白纸板上选比例，再画第一笔。' : '用课程线稿继续，另开的画板保留你自己的练习。'}
      </small>
    </>
  );
}

function Branch({
  value,
  set,
  step,
  move,
  guide,
}: {
  value: LinkState;
  set: (s: LinkState) => void;
  step: number;
  move: (i: number) => void;
  guide: string;
}) {
  const [errors, show] = useState(false);
  const [menu, open] = useState(false);
  const tips = needed(value);
  function change(s: Partial<LinkState>) {
    set({ ...value, viewing: false, ...s });
  }
  function connect() {
    change({ connected: true });
    move(6);
  }
  return (
    <>
      <div className="sk-row">
        <strong>从线稿连出一张图片</strong>
        <button
          className="sk-link"
          onClick={() => {
            open(false);
            show(false);
            set(linkAt(5, guide));
            move(5);
          }}
        >
          <RotateCcw size={14} />
          重试连线
        </button>
      </div>
      <div className="sk-flow">
        <div>
          <small>上游 · 原始线稿</small>
          <img src={drawing} alt="原始线稿" />
        </div>
        <div className="sk-arrow">
          {value.connected ? (
            <MoveRight size={26} />
          ) : (
            <button aria-label="从草图右侧新建图片" onClick={connect}>
              <CirclePlus size={29} />
            </button>
          )}
        </div>
        <div>
          <small>下游 · {value.viewing ? '预置样片' : '图片节点'}</small>
          {value.viewing ? (
            <img src={still} alt="香槟金台灯样片" />
          ) : (
            <div className="sk-empty">
              <Picture size={21} />
              <span>{value.connected ? value.frame : '点 + 接图片'}</span>
            </div>
          )}
        </div>
      </div>
      <div className="sk-composer">
        <div className="sk-row">
          {value.connected ? (
            <button
              className="sk-ref"
              aria-label="断开此输入"
              title="断开此输入"
              onClick={() => {
                change({ connected: false });
                move(5);
              }}
            >
              <img src={drawing} alt="" />
              @台灯草图 <Unlink2 size={13} />
            </button>
          ) : (
            <button className="sk-link" onClick={connect}>
              <CirclePlus size={16} />
              连接台灯草图
            </button>
          )}
          <button
            className="sk-link"
            onClick={() => {
              change({ prompt: guide });
              move(8);
            }}
          >
            一键填入示例提示词
          </button>
        </div>
        <textarea
          aria-label="材质与布光指令"
          value={value.prompt}
          maxLength={540}
          rows={4}
          placeholder="保留哪些结构？给灯罩和底座指定材质，再写环境、光线。"
          onChange={(e) => change({ prompt: e.target.value })}
        />
        <div className="sk-row">
          <button
            className="sk-link"
            aria-label="画质与比例"
            aria-expanded={menu}
            onClick={() => open(!menu)}
          >
            2K · {value.frame}　{menu ? '收起' : '画质与比例'}
          </button>
          <button
            className="button main"
            onClick={() => {
              if (tips.length) {
                show(true);
                return;
              }
              open(false);
              show(false);
              set({ ...value, viewing: true });
              move(9);
            }}
          >
            查看样片
            <ArrowRight size={15} />
          </button>
        </div>
        {menu && (
          <div className="sk-settings">
            <div className="sk-options">
              {frameOptions.map((f) => (
                <button
                  key={f}
                  onClick={() => {
                    change({ frame: f });
                  }}
                  aria-pressed={value.frame === f}
                >
                  {f}
                </button>
              ))}
            </div>
            <p>本题沿用横向 4:3。2K 是画质档位，成片尺寸请另查。换模型后请复看比例。</p>
          </div>
        )}
      </div>
      {errors && !!tips.length && (
        <div className="sk-hint" role="alert">
          {tips.map((t) => (
            <p key={t}>{t}</p>
          ))}
        </div>
      )}
      {value.viewing ? (
        <div className="sk-row">
          <p role="status">已载入 1280 × 960 教学样片。</p>
          <button className="button main" onClick={() => move(10)}>
            放大对照结构
            <ArrowRight size={15} />
          </button>
        </div>
      ) : (
        <p className="sk-hint">
          {step <= 5
            ? '点草图右侧加号。断开参考输入后，即使画幅还是 4:3，草图也不会作为参考图一起提交。'
            : '核对 @台灯草图 和 4:3。这里显示固定教学样片，改写提示词不会生成新图。'}
        </p>
      )}
    </>
  );
}

function Redline({ go, step }: { go: () => void; step: number }) {
  const [pick, answer] = useState(0);
  return (
    <>
      <div className="sk-row">
        <strong>只改灯罩，怎么画？</strong>
        <small>普通画板 · 本机实测</small>
      </div>
      <div className="sk-open">
        <img className="sk-mark" src={marked} alt="画板合成的台灯线稿，有红色箭头和圈住灯罩的套索轮廓" />
        <div className="sk-side">
          <small>画板输入图 · 4:3</small>
          <strong>先试一条箭头，再圈出灯罩</strong>
          <p>
            打开台灯线稿，选「改选中区域」。先画箭头，看下方提示。换套索，逐点圈住灯罩，按回车或点起点闭合。
          </p>
          <ToBoard sheet="trace" primary>
            在画板试圈灯罩
          </ToBoard>
        </div>
      </div>
      <div className="sk-hint">
        <strong>要保留底盘，选一句更清楚的描述</strong>
        {['换成香槟金。', '只换灯罩为拉丝香槟金，保留灯杆、底盘和轮廓，去掉红色记号。'].map((s, i) => (
          <button key={s} className="sk-answer" aria-pressed={pick === i + 1} onClick={() => answer(i + 1)}>
            {s}
          </button>
        ))}
        {pick !== 0 && (
          <p role="status">
            {pick === 1 ? '还缺少修改范围。' : '这样把修改范围说清楚了。'}
            普通圈线是提示，不能保证圈外像素完全不变。点「检查输入」看看送出的图和文字。
          </p>
        )}
      </div>
      <p>
        {step === 12
          ? '做独立素材时可以使用透明背景。主站画板用支持透明的模型、整张重画且没有可见蒙版时，才会出现开关。'
          : '「加入画布」留一份平面图。关板后在本页下载。想改箭头，请在同一个标签页重开原画板。'}
      </p>
      <div className="sk-row">
        <a className="sk-link" href="/faq?topic=board-paper" target="_blank" rel="noreferrer">
          为什么开了透明背景仍有白底？
        </a>
        <button className="button main" onClick={go}>
          整理材质提案
          <ArrowRight size={15} />
        </button>
      </div>
    </>
  );
}

function download(data: Blob, name: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(data);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 35000);
}
function Delivery({
  plan,
  set,
  done,
  mark,
  attach,
}: {
  plan: Plan;
  set: (s: Plan) => void;
  done: () => void;
  mark?: Annotation;
  attach: (m?: Annotation) => void;
}) {
  const picker = useRef<HTMLInputElement>(null);
  const [pair, load] = useState<[HTMLImageElement, HTMLImageElement]>();
  const [busy, lock] = useState(false);
  const [status, say] = useState('');
  const [failed, fail] = useState(false);
  const [attempt, retry] = useState(0);
  const revision = useRef(0);
  const ref = useRef<HTMLCanvasElement>(null);
  const settings = prepare(plan);
  const ready = !!(settings.name && settings.note && pair);
  useEffect(() => {
    let stale = false;
    fail(false);
    Promise.all([loadPhoto(drawing), loadPhoto(still)])
      .then((images) => {
        if (!stale) load(images);
      })
      .catch(() => {
        if (!stale) fail(true);
      });
    return () => {
      stale = true;
      revision.current++;
    };
  }, [attempt]);
  useEffect(() => {
    if (ref.current && pair) paintStudy(ref.current, pair, plan, mark);
  }, [plan, pair, mark]);
  function update(p: Partial<Plan>) {
    say('');
    set({ ...plan, ...p });
  }
  async function add(file?: File) {
    if (busy) return;
    const current = ++revision.current;
    lock(true);
    say('正在读取批注…');
    try {
      let blob: Blob;
      if (file) blob = file;
      else {
        const r = await fetch(marked, { credentials: 'omit', redirect: 'error' });
        if (!r.ok) throw Error();
        blob = await r.blob();
      }
      const next = await annotationFrom(blob, !file);
      if (current !== revision.current) return;
      attach(next);
      say((file ? '你的画板稿' : '示例批注') + '已放在提案右上方，交接包会附上这张图。');
    } catch (e) {
      if (current === revision.current)
        say(e instanceof PngIssue ? e.message : '无法读取批注，请尝试重新导出 PNG。');
    } finally {
      if (current === revision.current) lock(false);
    }
  }
  async function save(zip: boolean) {
    const c = ref.current;
    if (!ready || busy || !c) return;
    const current = ++revision.current;
    lock(true);
    say('正在准备…');
    try {
      const result = zip ? await packStudy(c, settings, mark) : await photoBlob(c);
      if (current !== revision.current) return;
      download(result, zip ? '台灯设计交接包.zip' : '台灯材质提案.png');
      done();
      say(zip ? '已导出 ' + (mark ? 5 : 4) + ' 个文件，包含待打样说明。' : '已导出 1800 × 1200 PNG。');
    } catch {
      if (current === revision.current) say('导出失败，请检查素材后重试。');
    } finally {
      if (current === revision.current) lock(false);
    }
  }
  return (
    <>
      <div className="sk-row">
        <strong>台灯材质提案</strong>
        <small>1800 × 1200 · 横版</small>
      </div>
      {failed ? (
        <div role="alert">
          图片未载入。
          <button className="sk-link" onClick={() => retry((n) => n + 1)}>
            重试载图
          </button>
        </div>
      ) : (
        <canvas
          ref={ref}
          className="sk-sheet"
          width={1800}
          height={1200}
          aria-label="台灯材质提案预览"
          role="img"
        />
      )}
      <div className="sk-hint">
        <div className="sk-row">
          <strong>把圈选稿放进提案</strong>
          <a href={sheets.trace} target="_blank" rel="noreferrer" className="sk-link">
            打开线稿画板 <ArrowUpRight size={14} />
          </a>
        </div>
        <p>画好后点「加入画布」，关闭画板，下载 PNG，再在这里选入。图片只在本页读取，随提案导出。</p>
        <div className="sk-options">
          <input
            hidden
            type="file"
            ref={picker}
            aria-label="画板批注 PNG"
            accept="image/png,.png"
            disabled={busy}
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (file) add(file);
            }}
          />
          <button disabled={busy} onClick={() => picker.current?.click()}>
            {mark ? '更换画板稿' : '选择画板 PNG'}
          </button>
          <button disabled={busy} onClick={() => add()}>
            用示例批注
          </button>
          {mark && (
            <button
              disabled={busy}
              onClick={() => {
                attach();
                say('已换回原始线稿。');
              }}
            >
              移除批注
            </button>
          )}
        </div>
        <small>
          {mark
            ? (mark.sample ? '示例批注' : '本机画板稿') + ' · ' + mark.art.width + ' × ' + mark.art.height
            : '可选 · 静态 PNG · 最多 16 MiB'}
        </small>
        {status && <p role="status">{status}</p>}
      </div>
      <fieldset className="sk-fields" disabled={busy}>
        <label>
          方案名称
          <input maxLength={10} value={plan.name} onChange={(e) => update({ name: e.target.value })} />
        </label>
        <div>
          <span>B 版灯罩 · 待打样</span>
          <MaterialOptions value={plan.finish} set={(finish) => update({ finish })} />
        </div>
        <label>
          核对记录
          <input maxLength={46} value={plan.note} onChange={(e) => update({ note: e.target.value })} />
        </label>
      </fieldset>
      {(!settings.name || !settings.note) && <p role="alert">请填好方案名称和核对记录。</p>}
      <div className="sk-row">
        <button
          className="sk-link"
          disabled={busy}
          onClick={() => {
            update(proposal());
            attach();
          }}
        >
          <RotateCcw size={15} />
          恢复示例
        </button>
        <div className="sk-row">
          <button className="button subtle" disabled={!ready || busy} onClick={() => save(false)}>
            提案 PNG
            <ArrowDownToLine size={15} />
          </button>
          <button className="button main" disabled={!ready || busy} onClick={() => save(true)}>
            设计交接包
            <PackageOpen size={16} />
          </button>
        </div>
      </div>

      <p className="sk-hint">
        {sourceNote} 交接包包括提案、两张原件和打样说明。{mark && '另附已选的画板批注 PNG。'}
      </p>
      <a href="/academy/course-whatsnew-3d-parts-recolor?drill=1" className="sk-link">
        下一步，给课程里的 3D 台灯换色 <ArrowUpRight size={14} />
      </a>
    </>
  );
}

function Compare({ plan, set, next }: { plan: Plan; set: (plan: Plan) => void; next: () => void }) {
  const [seen, check] = useState<number[]>([]);
  return (
    <>
      <div className="sk-row">
        <strong>沿轮廓检查五处结构</strong>
        <small role="status">已选看 {seen.length} / 5</small>
      </div>
      <SketchCompare onInspect={(i) => check((prev) => (prev.includes(i) ? prev : [...prev, i]))} />
      <div className="sk-hint">
        <strong>再从同一张线稿接出 B 版</strong>
        <p>
          主站画布上，先挪开 A
          版，再回到线稿右侧点加号。保留角度和底座，只换灯罩。选一种试样材质，下一版描述会一起写进交接包。
        </p>
        <MaterialOptions value={plan.finish} set={(finish) => set({ ...plan, finish })} />
        <p className="sk-quote">{alternate(plan)}</p>
      </div>
      <div className="sk-row">
        <ToBoard sheet="photo">在样片上批注</ToBoard>
        <button className="button main" onClick={next}>
          练习局部修改
          <ArrowRight size={15} />
        </button>
      </div>
    </>
  );
}
export function SketchLab({ active, exercise, step, guide, start, move, watch }: Props) {
  const [visited, visit] = useState(exercise);
  const [plan, set] = useState(proposal);
  const [mark, attach] = useState<Annotation>();
  const [link, change] = useState<LinkState>();
  const [generation, reset] = useState(0);
  const [exported, show] = useState(false);
  const panel = useRef<HTMLElement>(null);
  const at = phaseAt(step);
  useEffect(() => {
    if (exercise) visit(true);
  }, [exercise]);
  function jump(i: number) {
    move(i);
    requestAnimationFrame(() => {
      const el = panel.current;
      if (el && el.getBoundingClientRect().top < 60) el.scrollIntoView({ block: 'start' });
    });
  }
  return (
    <div hidden={!active} className="sk-studio">
      {!exercise && active && <SketchExample start={start} resume={visited} />}
      <section ref={panel} className="sk-box sk-work" aria-label="台灯设计室" hidden={!exercise}>
        <div className="sk-row">
          <strong>台灯设计室</strong>
          <small>本机演练 · 0 金币</small>
          {watch && (
            <button className="sk-link" onClick={() => watch(step)}>
              <Film size={16} />
              看第 {step + 1} 章演示
            </button>
          )}
        </div>
        <div className="sk-tabs" role="group" aria-label="台灯设计流程">
          {phases.map(([name, idx], i) => (
            <button aria-pressed={at === i} onClick={() => jump(idx)} key={name}>
              {name}
            </button>
          ))}
        </div>
        {(visited || exercise) && (
          <div key={generation}>
            <div className="sk-part" hidden={at !== 0}>
              <Wire step={step} next={() => jump(5)} />
            </div>
            <div className="sk-part" hidden={at !== 1}>
              <Branch
                step={step}
                guide={guide}
                value={link ?? linkAt(step, guide)}
                set={change}
                move={jump}
              />
            </div>
            <div className="sk-part" hidden={at !== 2}>
              <Compare
                plan={plan}
                set={(s) => {
                  set(s);
                  show(false);
                }}
                next={() => jump(13)}
              />
            </div>
            <div className="sk-part" hidden={at !== 3}>
              <Redline step={step} go={() => jump(14)} />
            </div>
            {at === 4 && exercise && (
              <div className="sk-part">
                <Delivery
                  plan={plan}
                  set={(s) => {
                    set(s);
                    show(false);
                  }}
                  mark={mark}
                  attach={(m) => {
                    attach(m);
                    show(false);
                  }}
                  done={() => show(true)}
                />
              </div>
            )}
          </div>
        )}
        <div className="sk-row sk-footer">
          <small>
            {exported ? (
              <>
                <Check size={13} /> 提案已导出
              </>
            ) : (
              '练习只在当前页保留。画板另开一页。'
            )}
          </small>
          <button
            className="sk-link"
            onClick={() => {
              reset((g) => g + 1);
              show(false);
              attach(undefined);
              set(proposal());
              change(undefined);
              jump(2);
            }}
          >
            <RotateCcw size={14} />
            重做练习
          </button>
        </div>
      </section>
    </div>
  );
}
