import { useEffect } from 'react';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import { Reference } from './Support';
import type { Article, Course } from './data';
import { releases } from './resources';
import { journal } from './Journal';
import './library.css';

type LibraryProps = { section: string; articles: Article[]; courses: Course[] };

const dateFormat = new Intl.DateTimeFormat('zh-CN', { timeZone: 'Asia/Shanghai', dateStyle: 'long' });

function DateLabel({ value, draft = false }: { value: string; draft?: boolean }) {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return null;
  return <time dateTime={value}>{draft && '草稿预览 · '}{dateFormat.format(date)}</time>;
}

// The search index imports this same array from resources. Keep one entry per
// version, and only use HTML rendered by the server (never from readerData).
const originalReleases = releases.slice();
const releaseArticles = new Map<string, Article>();
export function hydrateReleases(articles: Article[], review: boolean) {
  const active = new Map((review ? [] : originalReleases).map(item => [item.version, item]));
  releaseArticles.clear();
  for (const a of articles) {
    const r = a.readerData;
    if (r?.kind !== 'release' || a.section !== 'updates' || !(a.publishedAt || review)) continue;
    const { version, date } = r;
    if (typeof version !== 'string' || !/^v\d+(?:\.\d+){1,3}$/.test(version)) continue;
    if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
        !Number.isFinite(Date.parse(date)) || new Date(date).toISOString().slice(0, 10) !== date) continue;
    if (!a.bodyHtml || !a.title || releaseArticles.has(version)) continue;
    active.set(version, { version, date, notes: [a.title, a.summary, a.bodyText].filter(Boolean) });
    releaseArticles.set(version, a);
  }
  releases.splice(0, releases.length, ...Array.from(active.values()).sort((a, b) => b.date.localeCompare(a.date)));
}

function ArticleDate({ article }: { article: Article }) {
  return <DateLabel value={article.publishedAt || article.reviewDate || ''} draft={!article.publishedAt} />;
}

function ReleaseNotes({ notes }: { notes: string[] }) {
  return (
    <ul className="release-notes">
      {notes.map(note => (
        <li key={note}>
          {note.split('**').map((part, index) => (index % 2 ? <strong key={index}>{part}</strong> : part))}
        </li>
      ))}
    </ul>
  );
}

const releaseLessons: Record<string, string[]> = {
  'v0.1.23': ['whatsnew-seedance-video-edit', 'whatsnew-3d-parts-recolor'],
  'v0.1.22': ['whatsnew-transparent-png', 'basics-video-edit-audio'],
  'v0.1.21': ['whatsnew-layer-split', 'design-poster-layout'],
};

function LearnFeature({ courses }: { courses: Course[] }) {
  if (!courses.length) return null;
  return (
    <div className="release-courses" aria-label="相关课程">
      {courses.map(course => (
        <a key={course.id} href={course.href}>
          {course.cover && <img alt="" loading="lazy" src={course.cover} />}
          <span>
            <small>跟练{course.duration && ' · ' + course.duration}</small>
            {course.title}
          </span>
          <ArrowRight size={16} aria-hidden="true" />
        </a>
      ))}
    </div>
  );
}

function Updates({ articles, courses }: Pick<LibraryProps, 'articles' | 'courses'>) {
  // 全站搜索可直接定位某个版本，内容在异步加载后才出现。
  useEffect(() => {
    const version = window.location.hash.slice(1);
    if (releases.some(item => item.version === version)) document.getElementById(version)?.scrollIntoView();
  }, []);

  return (
    <>
      <header className="library-heading">
        <h1>产品动态</h1>
        <p>了解灵感图谱的新功能、体验改进与版本更新。</p>
      </header>
      <div className="release-timeline">
        {articles.map(article => (
          <article key={article.href} className="release">
            <ArticleDate article={article} />
            <div className="release-entry">
              <a href={article.href}>
                <h2>
                  {article.title} <ArrowUpRight aria-hidden="true" size={21} />
                </h2>
                <p>{article.summary || article.bodyText}</p>
                {article.cover && <img src={article.cover} loading="lazy" alt="" />}
              </a>
              {article.practicePath && (
                <LearnFeature
                  courses={courses.filter(c => c.lesson?.path === article.practicePath).slice(0, 1)}
                />
              )}
            </div>
          </article>
        ))}
        {releases.map(release => {
          const article = releaseArticles.get(release.version);
          return (
            <article key={release.version} id={release.version} className="release">
              <DateLabel value={release.date} draft={!!article && !article.publishedAt} />
              <div className="release-entry">
                <h2>{article?.title || release.version}</h2>
                {article
                  ? <div className="release-notes" dangerouslySetInnerHTML={{ __html: article.bodyHtml }} />
                  : <ReleaseNotes notes={release.notes} />}
                <LearnFeature courses={courses.filter(c => releaseLessons[release.version]?.includes(c.id))} />
              </div>
            </article>
          );
        })}
      </div>
    </>
  );
}

function Blog({ articles }: Pick<LibraryProps, 'articles'>) {
  const notes = journal.filter(
    note => !articles.some(article => article.slug === note.slug || article.title === note.title),
  );
  return (
    <>
      <header className="library-heading">
        <h1>官方博客</h1>
        <p>产品故事、创作案例与设计实践。</p>
      </header>
      {articles.length > 0 && (
        <div className="library-grid">
          {articles.map(article => (
            <a className="library-post" href={article.href} key={article.href}>
              {article.cover && <img src={article.cover} alt="" loading="lazy" />}
              <div className="library-post-text">
                <div className="library-byline">
                  {article.category && <span>{article.category}</span>}
                  <ArticleDate article={article} />
                </div>
                <h2>{article.title}</h2>
                <p>{article.summary || article.bodyText}</p>
              </div>
            </a>
          ))}
        </div>
      )}
      {notes.length > 0 && (
        <section className="library-recommendations" aria-label="学院手记">
          <div className="library-more">
            <div>
              <h2>学院手记</h2>
              <p>本地精选，整理自灵感图谱公开课程。</p>
            </div>
            <a className="library-action" href="/academy">
              教程学院 <ArrowRight size={16} aria-hidden="true" />
            </a>
          </div>
          <div className="library-grid">
            {notes.map(note => (
              <a className="library-post" key={note.slug} href={note.href}>
                <img src={note.cover} alt="" loading="lazy" />
                <div className="library-post-text">
                  <div className="library-byline">
                    {note.topic}
                    {note.reviewDate && <DateLabel value={note.reviewDate} draft />}
                  </div>
                  <h3>{note.title}</h3>
                  <p>{note.summary}</p>
                  <span className="library-action">
                    阅读手记 <ArrowRight size={16} aria-hidden="true" />
                  </span>
                </div>
              </a>
            ))}
          </div>
        </section>
      )}
    </>
  );
}

export function Library({ section, articles, courses }: LibraryProps) {
  const listed = articles
    .filter(article => article.section === section && (article.publishedAt || article.reviewDate)
      && !['journal', 'release'].includes(article.readerData?.kind))
    .sort((a, b) => Date.parse(b.publishedAt || b.reviewDate || '') - Date.parse(a.publishedAt || a.reviewDate || ''));
  return (
    <div className="library">
      {section === 'updates' ? (
        <Updates articles={listed} courses={courses} />
      ) : section === 'blog' ? (
        <Blog articles={listed} />
      ) : (
        <Reference key={section} section={section} articles={articles} courses={courses} />
      )}
    </div>
  );
}
