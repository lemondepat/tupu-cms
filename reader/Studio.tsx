import {CatExample} from './CatWindow';
import {catId,catFilmUrl,photos} from './cat-model';
import { FacadeExample } from './FacadeGrade';
import { facadeId, facadeEditor, facadeFilmUrl, raw as facadeRaw, finalShot } from './facade-model';
import { TulipExample } from './TulipScope';
import { tulipId, tulipBoard, tulipFilmUrl, after as tableAfter, notes as tableNotes } from './tulip';
import { CitrusExample } from './CitrusProof';
import { pictures, citrusId, citrusFilmUrl, citrusEditor } from './citrus-model';
import { DepthExample } from './DepthLab';
import { assets, depthId, depthEditor, depthFilmUrl } from './depth-model';
import { FrameExample } from './FrameLab';
import { framesId, extraUrl, coffeeUrl, references as frameImages } from './frames';
import { SketchExample } from './SketchLab';
import { sketchId, boardHome } from './sketch';
import { PetalGallery } from './PetalLab';
import { isPetal, modeOf, splitId } from './petal';
import { useEffect, useState, useRef } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Bookmark,
  Check,
  Copy,
  ImageIcon,
  Play,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import { type Portal, readLocal, writeLocal, practiceURL, bloomId, bloomEditor } from './data';
import { speakerEditor } from './ReferenceDrill';
import { BloomFiles } from './Bloom';
import { pieces, type Piece } from './collections';
import { CanvasKit } from './CanvasKit';
import { VideoExample } from './VideoPractice';
import { ProofStage } from './ProofStage';
import { proofId, primary } from './proof';
import { LessonFilm } from './LessonFilm';
import './studio.css';

function Prompt({ entry }: { entry: Piece }) {
  const key = 'rewrite.' + (entry.article ? entry.article.section + '.' : '') + entry.slug;
  const [text, set] = useState(() => {
    const saved = readLocal<string | { source: string; text: string }>(key, entry.prompt);
    if (typeof saved === 'string') return saved;
    return saved?.source === entry.prompt && typeof saved.text === 'string' ? saved.text : entry.prompt;
  });
  function save(value: string) {
    set(value);
    writeLocal(key, entry.article ? { source: entry.prompt, text: value } : value);
  }
  const [status, show] = useState('');
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      show('已复制');
    } catch {
      show('请选中内容手动复制');
    }
    setTimeout(() => show(''), 1800);
  }
  return (
    <div className="prompt-paper">
      <div>
        <h2>试着改写提示词</h2>
        <button
          onClick={() => save(entry.prompt)}
        >
          <RotateCcw size={14} />
          还原
        </button>
      </div>
      <textarea
        rows={6}
        aria-label="改写提示词"
        value={text}
        onChange={(e) => save(e.target.value)}
      />
      <div>
        <small>改动保存在本机</small>
        <button disabled={!text.trim()} onClick={copy} className="button main">
          {status === '已复制' ? <Check size={16} /> : <Copy size={16} />}
          {status || '复制提示词'}
        </button>
      </div>
    </div>
  );
}
function Visual({ entry, compare }: { entry: Piece; compare: boolean }) {
  const [pos, move] = useState(40);
  if (entry.video)
    return (
      <video
        aria-label={entry.title}
        src={entry.video}
        poster={entry.cover}
        controls
        playsInline
        preload="metadata"
      />
    );
  if (compare && entry.before)
    return (
      <div className="studio-wipe">
        <img src={entry.cover} alt="最终效果" />
        <img src={entry.before} alt="初始素材" style={{ clipPath: 'inset(0 ' + (100 - pos) + '% 0 0)' }} />
        <div className="divide" style={{ left: pos + '%' }}>
          <span>‹ ›</span>
        </div>
        <div className="divide-labels">
          <b>原图</b>
          <b>效果</b>
        </div>
        <input
          type="range"
          min="0"
          max="100"
          aria-label="比较原图与效果"
          value={pos}
          onChange={(e) => move(e.target.valueAsNumber)}
        />
      </div>
    );
  return entry.cover ? <img src={entry.cover} alt={entry.title} /> : <ImageIcon />;
}

function Study({ entry, isPrompt, like, companion }: {
  entry: Piece; isPrompt: boolean; like: React.ReactNode; companion?: Piece;
}) {
  const { course, article, plan } = entry;
  const sample = entry.exampleId || entry.plan?.id;
  const [showFilm, toggleFilm] = useState(false);
  const haveWalkthrough = !isPrompt && sample && course?.recording;
  const proof = !isPrompt && sample === proofId;
  const cat=!isPrompt && sample===catId && !article?.video && !course?.article?.video;
  const facade = !isPrompt && sample === facadeId && !article?.video && !course?.article?.video;
  const tulip = !isPrompt && sample === tulipId && !article?.video && !course?.article?.video;
  const citrus = !isPrompt && sample === citrusId && !article?.video && !course?.article?.video;
  const depth = !isPrompt && sample === depthId && !article?.video && !course?.article?.video;
  const frames = !isPrompt && sample === framesId && !article?.video && !course?.article?.video;
  const sketch = !isPrompt && sample === sketchId;
  const petal = !isPrompt && isPetal(sample);
  const flower = !isPrompt && sample === bloomId;
  const [activeStep, setActiveStep] = useState<number>();
  const destination = isPrompt && entry.step ? entry.step : activeStep;
  const [compare, toggle] = useState(false);
  const player = useRef<HTMLVideoElement>(null);
  const dusk = entry.slug === 'dusk-coffee' && (!article || article.readerData?.kind === 'piece');
  useEffect(() => {
    document.title = entry.title + ' · 灵感图谱';
  }, [entry.title]);
  return (
    <div className="showcase">
      <a href={isPrompt ? '/prompts' : '/cases'} className="back">
        <ArrowLeft size={16} />
        {isPrompt ? '提示词库' : '创作案例'}
      </a>
      <section className="case-grid">
        <div className="case-visual">
          {showFilm && haveWalkthrough && course ? (
            <LessonFilm course={course} video={player} onChapter={(ch) => setActiveStep(ch?.step)} />
          ) : cat ? (
            <CatExample />
          ) : facade ? (
            <FacadeExample />
          ) : tulip ? (
            <TulipExample />
          ) : citrus ? (
            <CitrusExample />
          ) : depth ? (
            <DepthExample />
          ) : frames ? (
            <FrameExample />
          ) : sketch && !article?.video ? (
            <SketchExample />
          ) : petal && sample && !article?.video ? (
            <PetalGallery mode={modeOf(sample)} />
          ) : proof && compare && !article?.video ? (
            <section className="proof" aria-label="两版棚拍样片">
              <ProofStage winner={-1} />
            </section>
          ) : entry.video && article?.chapters?.length ? (
            <LessonFilm
              course={{ video: entry.video, article, lesson: course?.lesson }}
              video={player}
              onChapter={(ch) =>
                setActiveStep(ch?.step && course?.lesson?.steps[ch.step - 1] ? ch.step : undefined)
              }
            />
          ) : entry.video && course && sample && !isPrompt && !article?.video ? (
            <VideoExample course={course} video={player} />
          ) : (
            <div className="case-stage">
              <Visual entry={entry} compare={compare} />
            </div>
          )}
          <div className="case-caption">
            <span>
              {article
                ? '灵感图谱'
                : dusk
                  ? 'Tupu Image 2.5 Flare · 1K · 精细'
                  : isPrompt && !plan
                    ? '关联课程示例'
                    : '学院实战示例'}
            </span>
            {haveWalkthrough && (
              <button
                className="button subtle"
                onClick={() => {
                  setActiveStep(undefined);
                  toggleFilm(!showFilm);
                }}
              >
                {showFilm ? '回到效果对比' : '看 ' + haveWalkthrough.chapters.length + ' 章教学'}
              </button>
            )}
            {proof && !showFilm && !article?.video && (
              <>
                <button className="button subtle" onClick={() => toggle(!compare)}>
                  {compare ? '看选稿单' : '对比两张样片'}
                </button>
                {primary.map((f) => (
                  <a key={f.id} href={f.src} download={f.file}>
                    下载 {f.id} 版
                  </a>
                ))}
              </>
            )}
            {!isPrompt &&
              !petal &&
              !sketch &&
              !frames &&
              !depth &&
              !tulip && !cat && !facade &&
              !citrus &&
              !showFilm &&
              entry.before &&
              !entry.video && (
                <button className="button subtle" onClick={() => toggle(!compare)}>
                  {compare ? '看完整效果' : '拖动对比原图'}
                </button>
              )}
            {cat && photos.map((photo,i)=><a key={i} href={photo.src} download={photo.name+'.jpg'}>下载{photo.name}</a>)}
            {facade && (
              <>
                <a href={facadeRaw} download="美术馆阴天原片.jpg">下载阴天原片</a>
                <a href={finalShot} download="美术馆调色实稿.png">下载调色实稿</a>
              </>
            )}
            {tulip && (
              <>
                <a href={tableNotes} download="早餐画板标注.png">
                  下载红蓝标注
                </a>
                <a href={tableAfter} download="早餐白花样片.jpg">
                  下载白花样片
                </a>
              </>
            )}
            {citrus && (
              <>
                <a href={pictures.paper} download="晨光柑橘暖纸版.png">
                  下载暖纸版
                </a>
                <a href={pictures.dusk} download="晨光柑橘深棕版.png">
                  下载深棕版
                </a>
                <a href={pictures.water} download="香水底图.jpg">
                  下载干净底图
                </a>
              </>
            )}
            {depth && (
              <>
                <a href="/learn/kits/studio-end.png" download="听见层次.png">
                  下载成稿
                </a>
                <a href={assets.speaker} download="音箱主体.png">
                  下载透明主体
                </a>
              </>
            )}
            {frames && (
              <>
                <a href={frameImages[0].src} download="晨光广角.jpg">
                  首帧参考图
                </a>
                <a href={frameImages[1].src} download="环绕特写.jpg">
                  尾帧参考图
                </a>
                <a href={coffeeUrl} download="晨光样片.mp4">
                  下载样片
                </a>
              </>
            )}
            {(entry.before || dusk) && !isPrompt && !frames && !depth && !tulip && !cat && !facade && !citrus && (
              <a href={entry.before || entry.cover} download>
                下载原图
              </a>
            )}
          </div>
        </div>
        <div className="case-copy">
          <div className="case-topic">
            <span>
              {entry.scene}
              {article?.difficulty ? ' · ' + article.difficulty : ''}
              {isPrompt && entry.kind !== entry.scene ? ' · ' + entry.kind : ''}
            </span>
            {like}
          </div>
          <h1>{entry.title}</h1>
          {entry.summary && !article?.bodyText?.startsWith(entry.summary) && <p>{entry.summary}</p>}
          {plan && !isPrompt && (
            <>
              <h2>怎么做</h2>
              <p>{plan.hint}</p>
            </>
          )}
          {dusk && !article && !isPrompt && (
            <>
              <h2>复刻这张商品图</h2>
              <p>
                新建图片节点，选择 Tupu Image 2.5 Flare，设置 1K
                和精细。把下方的品牌名换成你自己的，再检查瓶盖椭圆、标签拼写和底部阴影。细小文字请在交付前重新排版。
              </p>
            </>
          )}
          {(isPrompt || dusk) && entry.prompt && <Prompt entry={entry} />}
          <div className="case-links">
            {course && cat && (
              <>
                <a className="button main" href={course.href+'?drill=1&step='+(destination||14)}>{destination?'试做第 '+destination+' 章':'试接一张参考图'} <ArrowRight size={15}/></a>
                <a className="button subtle" href={course.href+'?drill=1&step=17'}>排两张橱窗图 <ArrowRight size={15}/></a>
                <a className="button subtle" href={catFilmUrl+'&chapter=5'}>看换主图实录 <ArrowRight size={15}/></a>
              </>
            )}
            {course && facade && (
              <>
                <a className="button main" href={course.href + '?drill=1&step=' + (destination || 5)}>
                  {destination ? '试做第 ' + destination + ' 章' : '自己试调色'} <ArrowRight size={15} />
                </a>
                <a className="button subtle" href={facadeFilmUrl}>
                  看调色实录 <ArrowRight size={15} />
                </a>
                <a className="button subtle" href={facadeEditor} target="_blank" rel="noreferrer">
                  打开建筑编辑器 <ArrowUpRight size={15} />
                </a>
              </>
            )}
            {course && tulip && (
              <>
                <a className="button main" href={course.href + '?drill=1&step=' + (destination || 5)}>
                  {destination ? '试做第 ' + destination + ' 章' : '试圈水瓶和长影'} <ArrowRight size={15} />
                </a>
                <a className="button subtle" href={tulipFilmUrl}>
                  看画板实录 <ArrowRight size={15} />
                </a>
                <a className="button subtle" href={tulipBoard} target="_blank" rel="noreferrer">
                  打开早餐画板 <ArrowUpRight size={15} />
                </a>
              </>
            )}
            {course && citrus && (
              <>
                <a className="button main" href={course.href + '?drill=1&step=' + (destination || 13)}>
                  {destination ? '试做第 ' + destination + ' 章' : '试排香水海报'} <ArrowRight size={15} />
                </a>
                <a className="button subtle" href={citrusFilmUrl}>
                  看白底实录 <ArrowRight size={15} />
                </a>
                <a className="button subtle" href={citrusEditor} target="_blank" rel="noreferrer">
                  打开香水编辑器 <ArrowUpRight size={15} />
                </a>
              </>
            )}
            {course && depth && (
              <>
                <a className="button main" href={course.href + '?drill=1&step=' + (destination || 9)}>
                  {destination ? '试做第 ' + destination + ' 章' : '试做图文穿插'} <ArrowRight size={15} />
                </a>
                <a className="button subtle" href={depthFilmUrl}>
                  看编辑实录 <ArrowRight size={15} />
                </a>
                <a className="button subtle" href={depthEditor} target="_blank" rel="noreferrer">
                  打开音箱编辑器 <ArrowUpRight size={15} />
                </a>
              </>
            )}
            {course && frames && (
              <>
                <a
                  className="button main"
                  href={course.href + '?drill=1' + (destination ? '&step=' + destination : '')}
                >
                  {destination ? '试做第 ' + destination + ' 章' : '试做首尾帧'} <ArrowRight size={15} />
                </a>
                <a className="button subtle" href={extraUrl}>
                  看下一镜演示 <ArrowRight size={15} />
                </a>
              </>
            )}
            {course && sketch && (
              <>
                <a
                  className="button main"
                  href={course.href + '?drill=1' + (destination ? '&step=' + destination : '')}
                >
                  {destination ? '试做第 ' + destination + ' 章' : '试做台灯草图'}
                  <ArrowRight size={15} />
                </a>
                <a className="button subtle" href={boardHome} target="_blank" rel="noreferrer">
                  打开本机画板 <ArrowUpRight size={15} />
                </a>
              </>
            )}
            {course && petal && (
              <>
                <a
                  className="button main"
                  href={course.href + '?drill=1' + (destination ? '&step=' + destination : '')}
                >
                  {destination
                    ? '试做第 ' + destination + ' 章'
                    : sample === splitId
                      ? '试做海报分层'
                      : '试做透明素材'}
                  <ArrowRight size={15} />
                </a>
                <a className="button subtle" href={course.href + '?drill=1&inspect=1'}>
                  检查透明度
                </a>
              </>
            )}
            {course && proof && (
              <>
                <a className="button main" href={course.href + '?drill=1'}>
                  试做香水选稿
                  <ArrowRight size={15} />
                </a>
                <a className="button subtle" href={course.href + '?drill=1&gallery=1'}>
                  看历史选稿演示
                </a>
              </>
            )}
            {course && sample === 'basics-inspire-agent' && !isPrompt && (
              <>
                <a className="button main" href={course.href + '?drill=1'}>
                  试做音箱提案
                  <ArrowRight size={15} />
                </a>
                <a className="button subtle" href="/academy/client-review">
                  带客户看稿
                </a>
                <a className="button subtle" href="/learn/media/speaker-dinner.jpg" download>
                  下载晚餐版
                </a>
              </>
            )}
            {course && sample === 'whatsnew-agent-v2' && !isPrompt && (
              <a className="button main" href={course.href + '?drill=1'}>
                核对发送前的设置
                <ArrowRight size={15} />
              </a>
            )}
            {course && sample === 'basics-video-edit-audio' && !isPrompt && (
              <>
                <a className="button main" href={course.href + '?drill=1'}>
                  给短片配音 <ArrowRight size={15} />
                </a>
                <a className="button subtle" href="/learn/kits/coffee-ad.mp4" download>
                  下载有声样片
                </a>
              </>
            )}
            {course?.lesson?.id === 'whatsnew-3d-parts-recolor' && !isPrompt && (
              <>
                <a className="button main" href={course.href + '?drill=1'}>
                  试做台灯配色
                  <ArrowRight size={15} />
                </a>
                <a className="button subtle" href="/learn/kits/lamp-comparison.png" download>
                  下载示例提案
                </a>
              </>
            )}
            {course && sample === 'basics-multi-ref' && !isPrompt && (
              <>
                <a className="button subtle" href={course.href + '?drill=1'}>
                  练习参考图分工
                </a>
                <a className="button subtle" href={speakerEditor}>
                  试做音箱海报
                </a>
              </>
            )}
            {flower && (
              <a className="button main" href={bloomEditor}>
                打开图片编辑器
                <ArrowRight size={16} />
              </a>
            )}
            {dusk && (
              <>
                <a className="button main" href="/academy/dusk-product-series">
                  试做电商套图
                  <ArrowRight size={15} />
                </a>
                <a
                  className="button subtle"
                  href="https://tupu.design/app"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  进入画布创作
                  <ArrowUpRight size={15} />
                </a>
                <a className="button subtle" href="/academy/course-basics-prompt-models?practice=1">
                  练习商品布光
                </a>
              </>
            )}
            {course && !petal && !sketch && !frames && !depth && !tulip && !cat && !facade && !citrus && (
              <a
                className="button main"
                href={course.href + '?practice=1' + (destination ? '&step=' + destination : '')}
              >
                {destination ? '跟练第 ' + destination + ' 步' : '开始跟练'}
                <ArrowRight size={16} />
              </a>
            )}
            {!isPrompt && course?.lesson && (
              <a className="button subtle" href="#example-canvas">
                查看示例画布
              </a>
            )}
            {isPrompt && sample && companion && (
              <a href={companion.href} className="button subtle">
                看创作过程
              </a>
            )}
            {article?.canvasPath && (
              <a
                className="button subtle"
                href={practiceURL(article.canvasPath)}
                rel="noopener noreferrer"
                target="_blank"
              >
                打开示例画布
                <ArrowUpRight size={15} />
              </a>
            )}
            {!course && article?.practicePath && (
              <a
                className="button main"
                href={practiceURL(article.practicePath)}
                target="_blank"
                rel="noopener noreferrer"
              >
                主站跟练
                <ArrowUpRight size={15} />
              </a>
            )}
          </div>
          {plan && !isPrompt && (
            <>
              <h2>成品检查</h2>
              <p>{plan.review}</p>
            </>
          )}
          {flower && <BloomFiles />}
          {!isPrompt && sample && companion && (
            <a className="studio-text-link" href={companion.href}>
              查看并改写本例提示词
              <ArrowRight size={14} />
            </a>
          )}
        </div>
      </section>
      {!isPrompt && !dusk && article?.prompt && <Prompt entry={entry} />}
      {article?.bodyHtml && (
        <article className="prose" dangerouslySetInnerHTML={{ __html: article.bodyHtml }} />
      )}
      {course && !isPrompt && <CanvasKit course={course} />}
    </div>
  );
}

export function Studio({ portal, kind, slug }: { portal: Portal; kind: 'cases' | 'prompts'; slug?: string }) {
  const [saved, setSaved] = useState<string[]>(() => readLocal('shelf.' + kind, []));
  const [mine, setMine] = useState(false);
  const [group, setGroup] = useState('全部');
  const [q, setQ] = useState('');
  const isPrompt = kind === 'prompts';
  const entries = pieces(portal, kind);
  const entry = slug ? entries.find((p) => p.slug === slug || p.article?.slug === slug) : undefined;
  const companion = entry && (entry.exampleId || entry.plan)
    ? pieces(portal, isPrompt ? 'cases' : 'prompts').find((p) => p.slug === entry.slug)
    : undefined;
  const label = (e: Piece) => (isPrompt ? e.kind : e.scene);
  const groups = ['全部', ...new Set(entries.map(label))];
  const matches = entries.filter(
    (e) =>
      (group === '全部' || group === label(e)) &&
      (!mine || saved.includes(e.slug)) &&
      [e.title, e.scene, e.kind, e.prompt, e.summary, e.article?.bodyText]
        .join(' ')
        .toLowerCase()
        .includes(q.trim().toLowerCase()),
  );
  function like(p: Piece) {
    const yes = saved.includes(p.slug);
    return (
      <button
        className="save"
        aria-label={(yes ? '取消收藏' : '收藏') + p.title}
        aria-pressed={yes}
        onClick={() => {
          const changed = yes ? saved.filter((x) => x !== p.slug) : [...saved, p.slug];
          setSaved(changed);
          writeLocal('shelf.' + kind, changed);
        }}
      >
        <Bookmark size={17} fill={yes ? 'currentColor' : 'none'} />
      </button>
    );
  }
  if (slug && !entry)
    return (
      <div className="notice">
        内容暂未开放或已下架。<a href={'/' + kind}>查看全部</a>
      </div>
    );
  const list = entry
    ? entries
        .filter((p) => p.slug !== entry.slug)
        .sort((a, b) => Number(label(b) === label(entry)) - Number(label(a) === label(entry)))
        .slice(0, 3)
    : matches;
  const related = entry?.article?.relatedSlugs
    ?.map((slug) => portal.articles.find((a) => a.slug === slug))
    .filter((a) => a && a.href !== entry.href);
  return (
    <section className="studio">
      {entry ? (
        <>
          <Study key={entry.href} entry={entry} like={like(entry)} isPrompt={isPrompt} companion={companion} />
          {!!related?.length && (
            <div className="case-links" aria-label="相关内容">
              {related.map(
                (a) =>
                  a && (
                    <a className="button subtle" key={a.href} href={a.href}>
                      {a.title}
                      <ArrowRight size={14} />
                    </a>
                  ),
              )}
            </div>
          )}
          <h2 className="studio-next">接着看</h2>
        </>
      ) : (
        <>
          <div className="studio-head">
            <div>
              <h1>{isPrompt ? '提示词库' : '创作案例'}</h1>
              <p>
                {isPrompt
                  ? '挑选一段提示词，换成自己的主体、光线和镜头。'
                  : '从成品看回原始素材，拆开每一步，再用自己的画布试试。'}
              </p>
            </div>
            <label>
              <Search size={18} />
              <input
                type="search"
                aria-label={isPrompt ? '搜索提示词' : '搜索案例'}
                value={q}
                placeholder={isPrompt ? '试试「侧光」或「运镜」' : '搜索作品或场景'}
                onChange={(e) => setQ(e.target.value)}
              />
            </label>
          </div>
          <div className="course-toolbar">
            <div className="pills">
              {groups.map((g) => (
                <button key={g} aria-pressed={group === g} onClick={() => setGroup(g)}>
                  {g}
                </button>
              ))}
            </div>
            <button className="mine" aria-pressed={mine} onClick={() => setMine(!mine)}>
              <Bookmark size={16} fill={mine ? 'currentColor' : 'none'} />
              我的收藏
            </button>
          </div>
        </>
      )}
      <div className={'studio-wall' + (isPrompt ? ' prompt-wall' : '')}>
        {list.map((p) => (
          <div className="project" key={p.href}>
            <a href={p.href}>
              <div className="thumbnail">
                {p.cover ? <img alt="" loading="lazy" src={p.cover} /> : <ImageIcon />}
                <span className="format">
                  {p.video && <Play size={12} fill="currentColor" />}
                  {label(p)}
                </span>
              </div>
              <h3>{p.title}</h3>
              <p>{isPrompt ? p.prompt || p.summary : p.summary}</p>
            </a>
            {like(p)}
            {isPrompt && p.prompt && <QuickCopy text={p.prompt} />}
          </div>
        ))}
      </div>
      {!list.length && !entry && (
        <div className="notice">
          没有符合条件的{isPrompt ? '提示词' : '案例'}
          <button
            className="button subtle"
            onClick={() => {
              setMine(false);
              setGroup('全部');
              setQ('');
            }}
          >
            查看全部
          </button>
        </div>
      )}
    </section>
  );
}
function QuickCopy({ text }: { text: string }) {
  const [label, set] = useState('复制提示词');
  return (
    <button
      className="quick-copy"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          set('已复制');
        } catch {
          set('请打开详情手动复制');
        }
        setTimeout(() => set('复制提示词'), 1800);
      }}
    >
      {label === '已复制' ? <Check size={14} /> : <Copy size={14} />}
      {label}
    </button>
  );
}
