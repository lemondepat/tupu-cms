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
} from 'lucide-react';
import { appHref, isMainHost, loadPortal, navSections, sections, readLocal, writeLocal, type Portal } from './data';
import { Find } from './Search';
import { BOAT_MARK, WORDMARK_ASPECT, WORDMARK_BOAT_Y, WORDMARK_D_INK, WORDMARK_VB } from './logoWordmark';
import { Library, Reading } from './Library';
import './style.css';

const [, route, slug] = location.pathname.split('/');
const section = sections.find(s => s.path === '/' + route) || sections[0];
const systemDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
const initialDark = readLocal('theme', systemDark);
document.documentElement.dataset.theme = initialDark ? 'dark' : 'light';

function Wordmark() {
  return (
    <a href="/academy" className="wordmark" aria-label="灵感图谱 Tupu 教程学院首页">
      <svg viewBox={WORDMARK_VB} width={Math.round(20 * WORDMARK_ASPECT)} height={20}
        fill="var(--logo-ink)" aria-hidden="true">
        <g transform={`translate(0 ${WORDMARK_BOAT_Y})`}>
          <path d={BOAT_MARK.sun} fill="var(--logo-sun)" />
          <path d={BOAT_MARK.sail} fill="var(--logo-sail)" />
          <path d={BOAT_MARK.hull} />
        </g>
        <path d={WORDMARK_D_INK} fillRule="evenodd" />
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
    writeLocal('theme', !dark);
    toggle(!dark);
  }
  return (
    <>
      <header className="topbar">
        <div className="wrap topbar-inner">
          <Wordmark />
          <nav aria-label="内容栏目" className={menu ? 'expanded' : ''}>
            {navSections.map(s => (
              <a
                href={s.path}
                key={s.key}
                aria-current={
                  section === s ||
                  (section.key === 'paths' && s.key === 'academy') ||
                  (section.key === 'faq' && s.key === 'help')
                    ? 'page'
                    : undefined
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
              href={appHref('/app')}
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
  useEffect(() => {
    loadPortal().then(setPortal).catch(() => setError(true));
  }, []);

  const current = slug && portal?.articles.find(a => a.slug === slug && a.section === section.key);
  useEffect(() => {
    document.title = (current ? current.title : section.title) + ' · 灵感图谱';
    if (isMainHost()) {
      let link = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
      if (!link) {
        link = document.createElement('link');
        link.rel = 'canonical';
        document.head.append(link);
      }
      link.href = 'https://tupu.design' + location.pathname;
    }
    if (current && location.hash.startsWith('#step-')) {
      document.getElementById(location.hash.slice(1))?.scrollIntoView();
    }
  }, [current]);

  return (
    <>
      <Header portal={portal} />
      <main className="wrap">
        {error ? (
          <div className="notice" role="alert">
            暂时无法载入内容
            <button className="button main" onClick={() => location.reload()}>重新加载</button>
          </div>
        ) : !portal ? (
          <div className="notice" role="status">正在加载…</div>
        ) : current ? (
          <Reading article={current} section={section} portal={portal} />
        ) : slug ? (
          <div className="notice">
            <h1>该内容暂未开放或已下架。</h1>
            <a className="button main" href={section.path}>返回{section.title}</a>
          </div>
        ) : (
          <Library portal={portal} section={section} />
        )}
      </main>
      <footer className="wrap base">
        <Wordmark />
        <span>灵感图谱</span>
        <a href="/faq">常见问题</a>
        <a href={appHref('/')} target="_blank" rel="noopener noreferrer">
          访问官网 <ArrowRight size={15} />
        </a>
      </footer>
    </>
  );
}
createRoot(document.getElementById('root')!).render(<Reader />);
