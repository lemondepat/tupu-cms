import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Page, getAdminUserId, useAuth, useFetchClient, useRBAC } from '@strapi/strapi/admin';
import {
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
  type ArticlePage,
  type Desk,
  type Row,
  type Name,
} from './editorial';
import { zhHans } from './zh-Hans';
import './desk.css';

const permissions = [articleRead, articleCreate];
const views = ['all', 'drafts', 'published', 'notes'] as const;
type View = (typeof views)[number];
const sections = ['academy', 'paths', 'cases', 'prompts', 'updates', 'blog', 'help', 'faq'] as const;
const labels = { draft: '草稿', modified: '发布后有修改', published: '已发布' };
const topic = (key: string) =>
  sections.some(s => s === key) ? zhHans[key as keyof typeof zhHans] : '未显示栏目';
const edit = (row: Row) => articlesURL + '/' + encodeURIComponent(row.id);
const byPriority = (a: Row, b: Row) =>
  Number(b.notes[0]?.state === 'check') - Number(a.notes[0]?.state === 'check');
const perPage = 8;

function DraftWidget({ desk }: { desk: Desk }) {
  const shown = desk.review.slice().sort(byPriority).slice(0, 3);
  return (
    <section aria-label="草稿速览" className="td-quick">
      <p>
        最近更新的 {desk.rows.length} 篇中有 <strong>{desk.review.length}</strong> 篇未发布或有修改
      </p>
      {shown.map(row => (
        <Link className="td-quick-row" key={row.id} to={edit(row)}>
          <span>
            {row.label}
            <small>{row.notes[0]?.text || '继续编辑'}</small>
          </span>
          <small>{labels[row.status]}</small>
          <ChevronRight size={15} aria-hidden="true" />
        </Link>
      ))}
      {!shown.length && <p>暂无未发布的修改。</p>}
      <Link to="/editorial" className="td-quick-next">
        打开内容工作台 <ChevronRight size={14} aria-hidden="true" />
      </Link>
    </section>
  );
}

function ArticleItem({ row }: { row: Row }) {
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
  const view = views.find(v => v === params.get('view')) ?? 'all';
  const [query, search] = useState('');
  const [filter, select] = useState('');
  const [include, setInclude] = useState(false);
  const [current, setPage] = useState(1);
  const noted = desk.rows.filter(r => r.notes.length > 0);
  const published = desk.rows.filter(r => r.status === 'published');
  const modules = [
    { key: 'all', label: '全部稿件', items: desk.rows },
    { key: 'drafts', label: '草稿与修改', items: desk.review },
    { key: 'published', label: '已发布', items: published },
    { key: 'notes', label: '检查建议', items: noted },
  ] as const;
  const list = modules.find(item => item.key === view)!.items;
  const key = query.toLocaleLowerCase().trim();
  const match = (value: string) => value.toLocaleLowerCase().includes(key);
  const rows = list.filter(
    row =>
      (!filter || row.section === filter) &&
      (!include || view !== 'notes' || row.notes.some(note => note.state === 'check')) &&
      match([row.label, topic(row.section), ...row.notes.map(n => n.text)].join(' ')),
  );
  if (view !== 'all') rows.sort(byPriority);
  const count = rows.length;
  const pages = Math.max(1, Math.ceil(count / perPage));
  const page = Math.min(current, pages);
  const start = (page - 1) * perPage;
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
          <p>仅显示当前账号可见的稿件。已发布后又修改的文章归入「草稿与修改」。</p>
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
            <b>{item.items.length}</b>
          </button>
        ))}
      </div>
      {desk.total === 0 ? (
        <section className="td-surface td-empty">
          <p>{canCreate ? '还没有文章。点击「新建文章」撰写第一篇草稿。' : '暂无可见的文章。'}</p>
        </section>
      ) : (
        <section className="td-surface">
          <div className="td-tools">
            <label className="td-find">
              <Search size={17} aria-hidden="true" />
              <input
                type="search"
                value={query}
                aria-label="搜索工作台"
                placeholder="标题、栏目或检查建议"
                onChange={e => {
                  search(e.target.value);
                  setPage(1);
                }}
              />
            </label>
            <select
              value={filter}
              aria-label="筛选栏目"
              onChange={e => {
                select(e.target.value);
                setPage(1);
              }}
            >
              <option value="">全部栏目</option>
              {sections.map(option => (
                <option value={option} key={option}>
                  {topic(option)}
                </option>
              ))}
            </select>
            {view === 'notes' && (
              <label className="td-toggle">
                <input
                  type="checkbox"
                  checked={include}
                  onChange={e => {
                    setInclude(e.target.checked);
                    setPage(1);
                  }}
                />
                只看需核对的稿件
              </label>
            )}
            <span role="status">
              共 {count} 篇
            </span>
          </div>
          {view === 'notes' && <p>需要核对的项目排在前面，建议项可留空。</p>}
          <Results items={count} reset={reset}>
            {rows.slice(start, start + perPage).map(row => <ArticleItem key={row.id} row={row} />)}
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
    <DraftWidget desk={result} />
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
