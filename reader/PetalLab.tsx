import { useEffect, useRef, useState, useLayoutEffect } from 'react';
import {
  ArrowRight,
  Check,
  ChevronRight,
  Download,
  Film,
  Image as ImageIcon,
  Layers3,
  Link2,
  Move,
  Plus,
  RotateCcw,
} from 'lucide-react';
import { AlphaProbe } from './AlphaProbe';
import { MaterialLink, SplitSource, ClearSource } from './PetalSource';
import { cardArt, layeredFile } from './petal-art';
import { loadPhoto, photoBlob } from './pitch-slide';
import {
  materials,
  originals,
  invitation,
  sizeOf,
  cleanCard,
  themes,
  offset,
  entry,
  modeOf,
  tabStep,
  tabFor,
  type Tab,
  type Mode,
  type Material,
  type Invitation,
} from './petal';
import type { Lesson } from './data';
import './petal.css';

type Props = {
  lesson: Lesson;
  exercise: boolean;
  active: boolean;
  step: number;
  start: () => void;
  move: (i: number) => void;
  watch?: (i: number) => void;
};
type Source = Material | 'poster' | 'flat' | 'terrace' | 'invite';
function displayImage(source: Source) {
  return source === 'invite' ? '/learn/media/bloom-invite.jpg' : originals[source];
}
export function PetalGallery({ mode, start, resume }: { mode: Mode; start?: () => void; resume?: boolean }) {
  const split = mode === 'split';
  const views: [Source, string, string][] = [
    split
      ? ['poster', '原海报', '拿到一张带蓝色标题的海报。先取出红花，保留原稿。']
      : ['flat', '方格示意', '这张猫咪图是 JPG，方格已经印在画面里。用它排版会带上整块底。'],
    ['poppy', '透明花朵', '真正的透明 PNG。粉色和绿色的底能穿过花朵四周，花茎在底边结束。'],
    ['terrace', '换场景', '演练用的露台样片。花瓣的形状、颜色和朝向都有变化。'],
    ['invite', '邀请卡', '本机排版成品。希望沿用花朵形状时，直接把透明图叠到新卡片上。'],
  ];
  const [at, choose] = useState(-1);
  const compare = at === -1;
  const [dark, base] = useState(false);
  const [src, name, intro] = views[compare ? 1 : at];
  return (
    <section className="petal petal-gallery" aria-label="虞美人作品对照">
      <div className="petal-row">
        <strong>{split ? '一张海报，三份延伸素材' : '看得见方格，不一定透明'}</strong>
        <div className="petal-row">
          {!compare && (
            <button className="petal-text" onClick={() => choose(-1)}>
              并排对照
            </button>
          )}
          <button className="petal-text" onClick={() => base(!dark)} aria-pressed={dark}>
            {dark ? '换浅色纸' : '换深色纸'}
          </button>
        </div>
      </div>
      <div className="petal-hero" data-night={dark} data-paired={compare}>
        {compare && <img src={displayImage(views[0][0])} alt={views[0][1]} />}
        <img key={src} src={displayImage(src)} alt={name} />
      </div>
      <div className="petal-strip">
        {views.map(([id, title], i) => (
          <button key={id} aria-pressed={at === i} onClick={() => choose(i)}>
            <img src={displayImage(id)} alt="" />
            {title}
          </button>
        ))}
      </div>
      <p role="status">
        {compare
          ? split
            ? '换一次纸色。左边的海报有完整底图，右边的花朵可以单独使用。'
            : '换一次纸色。猫咪周围的方格印在 JPG 里，只有花朵四周能透出纸色。'
          : intro}
      </p>
      {split && start && src === 'poster' && (
        <a className="petal-text" download="植物展-原海报.jpg" href={originals.poster}>
          <Download size={14} />
          下载原海报
        </a>
      )}
      {start && (
        <button className="button main" onClick={start}>
          {resume ? '继续刚才的练习' : split ? '从海报提取花朵' : '试做透明素材'}
          <ArrowRight size={15} />
        </button>
      )}
    </section>
  );
}

function Scene({
  mode,
  material,
  step,
  guide,
  move,
  done,
}: {
  mode: Mode;
  material: Material;
  step: number;
  guide: string;
  move: (i: number) => void;
  done: () => void;
}) {
  const n = offset(mode);
  const [connected, link] = useState(step >= 6 + n);
  const [text, write] = useState(step >= 7 + n ? guide : '');
  const [shown, run] = useState(false);
  const [choice, choose] = useState(0);
  const [warn, say] = useState('');
  // A chapter link can enter this scene after an earlier visit. Keep the learner's own text.
  useEffect(() => {
    if (step >= 6 + n && step < 8 + n) link(true);
    if (step === 7 + n) write((previous) => previous || guide);
  }, [step, guide, n]);
  const badMaterial = material === 'gray';
  function produce() {
    if (!connected) return say('先从独立的花朵右边接出一个图片节点。');
    if (!text.trim()) return say('先写一句给花换场景的指令。');
    say('');
    run(true);
    move(7 + n);
  }
  return (
    <>
      <div className="petal-row">
        <strong>把花接到下游</strong>
        <button
          className="petal-text"
          onClick={() => {
            link(false);
            write('');
            run(false);
            say('');
            choose(0);
            move(5 + n);
          }}
        >
          <RotateCcw size={14} />
          重新连线
        </button>
      </div>
      <div className="petal-pair">
        <div>
          <small>上游 · {materials[material].title}</small>
          <div className="petal-grid">
            <img src={originals[material]} alt="花朵主体" />
          </div>
        </div>
        <div className="petal-wire">
          {connected ? (
            <Link2 size={18} />
          ) : (
            <button
              aria-label="从花朵新建下游图片"
              onClick={() => {
                link(true);
                say('');
                move(6 + n);
              }}
            >
              <Plus size={18} />
            </button>
          )}
        </div>
        <div>
          <small>下游 · {shown ? '预置样片' : '图片节点'}</small>
          <div>
            {shown ? (
              <img src={originals.terrace} alt="露台广告样片" />
            ) : (
              <span>
                <ImageIcon size={26} />
                {connected ? '等待场景提示词' : '点 + 连线'}
              </span>
            )}
          </div>
        </div>
      </div>
      {badMaterial && (
        <p className="petal-tip">
          你添加的是黑白花朵。固定露台样片使用彩色原图，邀请卡仍会保留你的黑白效果。
        </p>
      )}
      {connected && (
        <div className="petal-editor">
          <div className="petal-row">
            <strong>@花朵主体</strong>
            <button
              className="petal-text"
              onClick={() => {
                write(guide);
                run(false);
                say('');
                move(7 + n);
              }}
            >
              填入场景示例
            </button>
          </div>
          <textarea
            aria-label="场景提示词"
            maxLength={450}
            rows={3}
            placeholder="先写想保留的细节，再补充花瓶、露台和光线。"
            value={text}
            onChange={(e) => {
              write(e.target.value);
              run(false);
              say('');
            }}
          />
          <div className="petal-row">
            <small>只回放固定样片。改写不会请求生成。</small>
            <button className="button main" onClick={produce}>
              查看演练结果
            </button>
          </div>
        </div>
      )}
      {warn && <p role="alert">{warn}</p>}
      {shown && (
        <>
          <strong>客户要求花瓣的位置、形状都不变，你会怎么做？</strong>
          <div className="petal-group">
            <button aria-pressed={choice === 1} onClick={() => choose(1)}>
              再写一次保持不变
            </button>
            <button aria-pressed={choice === 2} onClick={() => choose(2)}>
              用原图直接排版
            </button>
          </div>
          {choice !== 0 && (
            <p role="status">
              {choice === 1
                ? '看样片里的花心大小和花瓣朝向。写明保留有帮助，重新生成仍会改变细节。'
                : '对，直接放入透明原件就能保留花瓣形状。适合需要严格一致的版面。'}
            </p>
          )}
          <div className="petal-row">
            <a className="petal-text" href={originals.terrace} download="虞美人-露台样片.jpg">
              下载露台样片
            </a>
            <button className="button main" onClick={done}>
              用花朵做邀请卡
              <ArrowRight size={15} />
            </button>
          </div>
        </>
      )}
    </>
  );
}
function saveAs(data: Blob, name: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(data);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
function Card({ source, done }: { source: Material; done: () => void }) {
  const [config, change] = useState<Invitation>(invitation);
  const [picture, show] = useState<HTMLImageElement>();
  const [useOriginal, prefer] = useState(false);
  useEffect(() => prefer(false), [source]);
  const asset = useOriginal ? 'poppy' : source;
  const [loading, reload] = useState(0);
  const [status, say] = useState('');
  const [failed, setFailed] = useState(false);
  const revision = useRef(0);
  useLayoutEffect(() => {
    lock(false);
    return () => {
      revision.current++;
    };
  }, [source, asset]);
  const [busy, lock] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const form = cleanCard(config);
  const { width, height } = sizeOf(config.wide);
  const registered = !!picture && picture.getAttribute('src') === originals[asset];
  const complete = !!(form.heading && form.dates && form.venue);
  function set(part: Partial<Invitation>) {
    say('');
    change({ ...config, ...part });
  }
  useEffect(() => {
    let cancelled = false;
    show(undefined);
    say('');
    setFailed(false);
    loadPhoto(originals[asset])
      .then((img) => {
        if (!cancelled) show(img);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [asset, loading]);
  useEffect(() => {
    const c = canvas.current;
    if (!c) return;
    const p = c.getContext('2d');
    p?.clearRect(0, 0, c.width, c.height);
    if (registered) p?.drawImage(cardArt(picture!, form), 0, 0);
  }, [picture, config, registered]);
  const drag = useRef<{ start: number; from: number }>();
  async function download(psd: boolean) {
    if (busy || !picture || !registered || !complete) return;
    const job = ++revision.current;
    lock(true);
    say(psd ? '正在整理 6 个图层…' : '正在生成 PNG…');
    try {
      const data = psd ? await layeredFile(picture, form) : await photoBlob(cardArt(picture, form));
      if (job !== revision.current) return;
      saveAs(data, '植物展邀请卡-' + width + 'x' + height + (psd ? '.psd' : '.png'));
      say(
        psd ? 'PSD 已导出。6 个独立像素图层，文字已栅格化。' : 'PNG 已导出。成品含底色，花朵原件可单独下载。'
      );
      done();
    } catch {
      if (job === revision.current) say('导出失败。请重新尝试或先下载 PNG。');
    } finally {
      if (job === revision.current) lock(false);
    }
  }
  return (
    <>
      <div className="petal-row">
        <strong>
          邀请卡 · {width} × {height}
        </strong>
        <div className="petal-group">
          {['竖版', '横版'].map((t, i) => (
            <button
              key={t}
              disabled={busy}
              aria-pressed={config.wide === !!i}
              onClick={() => set({ wide: !!i })}
            >
              {t}
            </button>
          ))}
        </div>
      </div>
      <div className={'petal-design ' + (config.wide ? 'is-wide' : '')}>
        <div className="petal-artboard">
          <canvas
            width={width}
            height={height}
            aria-label="邀请卡成稿预览"
            role="img"
            ref={canvas}
            onPointerDown={(e) => {
              if (!busy && e.isPrimary) {
                e.currentTarget.setPointerCapture(e.pointerId);
                drag.current = { start: e.clientX, from: config.shift };
              }
            }}
            onPointerMove={(e) => {
              if (!e.isPrimary || !drag.current || !e.currentTarget.hasPointerCapture(e.pointerId) || busy)
                return;
              set({
                shift: Math.round(
                  Math.max(
                    -90,
                    Math.min(
                      90,
                      drag.current.from +
                        ((e.clientX - drag.current.start) * width) /
                          e.currentTarget.getBoundingClientRect().width
                    )
                  )
                ),
              });
            }}
            onLostPointerCapture={() => {
              drag.current = undefined;
            }}
          />
          <small>
            <Move size={13} /> 在卡片上左右拖动花朵
          </small>
        </div>
        <fieldset className="petal-fields" disabled={busy}>
          <div className="petal-group petal-papers">
            {themes.map((t, i) => (
              <button key={t.name} aria-pressed={config.theme === i} onClick={() => set({ theme: i })}>
                <i style={{ background: t.paper }} />
                {t.name}
              </button>
            ))}
          </div>
          {(
            [
              ['heading', '标题', 6],
              ['dates', '展期', 22],
              ['venue', '地点与落款', 20],
            ] as const
          ).map(([key, title, n]) => (
            <label key={key}>
              {title}
              <input
                type="text"
                value={config[key]}
                maxLength={n}
                onChange={(e) => set({ [key]: e.target.value })}
              />
            </label>
          ))}
          <label>
            <span>
              花朵大小 <b>{config.scale}%</b>
            </span>
            <input
              type="range"
              min={73}
              max={110}
              value={config.scale}
              aria-label="花朵大小"
              onChange={(e) => set({ scale: Number(e.target.value) })}
            />
          </label>
          <label>
            <span>
              左右位置 <b>{config.shift} px</b>
            </span>
            <input
              type="range"
              min={-90}
              max={90}
              value={config.shift}
              aria-label="左右位置"
              onChange={(e) => set({ shift: Number(e.target.value) })}
            />
          </label>
          <label className="petal-inline">
            <input type="checkbox" checked={config.over} onChange={(e) => set({ over: e.target.checked })} />
            让花瓣压住英文标题
          </label>
          <button
            className="petal-text"
            onClick={() => {
              set(invitation());
              prefer(false);
            }}
          >
            <RotateCcw size={14} />
            还原排版
          </button>
        </fieldset>
      </div>
      {source !== 'poppy' && (
        <label className="petal-inline">
          <input
            type="checkbox"
            checked={useOriginal}
            disabled={busy}
            onChange={(e) => prefer(e.target.checked)}
          />
          改用 1122 × 1402 彩色原件，避免放大小图
        </label>
      )}
      <p className="petal-tip">
        {materials[asset].title} · {materials[asset].size}。
        {asset !== 'poppy' ? '当前尺寸可能不足，交付前核对清晰度。' : ''}排版会延长花茎至纸边。PSD 含 6
        个像素图层，文字已栅格化。自选检测图不会带进邀请卡。
      </p>
      {!complete && <p role="alert">导出前请填好标题、展期和地点。</p>}
      <div className="petal-row petal-actions">
        <MaterialLink asset={asset} />
        <button
          className="button subtle"
          disabled={busy || !registered || !complete}
          onClick={() => download(true)}
        >
          <Layers3 size={15} />
          分层 PSD
        </button>
        <button
          className="button main"
          disabled={busy || !registered || !complete}
          onClick={() => download(false)}
        >
          <Download size={15} />
          邀请卡 PNG
        </button>
      </div>
      {status && <p role="status">{status}</p>}
      {failed && (
        <p role="alert">
          暂时没有载入花朵。
          <button className="petal-text" onClick={() => reload((i) => i + 1)}>
            重新载入
          </button>
        </p>
      )}
      <a className="petal-text" href="/faq?topic=hidden-psd">
        交付主站 PSD，如何检查隐藏元素和原图？
      </a>
    </>
  );
}

export function PetalLab({ lesson, exercise, active, step, start, move, watch }: Props) {
  const mode = modeOf(lesson.id),
    split = mode === 'split';
  const [tab, switchTab] = useState<Tab>(() =>
    new URLSearchParams(location.search).get('inspect') === '1' ? 'alpha' : tabFor(mode, step)
  );
  const [material, setMaterial] = useState<Material>('poppy');
  const [ready, setPrepared] = useState(false);
  const [seen, mark] = useState<string[]>([]);
  const [visited, visitedTab] = useState<Tab[]>(() => (active && exercise ? [tab] : []));
  const [revision, nextAsset] = useState(0);
  const [session, reset] = useState(0);
  const box = useRef<HTMLElement>(null);
  const changedStep = useRef<number>(step);
  const guide = lesson.steps[6 + offset(mode)]?.prompt || '';
  function flag(name: string) {
    mark((prev) => (prev.includes(name) ? prev : [...prev, name]));
  }
  function select(t: Tab) {
    switchTab(t);
    visitedTab((s) => (s.includes(t) ? s : [...s, t]));
    const u = new URL(location.href);
    u.searchParams.delete('step');
    if (t === 'alpha') u.searchParams.set('inspect', '1');
    else u.searchParams.delete('inspect');
    history.replaceState(null, '', u);
  }
  function sync(i: number) {
    changedStep.current = i;
    move(i);
  }
  function open(t: Tab) {
    select(t);
    sync(tabStep(mode, t));
    if ((box.current?.getBoundingClientRect().top ?? 0) < 55) box.current?.scrollIntoView({ block: 'start' });
  }
  useEffect(() => {
    if (!active || !exercise) return;
    if (changedStep.current !== step) {
      changedStep.current = step;
      select(tabFor(mode, step));
    } else visitedTab((prev) => (prev.includes(tab) ? prev : [...prev, tab]));
  }, [step, active, exercise]);
  function add(asset: Material) {
    setMaterial(asset);
    nextAsset((i) => i + 1);
    setPrepared(true);
    mark(['source']);
    open('alpha');
  }
  const root = split ? '拆出花朵' : '准备素材';
  const tasks: [Tab, string][] = [
    ['source', root],
    ['alpha', '验透明'],
    ['scene', '换场景'],
    ['card', '邀请卡'],
  ];
  const Source = split ? SplitSource : ClearSource;
  const action =
    tab === 'alpha'
      ? 4 + offset(mode)
      : tab === 'source'
        ? Math.min(step, 4 + offset(mode))
        : tab === 'scene'
          ? Math.max(5 + offset(mode), Math.min(step, 7 + offset(mode)))
          : 8 + offset(mode);
  const [confirm, ask] = useState(false);
  return (
    <div hidden={!active}>
      {!exercise && active && <PetalGallery mode={mode} start={start} resume={visited.length > 0} />}
      <section className="petal petal-work" hidden={!exercise} ref={box} aria-label="花展练习台">
        <div className="petal-row">
          <strong>花展设计室</strong>
          <small>本机练习 · 0 金币</small>
          <button className="petal-text" onClick={() => ask(true)}>
            <RotateCcw size={14} />
            重来
          </button>
        </div>
        {confirm && (
          <div className="petal-row petal-tip">
            <span>清空本次练习和邀请卡排版？</span>
            <button onClick={() => ask(false)}>取消</button>
            <button
              className="button main"
              onClick={() => {
                reset((i) => i + 1);
                mark([]);
                setPrepared(false);
                setMaterial('poppy');
                visitedTab(['source']);
                ask(false);
                open('source');
              }}
            >
              清空练习
            </button>
          </div>
        )}
        <div className="petal-tabs">
          {tasks.map(([t, name], i) => (
            <button key={t} aria-label={name} aria-pressed={tab === t} onClick={() => open(t)}>
              {seen.includes(t) ? <Check size={14} /> : <span>{i + 1}</span>}
              {name}
            </button>
          ))}
        </div>
        <div key={session} className="petal-part">
          {tab !== 'source' && !ready && (
            <small>从本节开始，使用已备好的{materials[material].title}练习。</small>
          )}
          {visited.includes('source') && (
            <div hidden={tab !== 'source'}>
              <Source active={active && exercise && tab === 'source'} add={add} move={sync} step={step} />
            </div>
          )}
          {visited.includes('alpha') && (
            <div hidden={tab !== 'alpha'}>
              <AlphaProbe
                key={revision}
                src={originals[material]}
                label={materials[material].title}
                onExplore={(a) => {
                  flag(a);
                  if (
                    (a === 'background' && seen.includes('inspect')) ||
                    (a === 'inspect' && seen.includes('background'))
                  )
                    flag('alpha');
                }}
              />
              <p className="petal-tip">
                {seen.includes('alpha') ? '检查过两种显示方式。' : '切换底色，再点一下图像取样。'}
                完全透明的地方会透出底色。留意弯曲的花茎和花瓣缝隙，半透明像素不一定是白边。
              </p>
              <div className="petal-row">
                <MaterialLink asset={material} label="下载练习花朵" />
                <button className="button main" onClick={() => open('scene')}>
                  用花朵换场景
                  <ArrowRight size={15} />
                </button>
              </div>
              <small>自选文件只用于检查，后续练习和下载仍用示例花朵。</small>
            </div>
          )}
          {visited.includes('scene') && (
            <div hidden={tab !== 'scene'}>
              <Scene
                key={revision}
                mode={mode}
                step={tab === 'scene' && active && exercise ? step : -1}
                move={sync}
                material={material}
                guide={guide}
                done={() => {
                  flag('scene');
                  open('card');
                }}
              />
            </div>
          )}
          {visited.includes('card') && (
            <div hidden={tab !== 'card'}>
              <Card source={material} done={() => flag('card')} />
            </div>
          )}
        </div>
        <div className="petal-row petal-tail">
          {watch && (
            <button className="petal-text" onClick={() => watch(action)}>
              <Film size={14} />
              看第 {action + 1} 章操作
            </button>
          )}
          <a
            className="petal-text"
            href={entry(split ? 'clear' : 'split') + '?drill=1'}
            target="_blank"
            rel="noreferrer"
          >
            {split ? '没有海报，直接做透明素材' : '已有海报，试试分层'}
            <ChevronRight size={15} />
          </a>
        </div>
        <small>切换步骤会保留当前工作，刷新会清空。练习采用预制素材，邀请卡可真实导出。</small>
      </section>
    </div>
  );
}
