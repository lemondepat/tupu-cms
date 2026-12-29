import { useEffect, useRef, useState } from 'react';
import { Search, X } from 'lucide-react';
import { matches, sections, type Portal } from './data';

export function Find({ portal, close }: { portal: Portal; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [query, setQuery] = useState('');
  const results = portal.articles.filter(article => matches(article, query));
  useEffect(() => {
    const box = dialog.current!;
    box.showModal();
    return () => box.close();
  }, []);
  return (
    <dialog ref={dialog} onCancel={close} aria-label="搜索内容" className="find"
      onClick={e => { if (e.target === dialog.current) close(); }}>
      <form onSubmit={e => { e.preventDefault(); if (results.length) location.assign(results[0].href); }}>
        <Search size={20} />
        <input autoFocus value={query} placeholder="搜索内容" aria-label="搜索内容"
          onChange={e => setQuery(e.currentTarget.value)} />
        <button type="button" aria-label="关闭搜索" onClick={close}><X size={18} /></button>
      </form>
      <div className="matches">
        {results.length ? (
          <>
            <p>{query ? '搜索结果' : '最近更新'}</p>
            {results.map(a => (
              <a key={a.href} href={a.href}>
                <strong>{a.title}</strong><span>{sections.find(s => s.key === a.section)?.title}</span>
              </a>
            ))}
          </>
        ) : <p role="status">{portal.articles.length ? '没有匹配的内容' : '暂无可搜索的内容'}</p>}
      </div>
    </dialog>
  );
}
