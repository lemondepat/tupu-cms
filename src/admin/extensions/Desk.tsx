import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Page, getAdminUserId, useAuth, useFetchClient, useRBAC } from '@strapi/strapi/admin';
import {
  ArrowUpRight,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  Lightbulb,
  Plus,
  RotateCw,
  Search,
} from 'lucide-react';
import {
  articleRead,
  articleCreate,
  articlesURL,
  collectDesk,
  readableFields,
  lessons,
  type ArticlePage,
  type Desk,
  type Row,
  type Name,
} from './editorial';
import { zhHans } from './zh-Hans';
import { ideaFor } from './lessonIdeas';
import { pitches, sampleSize, sampleTime, interest } from './templateTopics';
import './desk.css';

const permissions = [articleRead, articleCreate];
const views = ['review', 'notes', 'gaps', 'all'] as const;
type View = (typeof views)[number];
const sections = ['academy', 'cases', 'prompts', 'updates', 'blog', 'help', 'faq'] as const;
const labels = { draft: '草稿', modified: '发布后有修改', published: '已发布' };
const topic = (key: string) =>
  sections.some(s => s === key) ? zhHans[key as keyof typeof zhHans] : '未显示栏目';
const edit = (row: Row) => articlesURL + '/' + encodeURIComponent(row.id);
const byPriority = (a: Row, b: Row) =>
  Number(b.notes[0]?.state === 'check') - Number(a.notes[0]?.state === 'check');
const perPage = 8;

function ReviewWidget({ desk }: { desk: Desk }) {
  const shown = desk.review.slice().sort(byPriority).slice(0, 3);
  return (
    <section aria-label="待审速览" className="td-quick">
      <p>
        最近更新的 {desk.rows.length} 篇中有 <strong>{desk.review.length}</strong> 篇草稿或修改待审
      </p>
      {shown.map(row => (
        <Link className="td-quick-row" key={row.id} to={edit(row)}>
          <span>
            {row.label}
            <small>{row.notes[0]?.text || '打开稿件，人工预览'}</small>
          </span>
          <small>{labels[row.status]}</small>
          <ChevronRight size={15} aria-hidden="true" />
        </Link>
      ))}
      {!shown.length && <p>最近的稿件没有待审修改。</p>}
      <Link to="/editorial?view=gaps" className="td-quick-next">
        查看还缺教程的主站课程 <ChevronRight size={14} aria-hidden="true" />
      </Link>
    </section>
  );
}

function ArticleItem({ row }: { row: Row }) {
  const lesson = lessons.find(l => l.path === row.path);
  const updated = Date.parse(row.updatedAt);
  return (
    <article className="td-card">
      <div className="td-card-content">
        <div className="td-meta">
          <span className="td-status">{labels[row.status]}</span>
          <span>{topic(row.section)}</span>
          {Number.isFinite(updated) && <span>{new Date(updated).toLocaleDateString('zh-CN')} 更新</span>}
        </div>
        <h2>
          <Link to={edit(row)}>{row.label}</Link>
        </h2>
        {lesson && <p className="td-course-name">{lesson.title}</p>}
        {row.notes.length > 0 && (
          <details>
            <summary data-attention={row.notes[0].state === 'check'}>
              {row.notes[0].state === 'check' ? <CircleAlert size={15} /> : <Lightbulb size={15} />}
              {row.notes[0].text} <span>查看 {row.notes.length} 项</span>
            </summary>
            <ul>
              {row.notes.map(note => (
                <li key={note.text}>
                  {note.state === 'check' ? '请核对 · ' : ''}
                  {note.text}
                </li>
              ))}
            </ul>
          </details>
        )}
      </div>
      <Link to={edit(row)} className="td-button" aria-label={'打开稿件 ' + row.label}>
        打开稿件 <ChevronRight size={15} />
      </Link>
    </article>
  );
}

type Coverage = NonNullable<Desk['coverage']>[number];

function TopicShelf({ coverage, focus }: { coverage: Desk['coverage']; focus: (lesson: Coverage) => void }) {
  const [params, setParams] = useSearchParams();
  const expanded = params.get('ideas') === '1';
  function toggle() {
    const next = new URLSearchParams(params);
    if (expanded) next.delete('ideas');
    else next.set('ideas', '1');
    setParams(next, { replace: true });
  }
  return (
    <section className="td-pitches" aria-label="运营选题">
      <button
        className="td-pitch-toggle"
        type="button"
        aria-expanded={expanded}
        aria-controls="tupu-pitches"
        onClick={toggle}
      >
        <Lightbulb size={16} /> 从公开模板找选题 <small>{pitches.length} 个练习方向</small>
        <ChevronDown size={16} />
      </button>
      <div id="tupu-pitches" hidden={!expanded}>
        <p>
          样本采于 {sampleTime}（北京时间），共 {sampleSize} 个公开模板。下方比例按输入和输出配置统计。
        </p>
        <p>
          截至 {interest.time}，{interest.starredTemplates} 个模板有收藏，共 {interest.total} 次。电商模板占{' '}
          {interest.ecommerce} 次，多输出模板占 {interest.multiOut}{' '}
          次，两组有重叠。样本较小，收藏数无法反映独立人数、使用次数或成交量。优先试做电商套图，再观察读者能否独立导出。
        </p>
        <div className="td-pitch-list">
          {pitches.map(pitch => {
            const course = pitch.lessonId && coverage?.find(c => c.path.endsWith('/' + pitch.lessonId));
            return (
              <article key={pitch.href}>
                <div>
                  <strong>
                    {pitch.count} / {pitch.total}
                  </strong>{' '}
                  {pitch.observation}
                </div>
                <h2>{pitch.question}</h2>
                <p>{pitch.exercise}</p>
                <div className="td-actions">
                  <a href={pitch.href} target="_blank" rel="noopener noreferrer">
                    {pitch.action} <ArrowUpRight size={14} />
                  </a>
                  {course && (
                    <button type="button" onClick={() => focus(course)}>
                      {course.hasGuide ? '查看关联稿件' : '查看课程缺口'} <ChevronRight size={14} />
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function CourseItem({ lesson, canCreate }: { lesson: Coverage; canCreate: boolean }) {
  const { group, path, title, related, hasGuide, stepCount } = lesson;
  return (
    <article className="td-card">
      <div className="td-card-content">
        <div className="td-meta">
          <span className="td-status">{hasGuide ? '已有教程' : '缺配套教程'}</span>
          <span>{group}</span>
          <span>{stepCount} 步</span>
          <a href={'https://tupu.design' + path} target="_blank" rel="noopener noreferrer">
            主站跟练 <ArrowUpRight size={14} />
          </a>
        </div>
        <h2>{title}</h2>
        {!hasGuide && <p>建议选题 · {ideaFor(path)}</p>}
        {related.length > 0 && (
          <div className="td-related">
            {related.map(row => (
              <Link to={edit(row)} key={row.id}>
                {topic(row.section)} · {row.label}（{labels[row.status]}）
              </Link>
            ))}
          </div>
        )}
      </div>
      {!hasGuide && canCreate && (
        <Link
          to={articlesURL + '/create'}
          state={{ tupuLesson: path }}
          className="td-button"
          aria-label={'起草教程 ' + title}
        >
          <Plus size={15} /> 起草教程
        </Link>
      )}
    </article>
  );
}

function Results({ items, reset, children }: { items: number; reset: () => void; children: ReactNode }) {
  if (!items)
    return (
      <div className="td-empty">
        没有符合条件的内容
        <button type="button" className="td-button" onClick={reset}>
          重置筛选
        </button>
      </div>
    );
  return <>{children}</>;
}

function Overview({ desk, canCreate, reload }: { desk: Desk; canCreate: boolean; reload: () => void }) {
  const [params, setParams] = useSearchParams();
  const view = views.find(v => v === params.get('view')) ?? 'review';
  const isCourses = view === 'gaps';
  const [query, search] = useState('');
  const [filter, select] = useState('');
  const [include, setInclude] = useState(false);
  const [current, setPage] = useState(1);
  const noted = desk.rows.filter(r => r.notes.length > 0);
  const modules = [
    { key: 'review', label: '待审稿件', amount: desk.review.length },
    { key: 'notes', label: '检查建议', amount: noted.length },
    { key: 'gaps', label: '课程缺口', amount: desk.coverage?.filter(l => !l.hasGuide).length ?? '—' },
    { key: 'all', label: '全部稿件', amount: desk.rows.length },
  ] as const;
  const list = view === 'review' ? desk.review : view === 'notes' ? noted : desk.rows;
  const key = query.toLocaleLowerCase().trim();
  const match = (value: string) => value.toLocaleLowerCase().includes(key);
  const rows = list.filter(
    row =>
      (!filter || row.section === filter) &&
      (!include || view !== 'notes' || row.notes.some(note => note.state === 'check')) &&
      match(
        [row.label, lessons.find(l => l.path === row.path)?.title, ...row.notes.map(n => n.text)].join(' '),
      ),
  );
  if (view !== 'all') rows.sort(byPriority);
  const courses =
    desk.coverage
      ?.filter(
        course =>
          (include || !course.hasGuide) &&
          (!filter || course.group === filter) &&
          match([course.title, ideaFor(course.path), ...course.related.map(r => r.label)].join(' ')),
      )
      .sort((a, b) => Number(a.hasGuide) - Number(b.hasGuide) || b.related.length - a.related.length) ?? [];
  const count = isCourses ? courses.length : rows.length;
  const pages = Math.max(1, Math.ceil(count / perPage));
  const page = Math.min(current, pages);
  const start = (page - 1) * perPage;
  const options = isCourses
    ? [...new Set(lessons.map(l => l.group))]
    : sections.filter(s => desk.rows.some(row => row.section === s));
  const reset = () => {
    search('');
    select('');
    setInclude(false);
    setPage(1);
  };
  function switchView(next: View) {
    reset();
    setParams({ view: next }, { replace: true });
  }
  return (
    <>
      <header className="td-top">
        <div>
          <h1>内容工作台</h1>
          <p>待审包含草稿和发布后有修改的文章。仅统计当前账号可见的最新稿件。</p>
        </div>
        <div className="td-actions">
          <button className="td-button" type="button" onClick={reload}>
            <RotateCw size={15} /> 刷新
          </button>
          {canCreate && (
            <Link className="td-button td-primary" to={articlesURL + '/create'}>
              <Plus size={16} /> 新建文章
            </Link>
          )}
        </div>
      </header>
      <div className="td-modules" role="group" aria-label="工作台视图">
        {modules.map(item => (
          <button
            type="button"
            key={item.key}
            aria-pressed={item.key === view}
            aria-label={item.label}
            onClick={() => switchView(item.key)}
          >
            {item.label}
            <b>{item.amount}</b>
          </button>
        ))}
      </div>
      <TopicShelf
        coverage={desk.coverage}
        focus={course => {
          switchView('gaps');
          setInclude(course.hasGuide);
          search(course.title);
        }}
      />
      {isCourses && !desk.coverage ? (
        <p role="status">部分稿件未显示栏目或课程字段，暂时无法判断课程覆盖情况。</p>
      ) : (
        <section className="td-surface">
          <div className="td-tools">
            <label className="td-find">
              <Search size={17} aria-hidden="true" />
              <input
                type="search"
                value={query}
                aria-label="搜索工作台"
                placeholder={isCourses ? '课程、选题或关联稿件' : '标题、课程或检查建议'}
                onChange={e => {
                  search(e.target.value);
                  setPage(1);
                }}
              />
            </label>
            <select
              value={filter}
              aria-label={isCourses ? '筛选系列' : '筛选栏目'}
              onChange={e => {
                select(e.target.value);
                setPage(1);
              }}
            >
              <option value="">{isCourses ? '全部系列' : '全部栏目'}</option>
              {options.map(option => (
                <option value={option} key={option}>
                  {isCourses ? option : topic(option)}
                </option>
              ))}
            </select>
            {(isCourses || view === 'notes') && (
              <label className="td-toggle">
                <input
                  type="checkbox"
                  checked={include}
                  onChange={e => {
                    setInclude(e.target.checked);
                    setPage(1);
                  }}
                />
                {isCourses ? '显示已有教程的课程' : '只看需核对的稿件'}
              </label>
            )}
            <span role="status">
              共 {count} {isCourses ? '节课' : '篇'}
            </span>
          </div>
          {isCourses && (
            <p>课程缺口指未关联「教程学院」稿件的主站课程。前台内置示例单独维护，起草前请核对现有内容。</p>
          )}
          {view === 'notes' && <p>先列出需要核对的项目。补充建议可留空，发布前请人工预览并验证效果。</p>}
          <Results items={count} reset={reset}>
            {isCourses
              ? courses
                  .slice(start, start + perPage)
                  .map(lesson => <CourseItem key={lesson.path} lesson={lesson} canCreate={canCreate} />)
              : rows.slice(start, start + perPage).map(row => <ArticleItem key={row.id} row={row} />)}
            {pages > 1 && (
              <div className="td-pager">
                <button
                  className="td-button"
                  type="button"
                  disabled={page === 1}
                  onClick={() => setPage(page - 1)}
                >
                  <ChevronLeft size={15} />
                  上一页
                </button>
                <span>
                  {page} / {pages}
                </span>
                <button
                  className="td-button"
                  type="button"
                  disabled={page === pages}
                  onClick={() => setPage(page + 1)}
                >
                  下一页
                  <ChevronRight size={15} />
                </button>
              </div>
            )}
          </Results>
        </section>
      )}
    </>
  );
}

function LoadDesk({
  compact,
  allowed,
  canCreate,
}: {
  compact: boolean;
  allowed: Set<Name>;
  canCreate: boolean;
}) {
  const { get } = useFetchClient();
  const [result, setResult] = useState<Desk | 'error'>();
  const [attempt, refresh] = useState(0);
  function retry() {
    setResult(undefined);
    refresh(n => n + 1);
  }
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    const fetchPage = async (page: number) => {
      const { data } = await get<ArticlePage>(articlesURL, {
        params: { status: 'draft', page, pageSize: compact ? 25 : 50, sort: ['updatedAt:desc', 'id:desc'] },
        signal,
      });
      return data;
    };
    collectDesk(fetchPage, allowed, compact)
      .then(value => {
        if (!signal.aborted) setResult(value);
      })
      .catch(() => {
        if (!signal.aborted) setResult('error');
      });
    return () => controller.abort();
  }, [get, allowed, compact, attempt]);
  if (!result) return <p role="status">正在读取可见稿件…</p>;
  if (result === 'error')
    return (
      <div role="alert" className="td-empty">
        未能读取完整稿件，请检查连接和文章读取权限。
        <button className="td-button" type="button" onClick={retry}>
          重新加载
        </button>
      </div>
    );
  return compact ? (
    <ReviewWidget desk={result} />
  ) : (
    <Overview desk={result} canCreate={canCreate} reload={retry} />
  );
}

function DeskRoot({ compact = false }: { compact?: boolean }) {
  const auth = useRBAC(permissions);
  const id = useAuth('ContentDesk', state => getAdminUserId(state.user));
  const fetching = useAuth('ContentDesk', state => state.isFetchingPermissions);
  const grants = useAuth('ContentDesk', state => state.permissions);
  const allowed = useMemo(() => readableFields(grants), [grants]);
  if (auth.isLoading || fetching) return <p role="status">正在核对权限…</p>;
  if (auth.error || id == null || !auth.allowedActions.canRead || allowed.size === 0) {
    return compact ? <p>无法读取文章，请核对当前账号的权限。</p> : <Page.NoPermissions />;
  }
  return (
    <div className={compact ? 'tupu-desk' : 'tupu-desk td-full'}>
      <LoadDesk
        key={JSON.stringify([id, ...allowed])}
        compact={compact}
        allowed={allowed}
        canCreate={auth.allowedActions.canCreate}
      />
    </div>
  );
}

export function DeskWidget() {
  return <DeskRoot compact />;
}

export default function EditorialDesk() {
  return (
    <Page.Main>
      <Page.Title>内容工作台</Page.Title>
      <DeskRoot />
    </Page.Main>
  );
}
