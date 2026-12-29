import { useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, ArrowUpRight, Plus } from 'lucide-react';
import { appHref, field, matches, sections, type Article, type Portal, type Section } from './data';
import { BOAT_MARK } from './logoWordmark';
import { Learning, Prompt } from './Learning';

type Props = { portal: Portal; section: Section };
const labels = {
  academy: '课程', paths: '学习路径', cases: '案例', prompts: '提示词',
  updates: '产品动态', blog: '文章', help: '操作指南', faq: '常见问题',
};
function Empty({ section }: { section: Section }) {
  return (
    <div className="empty">
      <svg viewBox="0 0 304 109" className="sea" aria-hidden="true">
        <g transform="translate(131.5 18) scale(.44)">
          <path d={BOAT_MARK.sun} fill="var(--logo-sun)" />
          <path d={BOAT_MARK.sail} fill="var(--logo-sail)" />
          <path d={BOAT_MARK.hull} fill="var(--logo-ink)" />
        </g>
        <path d="M2 60h103m9 0h14m48 0h34m8 0h84M72 73h41m63 0h10m8 0h36M130 85h44M143 95h18"
          fill="none" stroke="var(--ink)" strokeWidth="1" strokeLinecap="round" opacity=".22" />
      </svg>
      <h2>暂无{labels[section.key]}</h2>
    </div>
  );
}

function pathOrder(a: Article) {
  const order = a.readerData?.order;
  return typeof order === 'number' ? order : Infinity;
}

export function Library({ portal, section }: Props) {
  const params = new URLSearchParams(location.search);
  const [query, search] = useState(params.get('q') || '');
  const [group, choose] = useState('');
  const learning = section.key === 'academy' || section.key === 'paths';
  const support = section.key === 'help' || section.key === 'faq';
  const articles = portal.articles.filter(a => a.section === section.key);
  if (section.key === 'paths') articles.sort((a,b) => pathOrder(a) - pathOrder(b));
  const topic = params.get('topic');
  const focused = articles.find(a => a.slug === topic);
  const groups = Array.from(new Set(articles.map(a => a.group).filter(Boolean)));
  const visible = articles.filter(a => (!group || group === a.group) && matches(a, query));
  if (focused) visible.sort((a,b) => Number(b === focused) - Number(a === focused));
  return (
    <>
      <div className="section-head">
        <h1>{section.title}</h1>
        {articles.length > 0 && <input type="search" placeholder={'搜索' + labels[section.key]}
          aria-label={'搜索' + labels[section.key]} value={query} onChange={e => search(e.currentTarget.value)} />}
      </div>
      {learning && (
        <nav className="library-tabs" aria-label="学院内容">
          {sections.filter(s => s.key === 'academy' || s.key === 'paths').map(s => (
            <a key={s.key} href={s.path} aria-current={s === section ? 'page' : undefined}>
              {s.key === 'academy' ? '全部课程' : s.title}
            </a>
          ))}
        </nav>
      )}
      {support && (
        <nav className="library-tabs" aria-label="帮助内容">
          {sections.filter(s => s.key === 'help' || s.key === 'faq').map(s => (
            <a key={s.key} href={s.path} aria-current={s === section ? 'page' : undefined}>
              {s.key === 'help' ? '操作指南' : s.title}
            </a>
          ))}
        </nav>
      )}
      {groups.length > 1 && <nav className="pills" aria-label="分类">
        {['', ...groups].map(name => (
          <button key={name} onClick={() => choose(name)} aria-pressed={group === name}>{name || '全部'}</button>
        ))}
      </nav>}
      {!articles.length ? <Empty section={section} /> : !visible.length ? (
        <div className="notice">没有匹配的内容
          <button className="button subtle" onClick={() => { search(''); choose(''); }}>清除筛选</button>
        </div>
      ) : support ? (
        <div className="library-results">
          {visible.map(a => (
            <details key={a.slug} open={focused === a || undefined}>
              <summary>{a.title}<Plus size={18} /></summary>
              {a.summary && !a.bodyText?.startsWith(a.summary) && <p>{a.summary}</p>}
              <Body article={a} inline />
              <a href={a.href} className="more">阅读全文 <ArrowRight size={14} /></a>
              <Related article={a} portal={portal} />
            </details>
          ))}
        </div>
      ) : (
        <div className="cards">{visible.map(a => (
          <a key={a.slug} className="card" href={a.href}>
            {a.cover && <img src={a.cover} loading="lazy" alt="" />}
            <Metadata article={a} />
            <h2>{a.title}</h2>
            {a.summary && <p>{a.summary}</p>}
          </a>
        ))}</div>
      )}
    </>
  );
}

function Metadata({ article: a }: { article: Article }) {
  const data = a.readerData;
  const fields = [a.group, a.difficulty || field(data?.level), field(data?.durationLabel)];
  if (a.section === 'updates' || a.section === 'blog') {
    fields.push(field(data?.version), field(data?.date) || new Date(a.publishedAt).toLocaleDateString('zh-CN'));
  }
  const value = fields.filter(Boolean).join(' · ');
  return value ? <div className="meta">{value}</div> : null;
}

function Body({ article, inline = false }: { article: Article; inline?: boolean }) {
  // Only the reader API's rendered Markdown is accepted as HTML.
  const html = article.bodyHtml || '';
  return <div className="prose" dangerouslySetInnerHTML={{
    __html: inline ? html.replace(/<h2 id="step-\d+">/g, '<h2>') : html,
  }} />;
}

function Related({ article, portal }: { article: Article; portal: Portal }) {
  const data = article.readerData;
  const items = portal.articles.filter(a => a !== article && (
    article.relatedSlugs?.includes(a.slug) ||
    (a.slug === data?.relatedId && ((article.section === 'faq' && a.section === 'help') ||
      (article.section === 'help' && a.section === 'faq'))) ||
    (a.section === 'academy' && a.slug === data?.lessonId)
  ));
  return items.length ? <nav className="related" aria-label="相关内容">
    {items.map(a => (
      <a key={a.href} href={a.href}>
        <span>{labels[a.section]}</span>{a.title}<ArrowRight size={16} />
      </a>
    ))}
  </nav> : null;
}

export function Reading({ article: a, section, portal }: Props & { article: Article }) {
  const video = useRef<HTMLVideoElement>(null);
  return <article className="reading">
    <a className="back" href={section.path}><ArrowLeft size={16} />{section.title}</a>
    <header className="reader-head">
      <Metadata article={a} />
      <h1>{a.title}</h1>
      {a.summary && <p>{a.summary}</p>}
    </header>
    {a.video ? (
      <>
        <video controls ref={video} src={a.video} poster={a.cover || undefined} preload="metadata" playsInline />
        {!!a.chapters?.length && <div className="chapters">
          {a.chapters.map(({ title, seconds }, i) => (
            <button key={i} onClick={() => {
              if (video.current) {
                video.current.currentTime = seconds;
                void video.current.play().catch(() => {});
              }
            }}>
              <time>{Math.floor(seconds / 60)}:{String(Math.floor(seconds % 60)).padStart(2, '0')}</time>{title}
            </button>
          ))}
        </div>}
      </>
    ) : a.cover && <img className="cover" src={a.cover} alt="" />}
    <Body article={a} />
    {a.prompt && <Prompt value={a.prompt} />}
    {a.demoVideo && a.demoVideo !== a.video && <video controls src={a.demoVideo} preload="none" playsInline />}
    <Learning article={a} portal={portal} />
    {field(a.readerData?.assignment) && <p className="task">{field(a.readerData?.assignment)}</p>}
    {a.practicePath && <a href={appHref(a.practicePath)} className="button main">
      {a.practiceTitle || '开始练习'}<ArrowUpRight size={16} /></a>}
    {a.canvasPath && <a href={appHref(a.canvasPath)} className="button subtle">查看画布<ArrowUpRight size={16} /></a>}
    <Related article={a} portal={portal} />
  </article>;
}
