import { useEffect, useRef, useState, type ComponentType } from 'react';
import { ArrowRight, Camera, Check, CircleAlert, Folder, Link2, RotateCcw } from 'lucide-react';
import { lampModel, exampleChoices } from './lamp-model';
import type { Stage } from './lamp-renderer';
import './entry-try.css';

type Result = { ok: boolean; message: string };
type Props = { report: (result?: Result) => void };
const img = (file: string) => '/learn/media/' + file + '.jpg';

function Workspace({ report }: Props) {
  const [company, setCompany] = useState(0);
  const [team, setTeam] = useState(0);
  const [folder, setFolder] = useState(0);
  const [selected, setSelected] = useState(-1);
  const spaces = company ? ['摄影组', '陈列组'] : ['我的空间'];
  const folders = ['夏季橱窗', '冬季橱窗'];
  const boards = ['方案 01', '方案 02'];
  const resetSelection = () => { setSelected(-1); report(); };
  return <>
    <div className="etr-tabs">
      {['个人', '松木设计'].map((name,i) =>
        <button key={name} aria-pressed={company===i} onClick={() => {
          setCompany(i); setTeam(0); setFolder(0); resetSelection();
        }}>{name}</button>)}
    </div>
    <div className="etr-pair">
      <div className="etr-nav">
        {spaces.map((name,i) => <button aria-pressed={team===i} key={name}
          onClick={()=>{setTeam(i); setFolder(0); resetSelection()}}>{name}</button>)}
        <span>文件夹</span>
        {folders.map((name,i) => <button aria-pressed={folder===i} key={name}
          onClick={()=>{setFolder(i); resetSelection()}}><Folder size={15}/>{name}</button>)}
      </div>
      <div>
        <p className="etr-path">{company ? '松木设计' : '个人'} / {spaces[team]} / {folders[folder]}</p>
        <div className="etr-grid">
          {boards.map((name,i) => <button key={name} aria-pressed={selected===i} onClick={()=>{
            setSelected(i);
            const hint = !company ? '你选中了个人草稿。请先切换到松木设计。' :
              !team ? '已找到公司，项目由陈列组负责。' :
              !folder ? '这里是夏季项目，切换到冬季文件夹。' :
              !i ? '同一文件夹里还有第二版，请打开方案 02。' : '';
            report({ok:!hint,message:hint || '已定位到松木设计 / 陈列组 / 冬季橱窗 / 方案 02。再遇到同名稿，先核对完整路径。'});
          }}><img alt="" src={img((folder ? ['speaker-reading','speaker-dinner'] : ['lesson01-t2i','lesson01-i2i'])[i])}/>
            {name}</button>)}
        </div>
      </div>
    </div>
  </>;
}

const nodes = [
  { title:'原片', image:'latte-before' },
  { title:'窗边试稿', image:'latte-after' },
  { title:'六秒镜头', image:'latte-after' },
];
function Chain({ report }: Props) {
  const [from,setFrom]=useState<number>();
  const [edges,setEdges]=useState<number[]>([]);
  const done=edges.length===2;
  function tap(i:number) {
    if (from === undefined) { setFrom(i); report(); return; }
    setFrom(undefined);
    if (i===from) { report(); return; }
    if (i!==from+1) {
      report({ok:false,message:from===0&&i===2 ? '跳过了试稿，视频会收到原片。先把原片接到窗边试稿。' : '方向反了。先点提供素材的节点，再点接收素材的节点。'});
      return;
    }
    const next = Array.from(new Set([...edges,from]));
    setEdges(next);
    report(next.length===2 ? {ok:true,message:'两条线都接对了。短片使用窗边版本，原片留在第一张卡里。可播放本地样片核对。'} :
      {ok:true,message:'已接好一条线，继续连上另一段。'});
  }
  return <>
    <div className="etr-grid etr-chain">
      {[2,0,1].map(i=><button key={i} onClick={()=>tap(i)} aria-pressed={from===i}>
        <img alt="" src={img(nodes[i].image)}/>{nodes[i].title}
        <small>{from===i ? '已选起点' : from===undefined ? '选作起点' : '接到这里'}</small>
      </button>)}
    </div>
    <div className="etr-wires">
      {nodes.map(({title},i)=><div key={title}>
        <span>{title}</span>{i<2&&(edges.includes(i)
          ? <button aria-label={'断开'+title+'的输出'} title="断开连线" onClick={()=>{
              setEdges(edges.filter(e=>e!==i)); setFrom(undefined); report();
            }}><Link2 size={17}/></button>
          : <ArrowRight aria-label="尚未连接" size={18}/>)}
      </div>)}
    </div>
    {done&&<video className="etr-video" controls playsInline muted preload="metadata" src="/learn/media/latte-after.mp4"/>}
  </>;
}

function Agent({report}: Props) {
  const [source, select]=useState<number>();
  const [light,setLight]=useState(0);
  const [review,setReview]=useState(false);
  const [preview,showPreview]=useState(false);
  function change(){showPreview(false);report()}
  function inspect(){
    const hint = source===undefined ? '先点一张图，把它作为这次请求的引用。' :
      source===0 ? '这张是已经排好场景的参考。改用商品原图，以免把原有背景一起带入。' :
      !light ? '客户要晚餐氛围，把插件改为暖色吊灯。' :
      !review ? '客户还没确认方案。先开启手动确认，把节点生成留到审阅后。' : '';
    showPreview(!hint);
    report({ok:!hint,message:hint||'双重核对通过。你保留了原始商品图和晚餐灯光设定。示例为预制样片，没有发起真实生成。'});
  }
  return <div className="etr-pair">
    <div className="etr-grid">
      {['客厅参考','音箱原图'].map((label,i)=><button aria-pressed={source===i} key={label}
        onClick={()=>{select(i);change()}}><img alt="" src={img(i ? 'lesson03-ref-subject':'speaker-reading')}/>
        {source===i?'✓ ':''}{label}</button>)}
    </div>
    <div className="etr-compose">
      <p>{source===undefined?'@ 点一张素材引用':source?'@ 音箱原图':'@ 客厅参考'} · 保留旋钮和网罩</p>
      <div className="etr-tabs">
        {['窗边柔光','暖色吊灯'].map((label,i)=><button key={label} aria-pressed={i===light}
          onClick={()=>{setLight(i);change()}}>{label}</button>)}
      </div>
      <label><input type="checkbox" checked={review} onChange={e=>{setReview(e.target.checked);change()}}/> 手动确认</label>
      <button className="etr-go" onClick={inspect}>检查提案 <ArrowRight size={16}/></button>
      {preview&&<img className="etr-finished" alt="暖色吊灯下的音箱，预制样片" src={img('speaker-dinner')}/>}
    </div>
  </div>
}

type Frame={yaw:number;image:string};
function Turntable({report}: Props) {
  const ref=useRef<HTMLCanvasElement>(null);
  const stage=useRef<Stage|null>(null);
  const [yaw,setYaw]=useState(35);
  const [status,setStatus]=useState<'loading'|'ready'|'failed'>('loading');
  const [frames,setFrames]=useState<[Frame?,Frame?]>([]);
  const snapshots=useRef<string[]>([]);
  useEffect(()=>()=>{for(const src of snapshots.current) if(src)URL.revokeObjectURL(src)},[]);
  const paint=useRef(exampleChoices());
  const latest=useRef(yaw);
  useEffect(()=>{
    const canvas=ref.current!;
    const abort=new AbortController();
    const draw=()=>stage.current?.render({choices:paint.current,angle:{yaw:latest.current,elevation:14},active:0,spread:0,compare:false});
    const resize=new ResizeObserver(draw);
    resize.observe(canvas);
    async function setup(){
      const [module,file]=await Promise.all([import('./lamp-renderer'),fetch(lampModel,{signal:abort.signal,redirect:'error'})]);
      if (!file.ok) throw Error('模型加载失败');
      const api=await module.createLampStage(canvas,await file.arrayBuffer());
      if(abort.signal.aborted){ api.dispose(); return }
      stage.current=api; draw(); setStatus('ready');
    }
    setup().catch(()=>{if(!abort.signal.aborted)setStatus('failed')});
    return ()=>{abort.abort();resize.disconnect();stage.current?.dispose();stage.current=null};
  },[]);
  useEffect(()=>{
    latest.current=yaw;
    stage.current?.render({choices:paint.current,angle:{yaw,elevation:14},active:0,spread:0,compare:false});
  },[yaw]);
  function capture(slot:0|1){
    const next:[Frame?,Frame?]=[...frames];
    let image='';
    if(status==='ready' && ref.current){
      const bytes=Uint8Array.from(atob(ref.current.toDataURL('image/png').split(',')[1]),c=>c.charCodeAt(0));
      image=URL.createObjectURL(new Blob([bytes],{type:'image/png'}));
      if(snapshots.current[slot]) URL.revokeObjectURL(snapshots.current[slot]);
      snapshots.current[slot]=image;
    }
    next[slot]={yaw,image};
    setFrames(next);
    const [first,last]=next;
    if (!first||!last) { report(); return; }
    const hint = first.yaw > 5 ? '首帧偏离正面。把角度调回 0° 附近，再覆盖首帧。' :
      last.yaw < 85 ? '尾帧还没到右侧，把角度调到 90° 附近，再覆盖尾帧。':'';
    report({ok:!hint,message:hint||'已截好从正面到右侧的两个视角。首尾帧的取景比例和俯视角保持一致。'});
  }
  return <div className="etr-pair">
    <div className="etr-model">
      <canvas ref={ref} aria-label="台灯实时取景" />
      <span>{status==='loading'?'正在载入台灯':status==='failed'?'模型不可用，改用角度练习':'当前角度'} · {yaw}°</span>
      <input aria-label="调整取景角度" type="range" value={yaw} min={0} max={90} step={5}
        onChange={e=>setYaw(Number(e.target.value))}/>
      <small>正面 0°　→　右侧 90°</small>
    </div>
    <div className="etr-grid">
      {([0,1] as const).map(i=><button key={i} disabled={status==='loading'} onClick={()=>capture(i)}>
        {frames[i]?.image ? <img alt="" src={frames[i]?.image}/> : <span className="etr-camera"><Camera size={22}/></span>}
        {i?'设为尾帧':'设为首帧'}<small>{frames[i] ? frames[i]?.yaw+'°' : '待截取'}</small>
      </button>)}
    </div>
  </div>
}

const labs: Record<string,[string,string,ComponentType<Props>]> = {
  'entry-signup-lab':['找到同事说的第二版','在「松木设计」的陈列组，打开冬季橱窗里的方案 02。注意同名的个人草稿。',Workspace],
  'entry-chain-lab':['接通咖啡短片的两条线','先点素材起点，再点目标卡片。让原片经过窗边试稿，最后送给视频。点已连上的线可以断开。',Chain],
  'entry-agent-lab':['为晚餐提案配好光线','引用音箱原图，选晚餐使用的暖光。客户要先看方案，保留手动确认再检查。',Agent],
  'entry-turntable-lab':['给台灯截两个机位','拖动角度滑杆，截取正面 0° 作为首帧、右侧 90° 作为尾帧。点同一按钮可以覆盖。',Turntable],
};
export function EntryTry({slug}:{slug:string}){
  return Object.hasOwn(labs,slug)?<Practice key={slug} slug={slug}/>:null;
}
function Practice({slug}:{slug:string}){
  const [title,brief,Activity]=labs[slug];
  const [result,report]=useState<Result>();
  const [round,reset]=useState(0);
  return <section className="etr" aria-label={title}>
    <div className="etr-top"><span>动手练习 · 本地模拟</span>
      <button onClick={()=>{reset(round+1);report(undefined)}}><RotateCcw size={15}/>重做</button>
    </div>
    <h2>{title}</h2><p>{brief}</p>
    <div className="etr-desk"><Activity report={report} key={round}/></div>
    <div className="etr-status" role="status" data-ok={result?.ok}>
      {result ? <>{result.ok?<Check size={17}/>:<CircleAlert size={17}/>} {result.message}</> : '只使用练习素材，无需登录，不扣金币。'}
    </div>
  </section>;
}
