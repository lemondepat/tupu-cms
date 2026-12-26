import { useState, useRef, useEffect, type ReactNode } from 'react';
import { ArrowRight, Download, Eye, EyeOff, Image as ImageIcon, Layers3, Type, X } from 'lucide-react';
import {
  originals,
  materials,
  options,
  chooseAsset,
  clearDefaults,
  prepareTips,
  correctSettings,
  updateFormat,
  type Material,
  type Settings,
} from './petal';
import { layerList, layerView } from './petal-art';

type SourceProps = { step: number; move: (n: number) => void; add: (m: Material) => void; active: boolean };
export function MaterialLink({ asset, label }: { asset: Material; label?: string }) {
  return (
    <a className="button subtle" href={originals[asset]} download={materials[asset].file}>
      <Download size={15} />
      {label || '下载透明 PNG'}
    </a>
  );
}
function Pop({ title, close, children }: { title: string; close: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    d?.showModal();
    return () => d?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className="petal-pop"
      aria-label={title}
      onCancel={close}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div>
        <div className="petal-row">
          <strong>{title}</strong>
          <button aria-label="关闭弹窗" onClick={close}>
            <X size={18} />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
export function SplitSource({ step, move, add, active }: SourceProps) {
  const [ready, setReady] = useState(step >= 3);
  const [popup, pop] = useState<'split' | 'extract'>();
  const [method, choose] = useState(1);
  const [hidden, hide] = useState<string[]>([]);
  const [selected, select] = useState(step >= 4 ? 'flower' : '');
  const [gray, tone] = useState(false);
  const [solo, isolate] = useState(false);
  const [original, version] = useState(false);
  const [issue, warn] = useState('');
  const [rendered, shown] = useState(false);
  const [attempt, retry] = useState(0);
  const display = useRef<HTMLCanvasElement>(null);
  const material = chooseAsset(original, gray);
  const flower = selected === 'flower',
    canExtract = flower && !hidden.includes('flower');
  useEffect(() => {
    if (!active) {
      pop(undefined);
      return;
    }
    if (step >= 3) setReady(true);
    if (step >= 4 && !selected) select('flower');
  }, [step, active]);
  useEffect(() => {
    if (!active || !ready) return;
    let disposed = false;
    const c = display.current;
    warn('');
    shown(false);
    layerView(hidden, selected, gray, solo)
      .then((picture) => {
        if (!c || disposed) return;
        const p = c.getContext('2d');
        if (!p) throw Error();
        p.clearRect(0, 0, 720, 880);
        p.drawImage(picture, 0, 0);
        shown(true);
      })
      .catch(() => {
        if (!disposed) warn('图层未载入，请重试。');
      });
    return () => {
      disposed = true;
    };
  }, [selected, hidden, solo, gray, active, ready, attempt]);
  function pick(id: string) {
    select(id);
    isolate(false);
    if (id === 'flower' && step !== 4) move(4);
  }
  function toggle(id: string) {
    isolate(false);
    hide(hidden.includes(id) ? hidden.filter((x) => x !== id) : [...hidden, id]);
  }
  return (
    <>
      {!ready ? (
        <div className="petal-setup">
          <div className="petal-artboard">
            <img src={originals.poster} alt="待拆分的植物展海报" />
          </div>
          <div className="petal-note">
            <small>01　/　花展设计委托</small>
            <h3>只有一张平面海报</h3>
            <p>下一张邀请卡只用这朵红花。请保留原稿，分出独立的花朵，别把日期和标题一起带走。</p>
            <button
              className="button main"
              onClick={() => {
                pop('split');
                move(2);
              }}
            >
              <Layers3 size={16} />
              一键分层
            </button>
            <small>模拟拆分 · 已备好图层，不调用模型</small>
          </div>
        </div>
      ) : (
        <>
          <div className="petal-stack">
            <div className="petal-layers">
              <strong>图层 · 8 个元素</strong>
              {layerList.map((l) => (
                <div className="petal-layer" key={l.id} data-on={selected === l.id}>
                  <button aria-label={l.name} aria-pressed={selected === l.id} onClick={() => pick(l.id)}>
                    {l.kind === 'image' ? <ImageIcon size={14} /> : <Type size={14} />}
                    <span>{l.name}</span>
                  </button>
                  <button
                    aria-label={(hidden.includes(l.id) ? '显示' : '隐藏') + l.name}
                    onClick={() => toggle(l.id)}
                  >
                    {hidden.includes(l.id) ? <EyeOff size={14} /> : <Eye size={14} />}
                  </button>
                </div>
              ))}
            </div>
            <div className="petal-artboard">
              <canvas
                className="petal-grid"
                role="img"
                aria-label="植物展分层稿预览"
                ref={display}
                width={720}
                height={880}
              />
              {!!issue && (
                <button className="button subtle" onClick={() => retry((a) => a + 1)}>
                  {issue}
                </button>
              )}
            </div>
          </div>
          <div className="petal-row petal-actions">
            <button
              className="petal-text"
              aria-pressed={solo}
              disabled={!selected || hidden.includes(selected)}
              onClick={() => isolate(!solo)}
            >
              <Eye size={15} />
              {solo ? '查看全部' : '只看本层'}
            </button>
            {flower && (
              <button className="petal-text" aria-pressed={gray} onClick={() => tone(!gray)}>
                {gray ? '恢复彩色' : '调成黑白'}
              </button>
            )}
            <button
              className="button main"
              disabled={!canExtract || !rendered || !!issue}
              onClick={() => {
                version(false);
                pop('extract');
              }}
            >
              提取选中素材
              <ArrowRight size={15} />
            </button>
          </div>
          <p className="petal-tip" role="status">
            {!selected
              ? '在图层列表选「花朵主体」。试试眼睛按钮，检查关掉花朵后还剩哪些字。'
              : !flower
                ? '这层不是要交付的花。点「花朵主体」，再核对选框。'
                : !canExtract
                  ? '花朵已隐藏。点回眼睛图标，检查素材后再提取。'
                  : solo
                    ? '「只看本层」仅用于预览。要交单独的花，点「提取选中素材」。'
                    : gray
                      ? '黑白效果只作用于花朵。打开提取窗口，比较「当前效果」和「原始素材」。'
                      : '看选框里有哪些内容。点「提取选中素材」，确认预览里没有蓝色文字。'}
          </p>
          <a className="petal-text" href="/learn/image-editor/" target="_blank" rel="noreferrer">
            打开完整编辑练习，试改字与调色 ↗
          </a>
        </>
      )}
      {popup === 'split' && (
        <Pop title="一键分层" close={() => pop(undefined)}>
          <div className="petal-group">
            {options.map((o, i) => (
              <button aria-pressed={method === i} key={o.label} onClick={() => choose(i)}>
                {o.label}
              </button>
            ))}
          </div>
          <p>{options[method].use}</p>
          <p className="petal-tip">
            {method === 1
              ? '拆出一份分层编辑稿，原图保留。这份练习有 8 个元素和 1 张底图。'
              : '这次还要保留可编辑的日期和标题。换到「自动拆分」继续示例。'}
          </p>
          <button
            className="button main"
            disabled={method !== 1}
            onClick={() => {
              pop(undefined);
              setReady(true);
              move(3);
            }}
          >
            开始拆分
          </button>
          <small>本机只演练自动拆分。主站会重新绘制图层，文字和边缘可能有差异，先核对费用。</small>
        </Pop>
      )}
      {popup === 'extract' && (
        <Pop title="提取素材" close={() => pop(undefined)}>
          <div className="petal-group">
            {['当前效果', '原始素材'].map((v, i) => (
              <button key={v} onClick={() => version(!!i)} aria-pressed={original === !!i}>
                {v}
              </button>
            ))}
          </div>
          <div className="petal-grid petal-cut">
            <img src={originals[material]} alt={materials[material].title} />
          </div>
          <strong>
            {materials[material].title} · {materials[material].size}
          </strong>
          <p>
            {original
              ? '取回编辑前的彩色图，保留原始尺寸。适合重新排版。'
              : '使用当前尺寸和调色后的 PNG。提取时会去掉四周多余的透明留白。'}
          </p>
          <div className="petal-row">
            <MaterialLink asset={material} label="下载" />
            <button
              className="button main"
              onClick={() => {
                pop(undefined);
                add(material);
              }}
            >
              添加到画布
            </button>
          </div>
          <small>只添加到本页的演练画布。若要在电脑上留一份，请点「下载」。</small>
        </Pop>
      )}
    </>
  );
}

export function ClearSource({ step, move, add, active }: SourceProps) {
  const [settings, save] = useState<Settings>(step >= 5 ? correctSettings : clearDefaults);
  const [checked, check] = useState(false);
  const [created, make] = useState(step >= 3);
  const [preview, show] = useState(step === 5);
  const [reset, setReset] = useState(false);
  const tips = prepareTips(settings);
  useEffect(() => {
    if (active && step >= 3) make(true);
  }, [step, active]);
  const set = (patch: Partial<Settings>) => {
    save({ ...settings, ...patch });
    show(false);
  };
  const prompt = ['一朵朱红虞美人，主体完整居中，四周留白，无阴影', '插进玻璃花瓶，摆在石材桌面上'];
  return (
    <>
      <div className="petal-setup">
        <div className={'petal-artboard ' + (preview ? 'petal-grid' : '')}>
          {preview ? (
            <img src={originals.poppy} alt="已载入的虞美人透明样片" />
          ) : (
            <img src={originals.flat} alt="棋盘格已经印在 JPG 里的招财猫示意图" />
          )}
        </div>
        <div className="petal-note">
          <small>{preview ? '样片 · 1122 × 1402 PNG' : '先别急着用这张图'}</small>
          <h3>{preview ? '单独的花朵就绪' : '看见方格就透明吗？'}</h3>
          <p>
            {preview
              ? '点下方按钮，在不同底色上试花瓣边缘。正式项目也要打开实际文件核验。'
              : '示例中的猫是 JPG，灰白方格已经印在图里。现在做一朵可以叠在邀请卡上的花，先留下完整主体。'}
          </p>
          {preview ? (
            <button className="button main" onClick={() => add('poppy')}>
              检查透明样片
              <ArrowRight size={15} />
            </button>
          ) : !created ? (
            <button
              className="button main"
              onClick={() => {
                make(true);
                move(3);
              }}
            >
              新建图片节点
            </button>
          ) : (
            <small>
              示例模型 · Tupu Image 2.6 Flare
              <br />
              本地参数练习，不执行生成
            </small>
          )}
        </div>
      </div>
      {created && (
        <div className="petal-editor">
          <strong>仅勾选这次做透明花朵需要的描述</strong>
          {prompt.map((p, i) => (
            <label key={p}>
              <input
                type="checkbox"
                checked={i === 0 ? settings.subject : settings.location}
                onChange={(e) => {
                  set(i === 0 ? { subject: e.target.checked } : { location: e.target.checked });
                  move(4);
                }}
              />
              {p}
            </label>
          ))}
          <div className="petal-row">
            <div className="petal-group">
              {(['png', 'jpeg'] as const).map((f) => (
                <button
                  key={f}
                  aria-pressed={settings.format === f}
                  onClick={() => {
                    set(updateFormat(settings, f));
                    if (f === 'jpeg') setReset(true);
                    move(4);
                  }}
                >
                  {f === 'jpeg' ? 'JPG' : 'PNG'}
                </button>
              ))}
            </div>
            <label>
              <input
                type="checkbox"
                role="switch"
                disabled={settings.format !== 'png'}
                checked={settings.format === 'png' && settings.alpha}
                onChange={(e) => {
                  set({ alpha: e.target.checked });
                  setReset(false);
                  move(4);
                }}
              />
              透明背景
            </label>
            <button
              className="button main"
              onClick={() => {
                check(true);
                if (!tips.length) {
                  show(true);
                  move(5);
                  requestAnimationFrame(() =>
                    document.querySelector('.petal-work')?.scrollIntoView({ block: 'start' })
                  );
                }
              }}
            >
              {preview ? '重新检查' : '检查并看样片'}
            </button>
          </div>
          <div role="status">
            {checked && tips.length ? (
              tips.map((t) => (
                <p className="petal-tip" key={t}>
                  {t}
                </p>
              ))
            ) : reset ? (
              <p className="petal-tip">切换到 JPG 会关闭透明背景，切回 PNG 后请重新打开。</p>
            ) : preview ? (
              <p className="petal-tip">示例设置通过。这里只展示固定样片，实际生成请核对所选模型与开关。</p>
            ) : null}
          </div>
        </div>
      )}
    </>
  );
}
