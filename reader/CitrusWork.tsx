import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  Download,
  Eye,
  FileArchive,
  Film,
  LockKeyhole,
  LockOpen,
  Undo2,
} from 'lucide-react';
import {
  brief,
  citrusEditor,
  citrusReceipt,
  differences,
  draft,
  dusk,
  fields,
  inks,
  labels,
  limits,
  pictures,
  safeDesign,
  sameDesign,
  type Copy,
  type Design,
  type Panel,
} from './citrus-model';
import { compose, copyForEditor, packCitrus, proofSheet } from './citrus-press';
import { asTemplate, applyTemplate, keep, restore, type Shelf } from './citrus-shelf';
import { saveFile } from './depth-render';

type WorkProps = {
  shelf: Shelf;
  set: (v: Shelf) => void;
  stage: number;
  move: (i: number) => void;
  film: () => void;
  saved: boolean;
};
type Result = { doc: Design; blob: Blob; src: string };
function usePoster(doc: Design) {
  const [result, show] = useState<Result>();
  const [error, warn] = useState(false);
  const [n, retry] = useState(0);
  useEffect(() => {
    let active = true;
    warn(false);
    const timer = setTimeout(() => {
      compose(doc)
        .then((blob) => {
          if (active) show({ doc, blob, src: URL.createObjectURL(blob) });
        })
        .catch(() => {
          if (active) warn(true);
        });
    }, 90);
    return () => {
      clearTimeout(timer);
      active = false;
    };
  }, [doc, n]);
  useEffect(
    () => () => {
      if (result) URL.revokeObjectURL(result.src);
    },
    [result],
  );
  return { result, error, retry: () => retry(n + 1), ready: !error && result?.doc === doc };
}
const description = (v: Design) =>
  [
    v.stock === 'light' ? '浅底' : '水影',
    inks[v.panel][0] + (v.right ? '右栏' : '左栏'),
    v.size + ' 号',
  ].join(' · ');
function receipt() {
  try {
    const r = JSON.parse(localStorage.getItem(citrusReceipt) || 'null');
    if (Array.isArray(r) && r.length === 3 && r.every((v) => typeof v === 'boolean')) return r as boolean[];
  } catch {}
}
function Field({ name, doc, change }: { name: Copy; doc: Design; change: (d: Partial<Design>) => void }) {
  const [raw, set] = useState<string>();
  const limit = limits[name];
  const locked = name === 'amount' && doc.locked;
  return (
    <label className="ct-input">
      <span>
        {labels[name]}
        <small>{name === 'hero' ? '每行两个字' : locked ? '已锁定' : limit + ' 字以内'}</small>
      </span>
      <input
        aria-label={labels[name]}
        value={raw ?? doc[name]}
        disabled={locked}
        maxLength={limit * 2}
        onChange={(e) => {
          const s = e.target.value;
          set(s);
          change({ [name]: s });
        }}
        onBlur={() => set(undefined)}
      />
      {raw !== undefined && Array.from(raw).length > limit && <small>预览与导出只保留前 {limit} 字。</small>}
    </label>
  );
}
function Correction({ doc, change }: { doc: Design; change: (v: Partial<Design>) => void }) {
  const missing = differences(doc);
  const blocked = missing.includes('amount') && doc.locked;
  return (
    <div className="ct-note ct-grid" role="status">
      <strong>{missing.length ? '请复核 ' + missing.length + ' 处文案' : '四处文案与课堂清单一致'}</strong>
      {fields.map((k) => (
        <div className="ct-target" key={k}>
          <span>
            {missing.includes(k) ? '○' : '✓'} {brief[k]}
          </span>
          {missing.includes(k) && (
            <button
              className="ct-quiet"
              disabled={k === 'amount' && doc.locked}
              onClick={() => change({ [k]: brief[k] })}
            >
              校正{labels[k]}
            </button>
          )}
        </div>
      ))}
      <small>
        {blocked
          ? '要校正落款，先点解锁。'
          : '只核对文字。课堂品牌与文案是教学示例，实际容量、浓度和香调请以客户核准的信息为准。'}
      </small>
    </div>
  );
}
export function CitrusWork({ shelf, set, stage, move, film, saved }: WorkProps) {
  const proof = useRef<HTMLDivElement>(null);
  const reveal = () => {
    requestAnimationFrame(() => {
      const panel = proof.current;
      if (panel && panel.getBoundingClientRect().top < 60) panel.scrollIntoView({ block: 'start' });
    });
  };
  const [view, preview] = useState<Design>();
  const [note, notify] = useState('');
  const [crop, small] = useState(false);
  const [problem, warn] = useState('');
  const [busy, lock] = useState('');
  const pending = useRef(0);
  const [progress, read] = useState(receipt);
  const design = shelf.current;
  const active = view ?? design;
  const archive = stage === 2,
    deliver = stage === 4;
  const { result, ready, error, retry } = usePoster(active);
  const invalid = fields.some((k) => !design[k]);
  const disabled = !ready || invalid || !!busy;
  useEffect(() => {
    const load = () => read(receipt());
    window.addEventListener('storage', load);
    window.addEventListener('pageshow', load);
    return () => {
      window.removeEventListener('storage', load);
      window.removeEventListener('pageshow', load);
    };
  }, []);
  useEffect(() => {
    pending.current++;
    warn('');
    lock('');
    return () => {
      pending.current++;
    };
  }, [active]);
  function change(patch: Partial<Design>) {
    preview(undefined);
    set({ ...shelf, current: safeDesign({ ...design, ...patch }) });
    notify('');
  }
  function switchTo(next: Design, msg: string) {
    set(restore(shelf, next));
    preview(undefined);
    notify(msg);
  }
  function copy() {
    try {
      copyForEditor(design);
      location.assign(citrusEditor);
    } catch {
      warn('本机存储不可用。请先下载当前稿，再打开编辑器。');
    }
  }
  function capture() {
    set({ ...shelf, versions: keep(shelf.versions, design) });
    notify('已留版。相同稿件合并显示，最近六版保留在本标签页。');
  }
  async function download(kind: 'png' | 'psd' | 'zip' | 'txt') {
    if (disabled || !result || view) return;
    const id = ++pending.current;
    lock(kind);
    warn('');
    try {
      const data =
        kind === 'png'
          ? result.blob
          : kind === 'psd'
            ? await compose(design, true)
            : kind === 'zip'
              ? await packCitrus(design, result.blob)
              : new Blob([proofSheet(design)], { type: 'text/plain;charset=utf-8' });
      if (id === pending.current)
        saveFile(
          data,
          (kind === 'txt' ? '香水校对单' : kind === 'zip' ? '香水排版画布' : '晨光柑橘') + '.' + kind,
        );
    } catch {
      if (id === pending.current) warn('导出未完成，请检查底图和预览后重试。');
    } finally {
      if (id === pending.current) lock('');
    }
  }
  const setStock = (stock: 'water' | 'light') => {
    if (!shelf.template) return;
    set(applyTemplate(shelf, stock));
    reveal();
    preview(undefined);
    notify('模板的四处文字和版式已带入。检查侧栏是否贴近瓶身。');
  };
  const lockButton = (
    <button className="ct-btn" onClick={() => change({ locked: !design.locked })}>
      {design.locked ? (
        <>
          <LockOpen size={14} />
          解锁落款
        </>
      ) : (
        <>
          <LockKeyhole size={14} />
          锁定落款
        </>
      )}
    </button>
  );
  const editControls = (
    <div className="ct-grid ct-tools">
      <div className="ct-line" role="group" aria-label="文字位置">
        {['左栏', '右栏'].map((label, i) => (
          <button
            className="ct-btn"
            key={label}
            aria-pressed={design.right === !!i}
            onClick={() => change({ right: !!i })}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="ct-line" role="group" aria-label="侧栏配色">
        {(Object.keys(inks) as Panel[]).map((k) => (
          <button
            className="ct-btn"
            key={k}
            aria-pressed={design.panel === k}
            onClick={() => change({ panel: k })}
          >
            <i style={{ background: inks[k][1] }} />
            {inks[k][0]}
          </button>
        ))}
      </div>
      <label className="ct-size">
        标题字号
        <input
          type="range"
          aria-label="标题字号"
          min="84"
          max="144"
          value={design.size}
          onChange={(e) => change({ size: e.target.valueAsNumber })}
        />
        <output>{design.size}</output>
      </label>
      {fields.map((name) => (
        <Field key={name} {...{ name, doc: design, change }} />
      ))}
      <div className="ct-line">
        {lockButton}
        <button className="ct-btn" disabled={invalid} onClick={capture}>
          保留一版
        </button>
      </div>
    </div>
  );
  const status = note && (
    <div role="status" className="ct-note">
      {note}
    </div>
  );
  return (
    <div className="ct-grid">
      <div className="ct-line ct-sides">
        <strong>
          {archive ? '套用版式，回看旧稿' : deliver ? '交稿前的最后一遍' : '先保留瓶盖，再排字'}
        </strong>
        <button className="ct-btn" onClick={film}>
          <Film size={15} />
          看白底实录
        </button>
      </div>
      {deliver && progress && (
        <div className="ct-note ct-grid ct-receipt">
          <strong>本机图片编辑器 · {progress.filter(Boolean).length} / 3</strong>
          <div className="ct-line">
            {['改标题', '改落款', '锁落款'].map((x, i) => (
              <span key={x}>
                {progress[i] ? '✓ ' : '○ '}
                {x}
              </span>
            ))}
          </div>
          <small>上面是编辑器里的任务进度。下方是课堂版本。编辑器副本需要回到编辑器下载。</small>
          <a href={citrusEditor}>
            继续编辑器中的改稿 <ArrowUpRight size={14} />
          </a>
        </div>
      )}
      <div className="ct-bench">
        <div ref={proof} className="ct-grid ct-display">
          <div aria-busy={!ready && !error} className={'ct-proof' + (crop ? ' ct-mini' : '')}>
            <img
              alt={(view ? '预览旧稿' : '课堂排版稿') + ' · ' + description(active)}
              src={result?.src || pictures.paper}
              width="1280"
              height="960"
            />
            {!ready && <span role="status">{error ? '预览不可用' : '合成中…'}</span>}
          </div>
          {error && (
            <button className="ct-btn" onClick={retry}>
              重新合成
            </button>
          )}
          <div className="ct-line ct-sides">
            <small>
              {view ? '旧稿预览' : '课堂稿'} · {description(active)}
            </small>
            <button className="ct-quiet" onClick={() => small(!crop)}>
              <Eye size={14} />
              {crop ? '还原尺寸' : '缩成列表小图'}
            </button>
          </div>
          {view ? (
            <div className="ct-note ct-grid">
              <small>现在只是在预览。恢复会把当前稿也留在最近六版里。</small>
              <div className="ct-line">
                <button
                  className="ct-btn ct-main"
                  disabled={!ready}
                  onClick={() => switchTo(view, '已恢复选中稿。当前版和上一版都可以继续查看。')}
                >
                  恢复这一版
                </button>
                <button className="ct-quiet" onClick={() => preview(undefined)}>
                  退出预览
                </button>
              </div>
            </div>
          ) : !archive && !deliver ? (
            <div className="ct-line">
              <button
                className="ct-btn"
                onClick={() =>
                  switchTo(draft(false), '这是单独准备的校对题，故意改错了标题和容量。试着逐项改回来。')
                }
              >
                试改错稿
              </button>
              <button
                className="ct-quiet"
                onClick={() => switchTo(draft(), '已恢复暖纸版。可在「复用」里找回上一版。')}
              >
                <Undo2 size={14} />
                还原示例
              </button>
            </div>
          ) : null}
          {status}
          {!archive && !deliver && <Correction doc={design} change={change} />}
        </div>
        {archive ? (
          <div className="ct-grid ct-tools">
            <strong>课堂模板</strong>
            <p>先在「排字」试好一版。这里把四组文字、位置、配色和字号存下来，不带底图。</p>
            <button
              className="ct-btn"
              disabled={invalid || !!view}
              onClick={() => {
                set({ ...shelf, template: asTemplate(design), versions: keep(shelf.versions, design) });
                notify('已保存课堂模板。选一张底图试试。');
              }}
            >
              {shelf.template ? '用当前稿更新模板' : '存为课堂模板'}
            </button>
            {shelf.template && (
              <small>
                {shelf.template.hero} · {inks[shelf.template.panel][0]}
                {shelf.template.right ? '右栏' : '左栏'} · {shelf.template.size} 号
              </small>
            )}
            {(['water', 'light'] as const).map((key) => (
              <button
                key={key}
                className="ct-source ct-stack"
                disabled={!shelf.template || !!view}
                onClick={() => setStock(key)}
              >
                <img alt="" src={pictures[key]} />
                <span>{key === 'water' ? '套到水影底图' : '套到浅色底图'}</span>
              </button>
            ))}
            <button className="ct-btn" disabled={!!view} onClick={() => move(12)}>
              试排这一版
              <ArrowRight size={15} />
            </button>
          </div>
        ) : deliver ? (
          <div className="ct-grid ct-tools">
            <Correction doc={design} change={change} />
            <div className="ct-line">
              {lockButton}
              <button className="ct-btn" onClick={() => move(12)}>
                回到排字
              </button>
            </div>
            <small>
              {design.locked ? '落款已锁定。' : '落款未锁定。'}
              {invalid
                ? '有文字留空，请补齐再下载。'
                : 'PSD 里请复查字距、换行和图层锁。锁定状态可能需要重新设置。'}
            </small>
          </div>
        ) : (
          editControls
        )}
      </div>
      {archive ? (
        <div className="ct-grid ct-history">
          <div className="ct-line ct-sides">
            <strong>最近版本</strong>
            <button className="ct-btn" disabled={!!view || invalid} onClick={capture}>
              保留一版
            </button>
          </div>
          <small>已放入两份课堂方案。相同稿件只留一份，最多保留六版。先选中预览，再决定是否恢复。</small>
          <div className="ct-list">
            {shelf.versions.map((v, i) => (
              <button
                type="button"
                className="ct-saved"
                key={i}
                aria-pressed={view === v}
                aria-label={'预览第 ' + (i + 1) + ' 份稿'}
                onClick={() => {
                  preview(v);
                  reveal();
                  notify('');
                }}
              >
                <i style={{ background: inks[v.panel][1], color: inks[v.panel][2] }}>Aa</i>
                <span>
                  {v.hero || '未填标题'}
                  {sameDesign(v, design) && ' · 当前'}
                  <small>{description(v)}</small>
                </span>
              </button>
            ))}
          </div>
          <div className="ct-note">
            主站「我的模板」会在现有画面上添加元素。课堂练习用同尺寸的两张干净底图切换。主站回到旧稿，要在编辑稿右上角的张数入口打开「节点历史」，选中旧版后点「设为主图」。
          </div>
        </div>
      ) : deliver ? (
        <div className="ct-grid">
          <div className="ct-line">
            {(['png', 'psd', 'zip', 'txt'] as const).map((format, i) => (
              <button
                className={'ct-btn' + (i === 0 ? ' ct-main' : '')}
                disabled={disabled}
                key={format}
                onClick={() => download(format)}
              >
                {i === 2 ? <FileArchive size={15} /> : <Download size={15} />}
                {busy === format ? '导出中…' : ['预览 PNG', '分层 PSD', '画布 ZIP', '校对单 TXT'][i]}
              </button>
            ))}
          </div>
          <small>
            画布包内有当前底图、合成图、六层编辑稿与校对单。管理员可导入原包。要从最初的产品图练起，请用页面下方的课程练习包。
          </small>
        </div>
      ) : (
        <>
          <div className="ct-line">
            <button className="ct-btn ct-main" disabled={invalid} onClick={() => move(13)}>
              检查交付
              <ArrowRight size={14} />
            </button>
            <button className="ct-btn" onClick={() => move(10)}>
              套版与历史
            </button>
          </div>
          <small>
            侧栏是手工制作的课堂方案。可试着改四处文字，或载入另备的错稿，练习找出两处错误。正片里的样片没有这两处错字。
          </small>
        </>
      )}
      {!view && (
        <div className="ct-grid ct-continue">
          <strong>想精调字距和位置？</strong>
          <div className="ct-line">
            <button className="ct-btn" disabled={disabled} onClick={copy}>
              带这版去编辑 <ArrowRight size={15} />
            </button>
            <a href={citrusEditor}>
              直接打开香水编辑器 <ArrowUpRight size={14} />
            </a>
          </div>
          <small>
            课堂试排、模板和版本{saved ? '仅保留在本标签页' : '暂时无法保存，刷新前请下载'}
            。带去编辑会在浏览器里另存副本，修改不会同步回来。首次直接进入编辑器会打开校对题。
          </small>
        </div>
      )}
      {problem && (
        <div className="ct-note" role="alert">
          {problem}
        </div>
      )}
    </div>
  );
}
