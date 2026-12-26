import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronRight,
  CircleCheck,
  Clock3,
  Download,
  Layers3,
  Play,
  TicketCheck,
} from 'lucide-react';
import { type Article, type Course, progress, readLocal, writeLocal } from './data';
import { studyMedia } from './Journal';
import { WORDMARK_D_GOLD, WORDMARK_D_INK, WORDMARK_W } from './logoWordmark';
import './paths.css';

type Path = {
  slug: string;
  title: string;
  summary: string;
  cover: string;
  video?: string;
  level: string;
  lessons: { id: string; goal: string }[];
  task: string;
  checks: string[];
  preview?: boolean;
};

// Stages identify lessons by their stable main-site ID, independent of CMS article slugs.
export const paths: Path[] = [
  {
    slug: 'first-image',
    title: '给窗边的猫换一束光',
    summary: '从一句话开始，保留橘猫的姿势和窗台构图，做出午后与黄昏两种光线。',
    cover: '/learn/media/lesson01-i2i.jpg',
    level: '零基础',
    lessons: [
      { id: 'basics-image-i2i', goal: '给猫咖选一张木窗午后，接图换成傍晚，再排两张橱窗海报。' },
      { id: 'design-inpaint-refine', goal: '在窗边早餐图上试魔棒、框水瓶、补长影，查找残留亮斑。' },
      { id: 'design-color-hd', goal: '先给美术馆调色，核对亮部和暗面，再试算交稿的印刷宽度。' },
    ],
    task: '把两张猫照并排放在一起，让观众一眼看出时间的变化。',
    checks: ['两张图的猫、窗框和机位都能对上', '落日一侧的高光和阴影方向一致', '已经导出两张清晰的成品图'],
  },
  {
    slug: 'coffee-ad',
    title: '做一条 5 秒咖啡广告',
    summary: '用首尾帧控制镜头，给清晨的咖啡馆换上雨夜灯光，再配一句旁白。',
    cover: '/learn/media/lesson05-video-edit-poster.jpg',
    video: '/learn/media/lesson05-video-edit.mp4',
    level: '入门',
    lessons: [
      { id: 'basics-video-frames', goal: '从广角推近黑杯，核对五帧构图，取出尾帧接下一镜。' },
      { id: 'whatsnew-seedance-video-edit', goal: '用拉花示例练习换背景，再给自己的杯子镜头换上雨夜灯光。' },
      { id: 'basics-video-edit-audio', goal: '写一句能在 5 秒内读完的旁白，试听后合成到短片里。' },
    ],
    task: '为一家深夜营业的咖啡馆剪一条短片，让观众听完一句话就想进店。',
    checks: [
      '播放首尾两帧，杯子的形状保持稳定',
      '雨夜环境光自然地落在杯沿和桌面上',
      '从头播放导出的短片，听清人声，片尾至少留出半秒画面',
    ],
  },
  {
    slug: 'perfume-poster',
    title: '设计一张香水上新海报',
    summary: '挑出一张有质感的主图，分离商品和背景，排出能复用的品牌版式。',
    cover: '/learn/media/lesson11-poster.jpg',
    level: '入门',
    lessons: [
      { id: 'basics-prompt-models', goal: '按客户需求选出香水主图，分别打包照片和配套插画。' },
      { id: 'whatsnew-transparent-png', goal: '检查透明花朵装饰，换底色并放大查看花瓣边缘。' },
      { id: 'whatsnew-layer-split', goal: '从样例海报单独提取花朵，下载透明原件，留作香水海报的装饰。' },
      { id: 'whatsnew-image-editor', goal: '在分层样图上练习独立裁剪和调色，给标题留出空间。' },
      { id: 'design-poster-layout', goal: '保住木盖和瓶身，把四处文字排到侧面，再套到浅色底图。' },
    ],
    task: '为一款柑橘香水做上新海报，再替换一次文案，验证模板能复用。',
    checks: [
      '瓶身轮廓清楚，背景没有多余白边',
      '缩到手机宽度仍能看清产品和主标题',
      '已保存海报并用同一模板改出第二版',
    ],
  },
  {
    slug: 'speaker-pitch',
    title: '用 Agent 做一页音箱提案',
    summary: '把同一款音箱放进客厅和影棚，用两组场景与一句卖点讲清设计意图。',
    cover: '/learn/media/lesson03-result.jpg',
    level: '进阶',
    lessons: [
      { id: 'basics-multi-ref', goal: '分清产品图和场景图各自的作用，把音箱放进指定客厅。' },
      { id: 'design-image-layers', goal: '核对影棚样片，把大字移到音箱背后，交付分层稿。' },
      { id: 'whatsnew-agent-v2', goal: '给 Agent 写清任务、顺序和验收要求，逐项核对结果。' },
      { id: 'basics-inspire-agent', goal: '整理场景图和文案，在画布里演示你的商品提案。' },
    ],
    task: '把两张图排在同一页，给音箱写一句能用画面支持的卖点。',
    checks: [
      '两张图的音箱比例、颜色和细节一致',
      '客厅图体现使用场景，影棚图突出材质',
      '文案贴合画面，已经在演示模式预览',
    ],
  },
  {
    slug: 'product-design',
    title: '从草图到台灯配色方案',
    summary: '用线稿确定比例和透视，渲染材质，再给预置 3D 模型的零件单独改色。',
    cover: '/learn/media/lesson07-render.jpg',
    level: '进阶',
    lessons: [
      {
        id: 'design-sketch-board',
        goal: '在画板起稿，练习连线与材质描述。用线稿对照样片，下载一页材质提案。',
      },
      { id: 'whatsnew-toolbar-custom', goal: '精简图片工具栏，再从「更多」找回裁剪，给咖啡馆交一张方形封面。' },
      { id: 'whatsnew-3d-parts-recolor', goal: '拆开课程提供的 3D 台灯，在同一视角比较两种零件配色。' },
    ],
    task: '交付草图与样片的材质提案。再用预置的另一盏 3D 台灯，比较同一灯罩的两种颜色。',
    checks: [
      '草图与渲染图的透视和主要结构吻合',
      '只改变目标零件的颜色，保留其余部件',
      '两套方案使用同一视角，方便对照',
    ],
  },
];

// Keep the exported array stable for course navigation, search and local progress.
// The snapshot is never mutated, even when leaving an editorial preview.
const originalPaths = paths.slice();
const pathId = (v: unknown): v is string => typeof v === 'string' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(v);
const copyText = (v: unknown): v is string => typeof v === 'string' && !!v.trim();

export function hydratePaths(articles: Article[], review: boolean) {
  const active = new Map((review ? [] : originalPaths).map(p => [p.slug, p]));
  const order = new Map(originalPaths.map((p, index) => [p.slug, index]));
  for (const a of articles) {
    const r = a.readerData;
    if (a.section !== 'academy' || r?.kind !== 'path' || !(a.publishedAt || review)) continue;
    const slug = r.id;
    if (!pathId(slug) || !copyText(a.title) || !copyText(r.task) || !copyText(r.level)) continue;
    if (!Array.isArray(r.lessons) || !r.lessons.length || !r.lessons.every(
      (l: Path['lessons'][number]) => pathId(l?.id) && copyText(l.goal),
    )) continue;
    const lessons = r.lessons.map(({ id, goal }: Path['lessons'][number]) => ({ id, goal }));
    if (new Set(lessons.map((l: { id: string }) => l.id)).size !== lessons.length) continue;
    if (!Array.isArray(r.checks) || !r.checks.length || !r.checks.every(copyText)) continue;
    const cover = studyMedia(a.cover) || studyMedia(r.cover);
    if (!cover) continue;
    if (Number.isFinite(r.order)) order.set(slug, r.order);
    active.set(slug, {
      slug, title: a.title, summary: a.summary || '', level: r.level, cover,
      video: studyMedia(a.video) || studyMedia(r.video) || undefined,
      task: r.task, lessons, checks: [...r.checks], preview: !a.publishedAt,
    });
  }
  const rank = (p: Path) => order.get(p.slug) ?? Number.MAX_SAFE_INTEGER;
  paths.splice(0, paths.length, ...Array.from(active.values()).sort((a, b) => rank(a) - rank(b)));
}

type RecordState = { completed: string[]; checks: number[]; date: string };
const keyFor = (path: Path) => 'path.' + path.slug;
function readRecord(path: Path): RecordState {
  const data = readLocal<Partial<RecordState>>(keyFor(path), {});
  return {
    completed: Array.isArray(data.completed) ? data.completed : [],
    checks: Array.isArray(data.checks) ? data.checks : [],
    date: typeof data.date === 'string' ? data.date : '',
  };
}

function describe(path: Path, courses: Course[], record = readRecord(path)) {
  const stages = path.lessons.map((lesson) => {
    const course = courses.find((c) => c.id === lesson.id);
    const viewed = course ? progress(course).done.length : 0;
    const total = course?.lesson?.steps.length || 0;
    const read = total > 0 && viewed === total;
    const done = read || record.completed.includes(lesson.id);
    return { ...lesson, course, viewed, total, read, done };
  });
  const count = stages.filter((s) => s.done).length;
  const next = stages.find((s) => !s.done);
  const checks = path.checks.filter((_, i) => record.checks.includes(i)).length;
  const minutes = stages.reduce((sum, s) => sum + (parseInt(s.course?.duration || '', 10) || 0), 0);
  const percent = Math.floor(
    (100 *
      (stages.reduce((sum, s) => sum + (s.done ? 1 : s.total ? s.viewed / s.total : 0), 0) +
        checks / path.checks.length)) /
      (stages.length + 1),
  );
  return { stages, count, next, minutes, percent, checks, finished: !next && checks === path.checks.length };
}

const url = (path: Path) => '/paths/' + path.slug;
const lessonURL = (course: Course, path: Path) => course.href + '?practice=1&path=' + path.slug;

function Metrics({ path, minutes }: { path: Path; minutes: number }) {
  return (
    <div className="path-metrics">
      <span>{path.preview && '草稿预览 · '}{path.level}</span>
      <span>
        <Layers3 size={15} />
        {path.lessons.length} 节课
      </span>
      {minutes > 0 && (
        <span>
          <Clock3 size={15} />约 {minutes} 分钟
        </span>
      )}
    </div>
  );
}

function Overview({ courses }: { courses: Course[] }) {
  return (
    <>
      <header className="path-heading">
        <h1>学习路径</h1>
        <p>挑一件想完成的作品，跟着课程一步步做。下次回来，可以接着上次的进度继续。</p>
      </header>
      <div className="path-grid">
        {paths.map((path, index) => {
          const { minutes, percent, finished } = describe(path, courses);
          return (
            <a className="path-tile" href={url(path)} key={path.slug}>
              <div className="path-photo">
                <img src={path.cover} alt="" loading={index > 1 ? 'lazy' : 'eager'} />
                <span>
                  {path.video ? <Play size={14} fill="currentColor" /> : <Layers3 size={15} />}
                  {path.lessons.length} 节课 · 1 件作品
                </span>
                {percent > 0 && <progress max="100" value={percent} aria-label={path.title + '进度'} />}
              </div>
              <h2>
                {path.title}
                <ArrowRight size={21} />
              </h2>
              <p>{path.summary}</p>
              <div className="path-status">
                {path.preview && '草稿预览 · '}{path.level}
                {minutes > 0 && ' · 约 ' + minutes + ' 分钟'}
                {finished ? (
                  <strong>
                    <CircleCheck size={15} />
                    已完成
                  </strong>
                ) : percent > 0 ? (
                  <strong>已完成 {percent}%</strong>
                ) : null}
              </div>
            </a>
          );
        })}
      </div>
    </>
  );
}

function Card({ path, date }: { path: Path; date: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [name, setName] = useState('');
  const [error, fail] = useState(false);
  useEffect(() => {
    const ctx = canvas.current?.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#111318';
    ctx.fillRect(0, 0, 1080, 680);
    ctx.save();
    ctx.translate(1000, 360);
    for (let i = 0; i < 39; i++) {
      ctx.rotate(0.055);
      ctx.beginPath();
      ctx.ellipse(0, 0, 290, 125, 0, 0, 2 * Math.PI);
      ctx.strokeStyle = 'rgba(216,224,239,' + (0.18 + 0.012 * i) + ')';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    ctx.restore();
    ctx.save();
    ctx.translate(66, 64);
    ctx.scale(160 / WORDMARK_W, 160 / WORDMARK_W);
    ctx.fillStyle = '#ffffff';
    ctx.fill(new Path2D(WORDMARK_D_INK));
    ctx.fillStyle = '#d2b784';
    ctx.fill(new Path2D(WORDMARK_D_GOLD));
    ctx.restore();
    const label = (value: string, size: number, y: number, color = '#fff', weight = 500) => {
      ctx.font = weight + ' ' + size + 'px -apple-system,"PingFang SC","Microsoft Yahei",sans-serif';
      ctx.fillStyle = color;
      ctx.fillText(value, 66, y, 640);
    };
    label('学习纪念卡', 31, 224, '#d2b784');
    label(path.title, 56, 318, '#fff', 650);
    label((name.trim() || '我') + ' 完成了 ' + path.lessons.length + ' 节课程和 1 件作品', 32, 426);
    label('本机学习记录    /    ' + date, 25, 606, '#c7cbd5');
  }, [path, date, name]);
  function save() {
    canvas.current?.toBlob((blob) => {
      if (!blob) {
        fail(true);
        return;
      }
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = '灵感图谱-' + path.title + '-学习纪念卡.png';
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 30000);
    }, 'image/png');
  }
  return (
    <div className="path-card">
      <h3>
        <TicketCheck size={20} />
        我的学习纪念卡
      </h3>
      <canvas
        ref={canvas}
        width={1080}
        height={680}
        role="img"
        aria-label={path.title + '学习纪念卡，完成于' + date}
      />
      <input
        aria-label="纪念卡署名"
        placeholder="写下昵称（选填）"
        maxLength={12}
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
      <button className="button main" onClick={save}>
        <Download size={17} />
        保存纪念卡
      </button>
      {error && <p role="alert">暂时无法保存，请尝试截图。</p>}
    </div>
  );
}

function toggle<T>(list: T[], id: T) {
  return list.includes(id) ? list.filter((x) => x !== id) : [...list, id];
}

function Detail({ path, courses }: { path: Path; courses: Course[] }) {
  const [record, setRecord] = useState(() => readRecord(path));
  const { stages, count, next, minutes, percent, checks, finished } = describe(path, courses, record);
  useEffect(() => {
    document.title = path.title + ' · 灵感图谱';
    if (location.hash === '#path-project') document.getElementById('path-project')?.scrollIntoView();
    const reload = () => setRecord(readRecord(path));
    window.addEventListener('storage', reload);
    window.addEventListener('pageshow', reload);
    return () => {
      window.removeEventListener('storage', reload);
      window.removeEventListener('pageshow', reload);
    };
  }, [path]);
  const today = new Date().toLocaleDateString('zh-CN', { year: 'numeric', month: '2-digit', day: '2-digit' });
  useEffect(() => {
    if (finished && !record.date) {
      const dated = { ...record, date: today };
      writeLocal(keyFor(path), dated);
      setRecord(dated);
    }
  }, [finished, path, record, today]);
  function update(patch: Partial<RecordState>) {
    const updated = { ...record, ...patch, date: '' };
    writeLocal(keyFor(path), updated);
    setRecord(updated);
  }
  const target = next?.course ? lessonURL(next.course, path) : next ? '#path-lessons' : '#path-project';
  return (
    <article className="path-detail">
      <a className="path-back" href="/paths">
        <ArrowLeft size={16} />
        全部学习路径
      </a>
      <header className="path-intro">
        <div>
          <Metrics path={path} minutes={minutes} />
          <h1>{path.title}</h1>
          <p>{path.summary}</p>
          <a className="button main" href={target}>
            {finished
              ? '查看纪念卡'
              : !next
                ? '完成作品任务'
                : !next.course
                  ? '查看课程安排'
                  : percent > 0
                    ? '继续学习'
                    : '开始第一节'}
            <ArrowRight size={17} />
          </a>
        </div>
        {path.video ? (
          <video
            controls
            playsInline
            preload="metadata"
            src={path.video}
            poster={path.cover}
            aria-label={path.title + '效果示例'}
          />
        ) : (
          <img src={path.cover} alt={path.title + '效果示例'} />
        )}
      </header>
      <div className="path-work">
        <section id="path-lessons">
          <h2>
            课程安排{' '}
            <span>
              已完成 {count} / {stages.length} 节
            </span>
          </h2>
          <p>读完全部步骤会自动标记。已经独立做完的课，也可以自己勾选。</p>
          <ol>
            {stages.map((stage, i) => {
              const { course, done, read, id, goal, viewed, total } = stage;
              return (
                <li key={id}>
                  <label className="path-check">
                    <input
                      type="checkbox"
                      aria-label={'第 ' + (i + 1) + ' 节已完成'}
                      checked={done}
                      disabled={read || !course}
                      onChange={() => update({ completed: toggle(record.completed, id) })}
                    />
                    <span>{done ? <Check size={17} /> : i + 1}</span>
                  </label>
                  {course ? (
                    <a className="path-stage" href={lessonURL(course, path)}>
                      <img src={course.cover} alt="" />
                      <div>
                        <h3>{course.title}</h3>
                        <p>{goal}</p>
                        <small>
                          {course.duration} ·{' '}
                          {done
                            ? read
                              ? '已读完'
                              : '已练习'
                            : viewed
                              ? viewed + ' / ' + total + ' 步'
                              : total + ' 步'}
                        </small>
                      </div>
                      <ChevronRight size={18} />
                    </a>
                  ) : (
                    <div className="path-unavailable">
                      <p>{goal}</p>
                      <small>课程暂时无法加载，请稍后刷新重试。</small>
                    </div>
                  )}
                </li>
              );
            })}
          </ol>
        </section>
        <aside className="path-project" id="path-project">
          <h2>
            作品任务{' '}
            <span>
              {checks} / {path.checks.length}
            </span>
          </h2>
          <p>{path.task}</p>
          {path.checks.map((item, i) => (
            <label key={item}>
              <input
                type="checkbox"
                checked={record.checks.includes(i)}
                onChange={() => update({ checks: toggle(record.checks, i) })}
              />
              {item}
            </label>
          ))}
          <div className="path-completion" aria-live="polite">
            <progress aria-label="学习路径进度" value={percent} max={100} />
            <p>总进度 {percent}% · 学习记录仅保存在此浏览器</p>
          </div>
          {finished ? (
            <Card path={path} date={record.date || today} />
          ) : (
            <p className="path-promise">完成课程和作品自检后，可保存个人学习纪念卡。</p>
          )}
        </aside>
      </div>
    </article>
  );
}

export function Paths({ courses, slug }: { courses: Course[]; slug?: string }) {
  const [, refresh] = useState(0);
  useEffect(() => {
    if (slug) return;
    const sync = () => refresh((v) => v + 1);
    window.addEventListener('storage', sync);
    window.addEventListener('pageshow', sync);
    return () => {
      window.removeEventListener('storage', sync);
      window.removeEventListener('pageshow', sync);
    };
  }, [slug]);
  if (!slug) return <Overview courses={courses} />;
  const path = paths.find((path) => path.slug === slug);
  if (!path)
    return (
      <div className="notice">
        暂时找不到这条学习路径。
        <a href="/paths" className="button main">
          查看全部路径
        </a>
      </div>
    );
  return <Detail key={path.slug} path={path} courses={courses} />;
}

export function PathLink({ course, courses = [] }: { course: Course; courses?: Course[] }) {
  const slug = new URLSearchParams(location.search).get('path');
  const path = paths.find((path) => path.slug === slug);
  if (!path) return null;
  const index = path.lessons.findIndex((lesson) => lesson.id === course.id);
  if (index < 0) return null;
  const next = path.lessons[index + 1];
  const target = next && courses.find((c) => c.id === next.id);
  return (
    <nav className="path-link" aria-label="当前学习路径">
      <a href={url(path)}>
        <ArrowLeft size={16} />
        {path.title} · 第 {index + 1} / {path.lessons.length} 节
      </a>
      <a
        className="button subtle"
        href={
          next
            ? target
              ? lessonURL(target, path)
              : '/academy/course-' + next.id + '?practice=1&path=' + path.slug
            : url(path) + '#path-project'
        }
      >
        {next ? '下一节' : '完成作品任务'}
        <ArrowRight size={16} />
      </a>
    </nav>
  );
}
