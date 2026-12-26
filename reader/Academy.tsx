import { recoveryTitle,recoveryPath,readStage,recoveryKey,recoveryStep,scenes } from './recovery';
import { History } from 'lucide-react';
import { catId } from './cat-model';
import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Bookmark,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Eye,
  Layers3,
  MousePointerClick,
  Play,
  BookOpen,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { type Course, readLocal, writeLocal, progress, hasDrill, hasChapterDrill, isVideoCourse, bloomId } from './data';
import { assetPath,assetTitle,assetKey,restoreAsset,stepOf,photos } from './asset-course';
import { welcomePath, welcomeTitle, workKey, photo, restoreWork, chapterOf } from './welcome';
import { reviewPath, reviewTitle } from './review';
import { sketchId } from './sketch';
import { sceneFor } from './collections';

const recommended = [
  catId,
  bloomId,
  'whatsnew-3d-parts-recolor',
  'basics-video-edit-audio',
  'basics-prompt-models',
  'basics-inspire-agent',
  sketchId,
  'whatsnew-agent-v2',
  'whatsnew-layer-split',
  'design-color-hd',
  'basics-video-frames',
  'design-poster-layout',
  'whatsnew-toolbar-custom',
  'design-inpaint-refine',
  'whatsnew-seedance-video-edit',
];
function order(c: Course) {
  const n = recommended.indexOf(c.id);
  return n === -1 ? recommended.length : n;
}
function Spotlight({ courses }: { courses: Course[] }) {
  const [index, select] = useState(0);
  const [playing, play] = useState(false);
  const slide = courses[index];
  function change(i: number) {
    play(false);
    select((i + courses.length) % courses.length);
  }
  useEffect(() => {
    if (!playing) return;
    const exit = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !document.fullscreenElement) play(false);
    };
    document.addEventListener('keydown', exit);
    return () => document.removeEventListener('keydown', exit);
  }, [playing]);
  if (!slide) return null;
  const guide = slide.lesson;
  const resume = progress(slide).done.length;
  const action = guide && resume === guide.steps.length ? '回顾课程' : resume ? '继续跟练' : '开始跟练';
  return (
    <section className={'spot' + (playing ? ' watching' : '')} aria-label="精选课程">
      <div className="scene" key={slide.id} data-lesson={guide?.id}>
        {slide.cover && <img src={slide.cover} alt="" fetchPriority="high" />}
      </div>
      {playing && (
        <div className="cinema">
          <video
            autoPlay
            controls
            playsInline
            src={slide.video}
            poster={slide.cover}
            aria-label={slide.title + '演示视频'}
          />
          <button onClick={() => play(false)} className="glass-icon close" aria-label="关闭视频">
            <X size={19} />
          </button>
          <a className="button white follow" href={slide.href + (guide ? '?practice=1' : '')}>
            {guide ? action : '查看教程'}
            <ArrowRight size={17} />
          </a>
        </div>
      )}
      {!playing && (
        <>
          <div className="spot-text" aria-live="polite" key={'copy' + slide.id}>
            <div className="eyebrow">
              <span className="spot-label">
                {isVideoCourse(slide) ? <Play size={13} fill="currentColor" /> : <Layers3 size={15} />}
                精选教程
              </span>
              {guide && <span>{guide.durationLabel.replace(/^约 /, '')}</span>}
            </div>
            <h1>
              <a href={slide.href}>{slide.title}</a>
            </h1>
            <p>{slide.subtitle}</p>
            <div className="spot-buttons">
              {slide.video ? (
                <button className="button white" onClick={() => play(true)}>
                  <Play size={16} fill="currentColor" />
                  播放演示
                </button>
              ) : (
                <a className="button white" href={slide.href}>
                  <BookOpen size={17} />
                  查看教程
                </a>
              )}
              {guide && (
                <a
                  className="button glass"
                  href={slide.href + (hasDrill(slide) && !slide.video ? '?drill=1' : '?practice=1')}
                >
                  <MousePointerClick size={19} />
                  {hasDrill(slide) && !slide.video ? '动手演练' : action}
                </a>
              )}
              {slide.recording && (
                <a className="watch-link" href={slide.href + '?watch=1'}>
                  完整教学
                  <ArrowRight size={15} />
                </a>
              )}
            </div>
          </div>
          {courses.length > 1 && (
            <div className="spot-nav">
              <div className="dots">
                {courses.map((item, i) => (
                  <button
                    key={item.id}
                    aria-label={'切换到' + item.title}
                    aria-current={i === index ? 'true' : undefined}
                    onClick={() => change(i)}
                  />
                ))}
              </div>
              <button className="glass-icon" onClick={() => change(index - 1)} aria-label="上一个精选">
                <ChevronLeft size={19} />
              </button>
              <button className="glass-icon" onClick={() => change(index + 1)} aria-label="下一个精选">
                <ChevronRight size={19} />
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
}

export function Cards({
  courses, quickStart = false, history = false,
}: { courses: Course[]; quickStart?: boolean; history?: boolean }) {
  const [saved, setSaved] = useState<string[]>(() => readLocal('saved', []));
  function toggle(id: string) {
    const next = saved.includes(id) ? saved.filter(s => s !== id) : [...saved, id];
    setSaved(next);
    writeLocal('saved', next);
    window.dispatchEvent(new Event('saved-changed'));
  }
  return (
    <div className="courses">
      {courses.map(c => {
        const liked = saved.includes(c.id);
        const status = progress(c),
          total = c.lesson?.steps.length || (c.article?.readerData?.kind==='lab'?c.article.chapters.length:0);
        const chapter = history && c.recording?.chapters.find(ch => ch.step === status.step + 1);
        const step = chapter && chapter.step;
        const resume = step && hasChapterDrill(c);
        const percent = total ? Math.floor((status.done.length / total) * 100) : 0;
        return (
          <article className="course" key={c.id}>
            <a href={c.href} aria-label={c.title}>
              <div className="thumbnail">
                {c.cover ? <img src={c.cover} loading="lazy" alt="" /> : <BookOpen size={40} />}
                <span className="format">
                  {isVideoCourse(c) ? (
                    <Play size={12} fill="currentColor" />
                  ) : c.lesson ? (
                    <MousePointerClick size={14} />
                  ) : (
                    <BookOpen size={13} />
                  )}
                  {isVideoCourse(c) && (c.lesson||c.article?.readerData?.kind==='lab')
                    ? '视频 + 跟练'
                    : c.video
                      ? '视频教程'
                      : c.lesson
                        ? '互动课程'
                        : '图文教程'}
                </span>
                {!!percent && <span className="tiny-progress" style={{ width: percent + '%' }} />}
              </div>
              <h3>{c.title}</h3>
              <div className="subline">
                <span>{c.group}</span>
                {c.duration && (
                  <>
                    <i />
                    <Clock3 size={13} />
                    {c.duration}
                  </>
                )}
                {!!total && (
                  <>
                    <i />
                    {percent === 100
                      ? '已学完'
                      : percent
                        ? status.done.length + '/' + total + ' 步'
                        : total + ' 步'}
                  </>
                )}
              </div>
            </a>
            {step ? (
              <div className="quick-start">
                <a href={c.href + '?watch=1&step=' + step} aria-label={'继续看第 ' + step + ' 章 · ' + c.title}>
                  <Play size={12} /> 继续看第 {step} 章
                </a>
                {resume && (
                  <a href={c.href + '?drill=1&step=' + step} aria-label={'练习第 ' + step + ' 步 · ' + c.title}>
                    <MousePointerClick size={14} /> 练习这一步
                  </a>
                )}
              </div>
            ) : quickStart && hasDrill(c) && (
              <div className="quick-start">
                <a href={c.href + '?drill=1'} aria-label={'直接练习 · ' + c.title}>
                  <MousePointerClick size={14} />
                  直接练习
                </a>
                {c.recording && (
                  <a href={c.href + '?watch=1'} aria-label={'看教学 · ' + c.title}>
                    <Play size={12} />
                    看教学
                  </a>
                )}
              </div>
            )}
            <button
              onClick={() => toggle(c.id)}
              aria-label={(liked ? '取消收藏' : '收藏') + c.title}
              aria-pressed={liked}
              className="save"
            >
              <Bookmark size={17} fill={liked ? 'currentColor' : 'none'} />
            </button>
          </article>
        );
      })}
    </div>
  );
}

export function Academy({ courses }: { courses: Course[] }) {
  const [scene, setScene] = useState('');
  const [filter, setFilter] = useState('全部');
  const [sort, setSort] = useState('推荐排序');
  const [library, setLibrary] = useState('课程目录');
  const [saved, setSaved] = useState<string[]>(() => readLocal('saved', []));
  const [menu, toggle] = useState(false);
  const select = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const onSaved = () => setSaved(readLocal('saved', []));
    const outside = (e: Event) => {
      if (!select.current?.contains(e.target as Node)) toggle(false);
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') toggle(false);
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', esc);
    window.addEventListener('saved-changed', onSaved);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', esc);
      window.removeEventListener('saved-changed', onSaved);
    };
  }, []);
  const showProject =
    library === '课程目录' &&
    ['全部', '免登录实操', '商业设计'].includes(filter) &&
    (!scene || scene === '电商设计');
  const project = courses.find(c => c.href === '/academy/dusk-product-series');
  const recovery=courses.find(c=>c.href===recoveryPath);
  const recovered=readStage(readLocal(recoveryKey,null));
  const showRecovery=!scene && ['全部','创作入门','免登录实操','视频教程'].includes(filter) &&
    (library==='课程目录'||(library==='学习记录' && recovered!=='current'));
  const assets = courses.find(c=>c.href===assetPath);
  const assetProgress = restoreAsset(readLocal(assetKey,null));
  const showAssets = !scene && ['全部','创作入门','免登录实操','视频教程'].includes(filter) &&
    (library === '课程目录' || (library === '学习记录' && assetProgress.stage !== 'source'));
  const welcome = courses.find(c => c.href === welcomePath);
  const progress = restoreWork(readLocal(workKey, null));
  const showWelcome = !scene && ['全部', '创作入门', '免登录实操', '视频教程'].includes(filter) &&
    (library === '课程目录' || (library === '学习记录' && progress.stage !== 'home'));
  const review = courses.find(c => c.href === reviewPath);
  const showReview =
    library === '课程目录' &&
    ['全部', '商业设计', '免登录实操', '视频教程'].includes(filter) &&
    (!scene || scene === '电商设计');
  const sorted = [...courses].sort((a, b) => order(a) - order(b));
  const pick = courses.find(c => c.video && c.article && c.lesson) || courses.find(c => c.video) || sorted[0];
  const highlights = pick ? [pick, ...sorted.filter(c => c.id !== pick.id).slice(0, 2)] : [];
  const items = (sort === '推荐排序' ? sorted : [...courses]).filter(c => {
    if ((c === welcome || c === assets || c === recovery) && library !== '我的收藏') return false;
    if ((c === project || c === review) && library === '课程目录') return false;
    if (scene && sceneFor(c) !== scene) return false;
    if (library === '我的收藏' && !saved.includes(c.id)) return false;
    if (library === '学习记录' && !readLocal('progress.' + c.id, null)) return false;
    return (
      filter === '全部' ||
      filter === c.group ||
      (filter === '视频教程' && isVideoCourse(c)) ||
      (filter === '免登录实操' && hasDrill(c))
    );
  });
  if (sort === '时长最短')
    items.sort((a, b) => (parseInt(a.duration) || Infinity) - (parseInt(b.duration) || Infinity));
  if (sort === '最近发布')
    items.sort((a, b) => (b.article?.publishedAt || '').localeCompare(a.article?.publishedAt || ''));
  return (
    <>
      <Spotlight courses={highlights} />
      {courses.some(c=>c.article?.readerData?.kind==='lab') && <a className="lab-promo" href="/academy?labs=1">
        <strong>场景实训</strong><span>新手入门 · 创作与发布 · 企业管理</span><b>看演示，做练习 →</b>
      </a>}
      <section className="catalog">
        <div className="catalog-title">
          <h2>
            {library}
            <span>{items.length + Number(showProject) + Number(showReview) + Number(showWelcome) + Number(showAssets) + Number(showRecovery)}</span>
          </h2>
          <div className="library-switch">
            {['学习记录', '我的收藏'].map((label, i) => (
              <button
                key={label}
                aria-pressed={library === label}
                onClick={() => {
                  setLibrary(library === label ? '课程目录' : label);
                  setFilter('全部');
                  setScene('');
                }}
              >
                {i === 1 ? <Bookmark size={16} /> : <Eye size={17} />}
                {label}
              </button>
            ))}
          </div>
        </div>
        <div className="course-toolbar">
          <div className="pills">
            {Array.from(
              new Set([
                '全部',
                '视频教程',
                '免登录实操',
                '创作入门',
                '最新功能',
                '商业设计',
                ...courses.map(c => c.group),
              ]),
            ).map(f => (
              <button key={f} onClick={() => setFilter(f)} aria-pressed={filter === f}>
                {f}
              </button>
            ))}
          </div>
          <label className="scene-filter">
            <select aria-label="按创作场景筛选" value={scene} onChange={e => setScene(e.target.value)}>
              <option value="">全部场景</option>
              {Array.from(new Set(courses.map(sceneFor))).map(s => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
          <div className="order" ref={select}>
            <button
              className="order-trigger"
              aria-label={sort}
              aria-expanded={menu}
              onClick={() => toggle(!menu)}
            >
              <SlidersHorizontal size={16} />
              <span>{sort}</span>
            </button>
            {menu && (
              <div className="options">
                {['推荐排序', '时长最短', '最近发布'].map(o => (
                  <button
                    key={o}
                    onClick={() => {
                      setSort(o);
                      toggle(false);
                    }}
                  >
                    {o}
                    {sort === o && <Check size={16} />}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
        {(showProject || showReview || showWelcome || showAssets || showRecovery) && (
          <div className="rv-entrances">
            {(showWelcome || showAssets || showRecovery) && <div className="rc-topics">
            {showWelcome && (
              <a className="wc-intro" href={welcomePath}>
                <img src={photo} alt="" />
                <span>
                  <strong>{welcome?.title || welcomeTitle}</strong>
                  <small>{progress.stage === 'done' ? '已完成 · 加练文件夹搜索与多图整理' :
                    progress.stage === 'home' ? '第一次用？跟着录屏试一遍，全程免登录' : '本机练习 · 第 ' + chapterOf(progress) + ' / 6 步'}</small>
                </span>
                <b><span>{progress.stage === 'done' ? '回顾' : progress.stage === 'home' ? '从这里开始' : '继续练习'}</span><ArrowRight size={16}/></b>
              </a>
            )}
            {showAssets && (
              <a className="ac-intro" href={assetPath}>
                <div className="ac-art" aria-hidden="true"><img src={photos.day.src} alt=""/><img src={photos.evening.src} alt=""/></div>
                <span>
                  <strong>{assets?.title || assetTitle}</strong>
                  <small>{assetProgress.stage === 'done' ? '已取回定稿 · 排版并下载周末海报' :
                    assetProgress.stage === 'source' ? '数字资产取图 · 附一张可改字的猫咖海报' : '本机练习 · 第 ' + stepOf(assetProgress) + ' / 6 步'}</small>
                </span>
                <ArrowRight size={16}/>
              </a>
            )}
            {showRecovery && (
              <a className="rc-intro" href={recoveryPath}>
                <div className="rc-card" aria-hidden="true"><img src={scenes.spare} alt=""/><History size={38}/></div>
                <span>
                  <strong>{recovery?.title || recoveryTitle}</strong>
                  <small>{recovered==='done'?'已对照两版 · 试做选稿单':recovered==='current'?'留好副本，练习找回画布和节点':'本机练习 · 第 '+recoveryStep(recovered)+' / 6 步'}</small>
                </span>
                <b><ArrowRight size={16}/></b>
              </a>
            )}
            </div>}
            {showProject && (
              <a className="series-entrance" href="/academy/dusk-product-series">
                <img src="/learn/media/dusk.png" alt="" />
                <span>
                  <strong>{project?.title || '一张商品图，做一组电商物料'}</strong>
                  <small>主图、上新海报与店铺横幅 · 可换自己的图</small>
                </span>
                <b>
                  免登录实操
                  <ArrowRight size={16} />
                </b>
              </a>
            )}
            {showReview && (
              <a className="rv-entrance" href={reviewPath}>
                <img src="/learn/media/speaker-dinner.jpg" alt="" />
                <span>
                  <strong>{review?.title || reviewTitle}</strong>
                  <small>设计师与客户双视角 · 留言和改稿单</small>
                </span>
                <b>
                  <ArrowRight size={16} />
                </b>
              </a>
            )}
          </div>
        )}
        <Cards
          courses={items}
          quickStart={filter === '免登录实操' || filter === '创作入门'}
          history={library === '学习记录'}
        />
        {!items.length && !showProject && !showReview && !showWelcome && !showAssets && !showRecovery && (
          <div className="notice">
            {library === '我的收藏'
              ? '还没有收藏这类课程'
              : library === '学习记录'
                ? '这里会保留你在本机的跟练记录'
                : '这个分类还没有课程'}
            <button
              className="button main"
              onClick={() => {
                setFilter('全部');
                setScene('');
                setLibrary('课程目录');
              }}
            >
              查看全部课程
            </button>
          </div>
        )}
      </section>
    </>
  );
}
