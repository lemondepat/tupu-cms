import { useEffect, useState, useRef } from 'react';
import {
  Check,
  ArrowRight,
  ArrowDown,
  ArrowUp,
  ArrowUpRight,
  Download,
  Eye,
  EyeOff,
  FileArchive,
  Film,
  LockKeyhole,
  LockOpen,
  Undo2,
} from 'lucide-react';
import {
  assets,
  hero,
  depthChecks,
  depthEditor,
  depthReceipt,
  colors,
  compactTitle,
  project,
  standard,
  type Plan,
} from './depth-model';
import { drawPoster, makeCopy, packPoster, saveFile } from './depth-render';

type Props = {
  plan: Plan;
  update: (p: Plan) => void;
  delivery: boolean;
  sample: boolean;
  film: () => void;
  move: (i: number) => void;
};

function useProof(plan: Plan) {
  const [frame, show] = useState<{ file: Blob; url: string; spec: Plan }>();
  const [error, report] = useState(false);
  const [turn, retry] = useState(0);
  useEffect(() => {
    let active = true;
    report(false);
    const t = setTimeout(() => {
      drawPoster(plan)
        .then((file) => {
          if (active) show({ file, url: URL.createObjectURL(file), spec: plan });
        })
        .catch(() => {
          if (active) report(true);
        });
    }, 90);
    return () => {
      active = false;
      clearTimeout(t);
    };
  }, [plan, turn]);
  useEffect(
    () => () => {
      if (frame) URL.revokeObjectURL(frame.url);
    },
    [frame],
  );
  return { frame, error, retry: () => retry(turn + 1), ready: !error && frame?.spec === plan };
}
function EdgeCheck() {
  const [back, select] = useState(0);
  const [portion, pick] = useState(0);
  const [shade, shadow] = useState(false);
  const fields = [
    ['浅色', '#f1f1e6'],
    ['深色', '#121619'],
    ['对比色', '#deaad2'],
  ];
  const details = [
    ['整体', '看左侧轮廓和底座，确认没有把原来的深灰展台一起带走。'],
    ['银顶', '检查金属外圈和高光有没有缺口。原图上的暗边应与浅色背景自然过渡。'],
    ['底座', '先只看主体，再把接触投影叠上来。脚下最深，向右逐渐变淡。更换光源时记得重新处理投影。'],
  ];
  return (
    <details className="dp-edges">
      <summary>换底色检查透明边缘</summary>
      <div className="dp-grid">
        <div className="dp-line" role="group" aria-label="查看音箱局部">
          {details.map(([name], i) => (
            <button className="dp-btn" key={name} aria-pressed={portion === i} onClick={() => pick(i)}>
              {name}
            </button>
          ))}
        </div>
        <div className={'dp-cutout dp-view-' + portion} style={{ background: fields[back][1] }}>
          {shade && <img alt="" src={assets.shadow} />}
          <img alt={'透明音箱 · ' + details[portion][0]} src={assets.speaker} />
        </div>
        <div className="dp-line" role="group" aria-label="检查底色">
          {fields.map(([name, color], i) => (
            <button className="dp-btn" key={name} aria-pressed={back === i} onClick={() => select(i)}>
              <i style={{ background: color }} />
              {name}
            </button>
          ))}
          <button className="dp-btn" aria-pressed={shade} onClick={() => shadow(!shade)}>
            叠加接触投影
          </button>
        </div>
        <p role="status">{details[portion][1]}</p>
        <small>检查底色和投影开关只影响此处预览。下载的透明主体不含投影。</small>
      </div>
    </details>
  );
}
function receipt() {
  try {
    const a = JSON.parse(localStorage.getItem(depthReceipt) || 'null');
    return Array.isArray(a) && a.length === 3 && a.every((x) => typeof x === 'boolean')
      ? (a as boolean[])
      : null;
  } catch {
    return null;
  }
}
export function DepthPoster({ plan, update, delivery, sample, film, move }: Props) {
  const { frame, error, retry, ready } = useProof(plan);
  const [problem, warn] = useState('');
  const [working, busy] = useState('');
  const pending = useRef(0);
  const [status, reload] = useState(receipt);
  useEffect(() => {
    const refresh = () => reload(receipt());
    window.addEventListener('storage', refresh);
    window.addEventListener('pageshow', refresh);
    return () => {
      window.removeEventListener('storage', refresh);
      window.removeEventListener('pageshow', refresh);
      pending.current++;
    };
  }, []);
  useEffect(() => {
    pending.current++;
    busy('');
    warn('');
  }, [plan]);
  const checks = depthChecks(project(plan));
  const patch = (changes: Partial<Plan>) => update({ ...plan, ...changes });
  const empty = !compactTitle(plan.title);
  const locked = plan.locked;
  const cannot = !ready || empty || !!working;
  const [refreshKey, freshen] = useState(0);
  const [draft, write] = useState(plan.title);
  async function download(ext: 'png' | 'psd' | 'zip') {
    if (!frame || cannot) return;
    const id = ++pending.current;
    busy(ext);
    warn('');
    try {
      const file =
        ext === 'png'
          ? frame.file
          : ext === 'zip'
            ? await packPoster(plan, frame.file)
            : await drawPoster(plan, true);
      if (id === pending.current) saveFile(file, ext === 'zip' ? '音箱排版画布.zip' : '影棚音箱.' + ext);
    } catch {
      if (id === pending.current) warn('没有导出成功。请重试，或进入本机编辑器下载。');
    } finally {
      if (id === pending.current) busy('');
    }
  }
  function advance() {
    try {
      makeCopy(plan);
      window.location.assign(depthEditor);
    } catch {
      warn('这台设备没能保存新副本。可以先下载本页作品，再打开编辑器。');
    }
  }
  function reset() {
    write(standard().title);
    update(standard());
    freshen(refreshKey + 1);
  }
  return (
    <div className="dp-grid">
      <div className="dp-line dp-spread">
        <strong>{delivery ? '交给后期' : '让大字给银顶让位'}</strong>
        <button className="dp-btn" onClick={film}>
          <Film size={15} />
          看编辑实录
        </button>
      </div>
      {delivery && status && (
        <div className="dp-receipt">
          <strong>本机编辑器 · {status.filter(Boolean).length} / 3</strong>
          <div className="dp-line">
            {['图层顺序', '指定标题', '主体锁定'].map((x, i) => (
              <span key={x}>
                {status[i] ? '✓ ' : '○ '}
                {x}
              </span>
            ))}
          </div>
          <p>这是编辑器里上次保存的进度。下方展示学院试排，下载编辑器里的作品请点「继续编辑器中的稿件」。</p>
          <a href={depthEditor}>
            继续编辑器中的稿件 <ArrowUpRight size={14} />
          </a>
        </div>
      )}
      <div className={delivery ? 'dp-grid' : 'dp-grid dp-bench'}>
        <div className="dp-grid dp-art">
          <div className="dp-proof" aria-busy={!ready && !error}>
            <img
              src={frame?.url || '/learn/kits/studio-start.png'}
              alt="影棚音箱试排预览"
              width="1280"
              height="960"
            />
            {(!ready || error) && <span role="status">{error ? '试排预览不可用' : '正在合成…'}</span>}
          </div>
          {error && (
            <button className="dp-btn" onClick={retry}>
              重新加载试排
            </button>
          )}
          <div className="dp-line dp-spread">
            <small>{delivery && sample ? '课堂成稿示例' : '本页试排'} · 1280 × 960</small>
            {!delivery && (
              <button className="dp-quiet" onClick={reset}>
                <Undo2 size={14} />
                还原初稿
              </button>
            )}
          </div>
          {!delivery && (
            <div className="dp-note" role="status">
              {!plan.behind
                ? 'ECHO 挡住了顶盖。把「背景大字」下移一层。'
                : !plan.shadow
                  ? '底座和展台之间缺少接触影，恢复投影再看。'
                  : plan.offset > 95
                    ? '大字压得偏低，试试上移，给小标题让出空间。'
                    : !checks[1]
                      ? '顶盖在字母前面，投影留在展台上。左边可以换一句短标题。'
                      : !locked
                        ? '标题和层序就位。锁定音箱主体，避免移动产品。'
                        : '银顶完整、投影贴地，音箱已锁定。可以检查交付了。'}
            </div>
          )}
        </div>
        {!delivery ? (
          <div className="dp-grid dp-controls">
            <div className="dp-stack" role="group" aria-label="图层列表，从上到下">
              {[...(plan.behind ? ['subject', 'echo'] : ['echo', 'subject']), 'shadow'].map((id) => {
                const subject = id === 'subject',
                  echo = id === 'echo';
                const Icon = subject
                  ? locked
                    ? LockKeyhole
                    : LockOpen
                  : echo
                    ? plan.behind
                      ? ArrowUp
                      : ArrowDown
                    : plan.shadow
                      ? Eye
                      : EyeOff;
                const action = subject
                  ? locked
                    ? '解锁音箱主体'
                    : '锁定音箱主体'
                  : echo
                    ? plan.behind
                      ? '上移一层'
                      : '下移一层'
                    : plan.shadow
                      ? '隐藏投影'
                      : '显示投影';
                return (
                  <div key={id} className="dp-layer">
                    {echo ? (
                      <span className="dp-aa" style={{ color: plan.color }}>
                        Aa
                      </span>
                    ) : (
                      <img alt="" src={subject ? assets.speaker : assets.shadow} />
                    )}
                    <span>{subject ? '音箱主体' : echo ? '背景大字' : '接触投影'}</span>
                    <button
                      className="dp-btn"
                      aria-label={action}
                      onClick={() =>
                        patch(
                          subject
                            ? { locked: !locked }
                            : echo
                              ? { behind: !plan.behind }
                              : { shadow: !plan.shadow },
                        )
                      }
                    >
                      <Icon size={15} />
                      {subject ? (locked ? '解锁' : '锁定') : action}
                    </button>
                  </div>
                );
              })}
            </div>
            <div className="dp-line dp-field">
              <label>
                主标题
                <input
                  key={refreshKey}
                  type="text"
                  value={draft}
                  maxLength={10}
                  onChange={(e) => {
                    write(e.target.value);
                    patch({ title: compactTitle(e.target.value) });
                  }}
                  onBlur={() => write(compactTitle(draft))}
                />
              </label>
              <button
                className="dp-btn"
                onClick={() => {
                  write(hero);
                  patch({ title: hero });
                }}
              >
                填入「听见层次」
              </button>
            </div>
            <small>{empty ? '请补上标题。' : '最多显示 5 个字。用不同标题也可以下载。'}</small>
            <div className="dp-line dp-colors" role="group" aria-label="大字与编号颜色">
              {colors.map(([name, color]) => (
                <button
                  key={name}
                  className="dp-btn"
                  aria-pressed={plan.color === color}
                  onClick={() => patch({ color })}
                >
                  <i style={{ background: color }} />
                  {name}
                </button>
              ))}
            </div>
            <label className="dp-adjust">
              大字位置
              <input
                type="range"
                min="-24"
                max="156"
                value={plan.offset}
                onChange={(e) => patch({ offset: e.target.valueAsNumber })}
              />
              <span>
                {plan.offset > 0 ? '+' : ''}
                {plan.offset} px
              </span>
            </label>
          </div>
        ) : (
          <>
            <div className="dp-checks">
              {['大字退到主体后，投影可见', '主标题为「听见层次」', '已锁定音箱主体'].map((x, i) => (
                <div key={x}>
                  {checks[i] ? <Check size={16} /> : <span>○</span>}
                  {x}
                </div>
              ))}
            </div>
            <p>
              以上是练习目标。可以带着自己的标题交付，交稿前放大核对字距和边缘。打开分层稿，确认标题下方标注「文字」。如果是「图片」，请新建文字层再改字。
            </p>
            <div className="dp-line">
              {(['png', 'psd', 'zip'] as const).map((ext, i) => (
                <button
                  key={ext}
                  disabled={cannot}
                  className={'dp-btn ' + (i === 0 ? 'dp-main' : '')}
                  onClick={() => download(ext)}
                >
                  {i === 2 ? <FileArchive size={15} /> : <Download size={15} />}
                  {working === ext ? '正在导出…' : ['整张 PNG', '分层 PSD', '排版画布 ZIP'][i]}
                </button>
              ))}
            </div>
            <small>
              PSD 和画布包含隐藏图层。分享前请检查原件。画布 ZIP
              可供管理员导入，解压后也能单独取图片。使用本机字体，换设备请检查换行。
            </small>
            <div className="dp-line">
              <button className="dp-btn" onClick={() => move(8)}>
                回到试排
              </button>
              <a href={assets.speaker} download="影棚音箱主体.png">
                下载透明主体
              </a>
              <a href={assets.shadow} download="影棚音箱投影.png">
                下载透明投影
              </a>
            </div>
          </>
        )}
      </div>
      {!delivery && (
        <>
          <EdgeCheck />
          <small>
            课堂使用人工描边的主体和估算的投影，遮挡处补出展台。图片、文字和位置由本机图片编辑器合成。
          </small>
          <div className="dp-line">
            <button className="dp-btn dp-main" onClick={() => move(12)}>
              检查交付
              <ArrowRight size={14} />
            </button>
            <button className="dp-btn" onClick={() => move(10)}>
              试试框选音箱
            </button>
          </div>
        </>
      )}
      <div className="dp-editor">
        <strong>进入本机图片编辑器</strong>
        <p>
          把这版另存一份继续改。可以调字距、改位置、换字体，再从编辑器下载或保存。副本只在这个浏览器里。本页试排仅保留到关闭标签页。
        </p>
        <div className="dp-line">
          <button onClick={advance} disabled={cannot} className="dp-btn">
            带这版去编辑 <ArrowRight size={15} />
          </button>
          <a href={depthEditor}>
            打开本机编辑器
            <ArrowUpRight size={14} />
          </a>
        </div>
      </div>
      {problem && (
        <div role="alert" className="dp-note">
          {problem}
        </div>
      )}
    </div>
  );
}
