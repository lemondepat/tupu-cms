import { useState } from 'react';
import { ArrowRight, Check, CircleAlert, CircleCheck, Eye, EyeOff, ImagePlus, RotateCcw } from 'lucide-react';
import './market-try.css';

const photo = (file: string) => '/learn/media/' + file;
type Result = { ok: boolean; message: string };
function Checkpoint({ action, hint, result, run }: {
  action: string; hint: string; result: Result | null; run: () => void;
}) {
  return <div className="mt-end">
    <div role="status" className={result ? result.ok ? 'mt-ok' : 'mt-retry' : ''}>
      {result && (result.ok ? <CircleCheck size={19} /> : <CircleAlert size={19} />)}
      <span>{result?.message || hint}</span>
    </div>
    <button type="button" className="mt-action" disabled={result?.ok} onClick={run}>
      {result?.ok ? <>已完成 <Check size={16}/></> : <>{action} <ArrowRight size={16}/></>}
    </button>
  </div>;
}

function Can({ black }: { black: boolean }) {
  return <span className={'mt-can' + (black ? ' mt-black' : '')} aria-hidden="true">MORN</span>;
}

function Rerun() {
  const [newSource, replace] = useState(false);
  const [selected, setSelected] = useState([true, true, true]);
  const [result, setResult] = useState<Result | null>(null);
  const [last, setLast] = useState([false, false, false]);
  function run() {
    // Unselected nodes keep their previous result. The poster consumes its direct parent.
    const scene = selected[0] ? newSource : last[0];
    const poster = selected[1] ? scene : last[1];
    const clip = selected[2] ? newSource : last[2];
    setLast([scene, poster, clip]);
    const message = !newSource ? '当前输入仍是银盖。先替换原图，再更新下游。'
      : clip ? '短片也换成了黑盖。点「重做」恢复原稿，下一次取消勾选短片。'
      : !scene ? '场景图仍是银盖，海报也只能拿到旧图。请勾选场景图。'
      : !poster ? '场景图已换新，海报还停在上一版。勾选海报继续。'
      : '';
    setResult({ ok: !message, message: message || '场景图和海报都是黑盖，已交付的短片仍是银盖。' });
  }
  return <>
    <p>把银盖咖啡换成黑盖，更新场景图和海报，保留已交付的银盖短片。点击卡片可调整勾选。</p>
    <div className="mt-grid mt-flow">
      <button type="button" className="mt-card" onClick={() => {replace(!newSource); setResult(null);}}>
        <span className="mt-art"><Can black={newSource}/></span>
        <strong>商品原图 · {newSource ? '黑盖' : '银盖'}</strong>
        <small><ImagePlus size={15}/>{newSource ? '换回银盖' : '替换为黑盖'}</small>
      </button>
      {['场景图', '海报', '短片'].map((name, i) =>
        <button type="button" key={name} className="mt-card" aria-pressed={selected[i]}
          onClick={() => {setSelected(selected.map((v, j) => j === i ? !v : v)); setResult(null);}}>
          <span className={'mt-art mt-can-scene mt-scene-' + i}>
            <Can black={last[i]}/><span className="mt-check">{selected[i] && <Check size={15}/>}</span>
          </span>
          <strong>{name} · {last[i] ? '黑盖' : '银盖'}</strong>
          <small>{i === 1 ? '取自场景图' : '取自商品原图'}</small>
        </button>)}
    </div>
    <Checkpoint result={result} run={run} action="模拟重跑" hint={'已选 ' + selected.filter(Boolean).length + ' 项。卡片展示上次结果，重跑后再看罐盖。'}/>
  </>;
}

function Buyer() {
  const [picked, pick] = useState<number>();
  const [business, change] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  function run() {
    const message = picked == null ? '先点一张素材放入上传区。'
      : picked !== 1 ? '罐盖和底部都要入画。换一张正面完整的图。'
      : !business ? '这是未托管的个人账号。请选晨间咖啡的托管账号。切换画布工作区不会改变付款方。'
      : '';
    setResult({ ok: !message, message: message || '已加入模拟生成历史。练习余额还剩 64 金币，上传区已清空，无需重复提交。' });
  }
  return <>
    <p>用晨间咖啡的模拟预算做一张方形主图。模板要求一张完整正面照，练习价每次 16 金币。</p>
    <div className="mt-order">
      <div>
        <strong>选择一张素材</strong>
        <div className="mt-grid mt-three">{['罐盖特写', '正面全貌', '标签细节'].map((label, i) =>
          <button type="button" key={label} className="mt-card" aria-pressed={!result?.ok && picked === i} disabled={result?.ok}
            onClick={() => {pick(i); setResult(null);}}>
            <span className={'mt-art mt-source-' + i}><Can black/></span>
            <small>{label}</small>
          </button>)}</div>
        <div className="mt-segments" role="group" aria-label="模拟购买账号">
          {['个人账号', '晨间咖啡托管账号'].map((label, i) =>
            <button key={label} type="button" aria-pressed={business === !!i} disabled={result?.ok}
              onClick={() => {change(!!i); setResult(null);}}>{label}</button>)}
        </div>
      </div>
      <div className="mt-order-preview">
        {result?.ok ? <span className="mt-art mt-can-scene mt-scene-1"><Can black/></span>
          : <span className={'mt-art mt-source-' + picked}>{picked != null ? <Can black/> : <ImagePlus size={28}/>}</span>}
        <div><strong>{result?.ok ? '生成历史 · 已完成' : '上传区 · ' + (picked != null ? '1' : '0') + ' / 1'}</strong>
          <small>{business ? '晨间咖啡' : '个人账号'} · {business ? result?.ok ? 64 : 80 : 50} 金币</small>
          <small>{result?.ok ? '方形主图 · 练习样片' : '按次计费 · 16 金币'}</small>
        </div>
      </div>
    </div>
    <Checkpoint result={result} run={run} action="模拟提交" hint="先检查上传预览，再选出由公司付费的示例账号。"/>
  </>;
}

const prints = [
  ['晨光餐桌','lesson08-after.jpg'], ['今日拿铁','latte-before.jpg'], ['窗边早餐','lesson08-before.jpg'],
  ['午后限定','lesson02-frame-start.jpg'], ['未授权试稿','latte-after.jpg'],
];

function Gallery() {
  const [picked, pick] = useState<number[]>([]);
  const [manual, override] = useState<Record<number, boolean>>({});
  const [result, setResult] = useState<Result | null>(null);
  const visible = (i: number) => manual[i] ?? (picked.indexOf(i) < Math.ceil(picked.length * 0.3));
  const open = picked.filter(visible);
  function toggle(i: number) {
    setResult(null);
    if (picked.includes(i)) {
      const next = { ...manual };
      delete next[i];
      override(next);
      pick(picked.filter(j => j !== i));
    } else pick([...picked, i].sort((a, b) => a - b));
  }
  function run() {
    const message = picked.includes(4) ? '试稿没有授权，隐藏后买家仍能解锁。请取消选中。'
      : picked.length !== 4 ? '请把四份定稿都放进作品集。'
      : open.length === 0 ? '缺少公开封面。点「晨光餐桌」下方的眼睛。'
      : open.length !== 1 || open[0] !== 0 ? '只公开「晨光餐桌」。点每张图下方的眼睛切换公开与隐藏，不必取消选图。'
      : '';
    setResult({ ok: !message, message: message || '买家可预览「晨光餐桌」，另外三张定稿购买后解锁。试稿已排除。' });
  }
  return <>
    <p>为面包店挑出四张定稿，只把「晨光餐桌」设为公开样例。点图选材，再点眼睛调整买家能看到什么。</p>
    <div className="mt-grid mt-five">
      {prints.map(([name, src], i) => {
        const on = picked.includes(i);
        return <div key={name}>
          <button type="button" aria-pressed={on} className="mt-card" onClick={() => toggle(i)}>
            <span className="mt-art"><img src={photo(src)} alt=""/><span className="mt-check">{on && <Check size={15}/>}</span></span>
            <strong>{name}</strong>
          </button>
          <button type="button" className="mt-visible" disabled={!on} aria-label={name + '公开样例'}
            aria-pressed={on && visible(i)} onClick={() => {override({...manual, [i]:!visible(i)}); setResult(null);}}>
            {on && visible(i) ? <Eye size={15}/> : <EyeOff size={15}/>}{on ? visible(i) ? '公开' : '隐藏' : '未选'}
          </button>
        </div>;
      })}
    </div>
    <Checkpoint result={result} run={run} action="检查作品集" hint={'已选 ' + picked.length + ' 项 · 公开 ' + open.length + ' 项 · 隐藏 ' + (picked.length - open.length) + ' 项'}/>
  </>;
}

function Template() {
  const [roles, set] = useState([0, 0, 0, 0]);
  const [result, setResult] = useState<Result | null>(null);
  const names = ['香水原图','试光稿','方形海报','竖版海报'];
  const counts = (n: number) => roles.filter(x => x === n).length;
  function run() {
    const message = roles[0] !== 1 ? '商家需要提交商品原图，把「香水原图」标为输入。'
      : roles[1] !== 0 ? '试光稿是中间步骤，请清除它的标记。'
      : roles[2] !== 2 || roles[3] !== 2 ? '买家需要两张成品，请把两张海报都标为输出。'
      : '';
    setResult({ ok: !message, message: message || '商家上传一张香水原图，交付清单只有方形和竖版两张海报。' });
  }
  return <>
    <p>这次换成香水广告。商家只传一张原图，交付方形和竖版两张海报。逐个标记节点，试光稿留在画布里。</p>
    <div className="mt-grid">
      {names.map((name, i) =>
        <div key={name} className="mt-mark">
          <span className="mt-art"><img src={photo(['lesson02-style-v1.jpg','citrus-proof.jpg','lesson02-style-v2.jpg','lesson11-poster.jpg'][i])} alt=""/></span>
          <strong>{name}</strong>
          <div role="group" aria-label={name} className="mt-segments">
            {['清除','输入','输出'].map((label, j) =>
              <button type="button" key={label} aria-pressed={roles[i] === j}
                onClick={() => {set(roles.map((v, k) => k === i ? j : v)); setResult(null);}}>{label}</button>)}
          </div>
        </div>)}
    </div>
    <Checkpoint result={result} run={run} action="预览交付清单" hint={counts(1) + ' 项输入 · ' + counts(2) + ' 项输出 · ' + counts(0) + ' 项未标记'}/>
  </>;
}

const labs = new Map([
  ['market-rerun-lab', { title:'让海报换新，短片照旧', Task:Rerun }],
  ['market-buyer-lab', { title:'给咖啡店下一笔模拟订单', Task:Buyer }],
  ['market-gallery-lab', { title:'哪几张作品能让访客看到？', Task:Gallery }],
  ['market-template-lab', { title:'标出商家需要的输入和输出', Task:Template }],
]);

export function MarketTry({ slug }: { slug: string }) {
  const [round, restart] = useState(0);
  const lab = labs.get(slug);
  if (!lab) return null;
  const { title, Task } = lab;
  return <section className="market-try" aria-label={title}>
    <div className="mt-heading">
      <div><small>动手练习 · 仅限本页，不扣费、不发布</small><h2>{title}</h2></div>
      <button type="button" onClick={() => restart(n => n + 1)}><RotateCcw size={15}/>重做</button>
    </div>
    <Task key={slug + round}/>
  </section>;
}
