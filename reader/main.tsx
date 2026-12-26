import { Lab, LabShelf } from './Lab';
import { exitReview, labSteps, reviewToken } from './managed';
import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  ArrowUpRight,
  ArrowRight,
  Search,
  Moon,
  Sun,
  X,
  Menu,
  CircleAlert,
} from 'lucide-react';
import { loadPortal, sections, readLocal, writeLocal, type Portal } from './data';
import { Find } from './SupportSearch';
import { WORDMARK_VB, WORDMARK_D_INK, WORDMARK_D_GOLD } from './logoWordmark';
import { Academy } from './Academy';
import { CanvasRecovery } from './CanvasRecovery';
import { recoveryTitle,recoveryPath } from './recovery';
import { AssetLibrary } from './AssetLibrary';
import { assetPath,assetTitle } from './asset-course';
import { FirstCanvas } from './FirstCanvas';
import { welcomeTitle,welcomePath } from './welcome';
import { ClientReview } from './ClientReview';
import { reviewTitle,reviewPath } from './review';
import { ProductSeries } from './ProductSeries';
import { Reading } from './Reading';
import { Library, hydrateReleases } from './Library';
import { Studio } from './Studio';
import { Paths, paths, hydratePaths } from './Paths';
import { Journal, journal, hydrateJournal } from './Journal';
import './style.css';

const [, route, slug] = location.pathname.split('/');
const section = sections.find(s => s.path === '/' + route) || sections[0];
const systemDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
const initialDark = readLocal('dark', systemDark);
document.documentElement.dataset.theme = initialDark ? 'dark' : 'light';

function Wordmark() {
  return (
    <a href="/academy" className="wordmark" aria-label="灵感图谱 学习中心">
      <svg viewBox={WORDMARK_VB} aria-hidden="true">
        <path fill="currentColor" d={WORDMARK_D_INK} />
        <path fill="var(--silver)" d={WORDMARK_D_GOLD} />
      </svg>
    </a>
  );
}

function Header({ portal }: { portal?: Portal }) {
  const [dark, toggle] = useState(initialDark);
  const [menu, setMenu] = useState(false);
  const [search, setSearch] = useState(false);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k' && portal) {
        e.preventDefault();
        setSearch(true);
        setMenu(false);
      }
      if (e.key === 'Escape') setMenu(false);
    };
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  }, [portal]);
  function changeTheme() {
    document.documentElement.dataset.theme = dark ? 'light' : 'dark';
    writeLocal('dark', !dark);
    toggle(!dark);
  }
  return (
    <>
      <header className="topbar">
        <div className="wrap topbar-inner">
          <Wordmark />
          <nav aria-label="内容栏目" className={menu ? 'expanded' : ''}>
            {sections.map(s => (
              <a
                href={s.path}
                key={s.key}
                aria-current={
                  section === s || (section.key === 'faq' && s.key === 'help' && !menu) ? 'page' : undefined
                }
              >
                {s.title}
              </a>
            ))}
          </nav>
          <div className="top-actions">
            <button
              className="search"
              disabled={!portal}
              onClick={() => {
                setMenu(false);
                setSearch(true);
              }}
              aria-label="搜索"
            >
              <Search size={16} />
              <span>搜索内容</span>
              <kbd>{/Mac/.test(navigator.platform) ? '⌘ K' : 'Ctrl K'}</kbd>
            </button>
            <button className="square" aria-label={dark ? '切换到浅色' : '切换到深色'} onClick={changeTheme}>
              {dark ? <Sun size={19} /> : <Moon size={18} />}
            </button>
            <a
              className="button main enter"
              href="https://tupu.design/app"
              target="_blank"
              rel="noopener noreferrer"
            >
              进入画布
              <ArrowUpRight size={16} />
            </a>
            <button
              className="square nav-switch"
              aria-label="切换导航"
              aria-expanded={menu}
              onClick={() => setMenu(!menu)}
            >
              {menu ? <X /> : <Menu size={21} />}
            </button>
          </div>
        </div>
      </header>
      {menu && (
        <button className="nav-shade" tabIndex={-1} aria-label="关闭导航" onClick={() => setMenu(false)} />
      )}
      {search && portal && <Find portal={portal} close={() => setSearch(false)} />}
    </>
  );
}

function Reader() {
  const [portal, setPortal] = useState<Portal>();
  const [error, setError] = useState(false);
  const currentLab=route==='academy' && slug ? portal?.courses.find(c=>c.article?.slug===slug&&labSteps(c.article).length) : undefined;
  useEffect(() => {
    loadPortal()
      .then(data => {
        const review=!!data.review;
        hydratePaths(data.articles,review);
        hydrateJournal(data.articles,review);
        hydrateReleases(data.articles,review);
        data.articles=data.articles.filter(a=>!['journal','path','release'].includes(a.readerData?.kind));
        setPortal(data);
        const current = [...data.articles, ...data.courses, ...journal].find(
          item => item.href === location.pathname,
        );
        document.title =
          (current?.title ||
            (route === 'paths' && paths.find(p => p.slug === slug)?.title) ||
            (route === 'academy' && slug === 'canvas-recovery' && recoveryTitle) ||
            (route === 'academy' && slug === 'asset-library' && assetTitle) ||
            (route === 'academy' && slug === 'first-canvas' && welcomeTitle) ||
            (route === 'academy' && slug === 'client-review' && reviewTitle) ||
            (route === 'academy' && slug === 'dusk-product-series' && '一张商品图，做一组电商物料') ||
            section.title) + ' · 灵感图谱';
      })
      .catch(() => setError(true));
  }, []);
  return (
    <>
      <Header portal={portal} />
      {portal?.review && <div className="review-line"><div className="wrap">
        <span>本机审稿 · 含未发布内容</span><a href="/academy?labs=1">场景实训</a><a href="/help">指南</a>
        <button onClick={exitReview}>退出预览</button></div></div>}
      <main className="wrap">
        {error ? (
          <div className="notice">
            {reviewToken()?<>请重新打开本机审稿入口，或 <button onClick={exitReview}>退出预览</button></>:'暂时无法载入内容'}{' '}
            <button className="button main" onClick={() => location.reload()}>
              重新加载
            </button>
          </div>
        ) : !portal ? (
          <div role="status" className="loader">
            正在加载…
          </div>
        ) : (
          <>
            {portal.offline && (
              <div className="notice">
                <CircleAlert size={16} />
                部分内容暂时无法加载 <button onClick={() => location.reload()}>重试</button>
              </div>
            )}
            {currentLab ? (
              <Lab course={currentLab} portal={portal} />
            ) : route==='academy' && !slug && new URLSearchParams(location.search).get('labs')==='1' ? (
              <LabShelf portal={portal} />
            ) : route === 'academy' && slug==='canvas-recovery' ? (
              <CanvasRecovery article={portal.articles.find(a=>a.href===recoveryPath)}/>
            ) : route === 'academy' && slug==='asset-library' ? (
              <AssetLibrary article={portal.articles.find(a=>a.href===assetPath)}/>
            ) : route === 'academy' && slug==='first-canvas' ? (
              <FirstCanvas article={portal.articles.find(a=>a.href===welcomePath)}/>
            ) : route === 'academy' && slug==='client-review' ? (
              <ClientReview article={portal.articles.find(a=>a.href===reviewPath)}/>
            ) : route === 'academy' && slug==='dusk-product-series' ? (
              <ProductSeries courses={portal.courses} article={portal.articles.find(a=>a.href==='/academy/dusk-product-series')}/>
            ) : route === 'paths' ? (
              <Paths courses={portal.courses} slug={slug} />
            ) : route === 'cases' || route === 'prompts' ? (
              <Studio portal={portal} kind={route} slug={slug} />
            ) : route === 'blog' &&
              slug &&
              journal.some(n => n.slug === slug) &&
              !portal.articles.some(a => a.href === '/blog/' + slug) ? (
              <Journal slug={slug} courses={portal.courses} />
            ) : slug ? (
              <Reading section={section} portal={portal} slug={slug} />
            ) : section.key === 'academy' ? (
              <Academy courses={portal.courses} />
            ) : (
              <Library section={section.key} articles={portal.articles} courses={portal.courses} />
            )}
          </>
        )}
      </main>
      <footer className="wrap base">
        <Wordmark />
        <span>灵感图谱</span>
        <a href="/faq">常见问题</a>
        <a href="https://tupu.design/" target="_blank" rel="noopener noreferrer">
          访问官网 <ArrowRight size={15} />
        </a>
      </footer>
    </>
  );
}
createRoot(document.getElementById('root')!).render(<Reader />);
