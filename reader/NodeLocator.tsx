import { useRef, useState, type KeyboardEvent } from 'react';
import { ArrowRight, AlignLeft, LayoutGrid, List, Play, RotateCcw, Search, Star, X } from 'lucide-react';
import {
  cards,
  excerpt,
  emptyHint,
  findCards,
  filters,
  type FindFilter,
  type SearchCard,
} from './node-locator';
import './node-locator.css';

type Props = { practice: (pin: boolean) => void; watch?: () => void };

export function NodeLocator({ practice, watch }: Props) {
  const [filter, choose] = useState<FindFilter>('全部');
  const [query, write] = useState('');
  const [grid, display] = useState(false);
  const [stars, star] = useState(() => new Set(['day']));
  const [selected, select] = useState<SearchCard>();
  const [active, move] = useState(0);
  const [open, show] = useState(true);
  const [note, tell] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const area = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const results = findCards(query, filter, stars);
  const cursor = Math.max(0, Math.min(active, results.length - 1));
  const found = selected?.id === 'evening';
  const complete = found && !open;
  function resetSearch() {
    choose('全部');
    write('');
    move(0);
    tell('');
  }
  function search(value: string) {
    write(value);
    move(0);
    tell('');
  }
  function reopen() {
    resetSearch();
    show(true);
    requestAnimationFrame(() => input.current?.focus({ preventScroll: true }));
  }
  function jump(card?: SearchCard) {
    if (card) select(card);
    show(false);
    tell('');
    requestAnimationFrame(() => trigger.current?.focus({ preventScroll: true }));
  }
  function favorite(c: SearchCard) {
    const next = new Set(stars);
    if (next.has(c.id)) next.delete(c.id);
    else next.add(c.id);
    star(next);
    tell(
      (next.has(c.id) ? '已标记这个节点。' : '已取消这个标记。') + '只在本页演练，不会把照片存入数字资产。',
    );
  }
  function keys(e: KeyboardEvent<HTMLInputElement>) {
    if (e.nativeEvent.isComposing || e.nativeEvent.keyCode === 229) return;
    const q = e.currentTarget;
    if (e.key === 'Escape') {
      e.preventDefault();
      jump();
      return;
    }
    if (e.key === 'Enter') {
      e.preventDefault();
      if (results[cursor]) jump(results[cursor]);
      return;
    }
    if (!results.length) return;
    const first = area.current?.querySelector<HTMLElement>('.nf-item');
    const cols =
      grid && first ? Math.max(1, Math.round(area.current!.clientWidth / (first.offsetWidth + 6))) : 1;
    const delta =
      e.key === 'ArrowUp'
        ? -cols
        : e.key === 'ArrowDown'
          ? cols
          : grid && q.selectionStart === q.selectionEnd && e.key === 'ArrowLeft' && q.selectionStart === 0
            ? -1
            : grid &&
                q.selectionStart === q.selectionEnd &&
                e.key === 'ArrowRight' &&
                q.selectionEnd === query.length
              ? 1
              : 0;
    if (!delta) return;
    e.preventDefault();
    const next = Math.min(results.length - 1, Math.max(0, cursor + delta));
    move(next);
    area.current?.querySelectorAll('.nf-item')[next]?.scrollIntoView({ block: 'nearest' });
  }
  const message = !open
    ? found
      ? '对了，木窗是暖橙色，提示词里也有「傍晚的暖光」。可以进下一步了。'
      : !selected
        ? '还没选中图片。重新打开节点导航，找到落日版。'
        : selected.id === 'day'
          ? '这张窗外是绿叶，是午后版。重新打开节点导航，试试搜「暖光」。'
          : selected.image
            ? '这张是白窗参考。店主要的是傍晚的木窗。'
            : '找到了文字。再打开节点导航，试试筛选「图片」。'
    : results.length === 0
      ? emptyHint(query, filter, stars)
      : note ||
        (filter === '收藏'
          ? '星标只表示收藏过。注意看这是不是落日版。'
          : results.length === 1 && results[0].id === 'evening'
            ? '只剩一张了。点缩略图或按回车，回画布核对。'
            : grid
              ? '看窗外的颜色，再点图片。切回列表可以读到提示词。'
              : '试着搜「橱窗主图」。同名时，对照每行下面的提示词。');
  return (
    <div className="rv-layout nf-lab">
      <div className="rv-frame">
        <div className="wc-board nf-canvas">
          <div className="wc-bar">
            <b>木窗猫咖 · 定稿</b>
            <small>随课画布 · {cards.length} 个节点</small>
          </div>
          {open && <div className="nf-mission">找落日版橘猫。店主记得提示词里有「傍晚的暖光」。</div>}
          {open ? (
            <section className="nf-palette" aria-label="节点导航">
              <div className="nf-query">
                <Search size={17} />
                <input
                  ref={input}
                  value={query}
                  placeholder="搜索节点…"
                  aria-label="搜索节点"
                  aria-describedby="nf-count"
                  onChange={(e) => search(e.target.value)}
                  onKeyDown={keys}
                  autoComplete="off"
                />
                {query && (
                  <button
                    aria-label="清空搜索"
                    onClick={() => {
                      search('');
                      input.current?.focus();
                    }}
                  >
                    <X size={16} />
                  </button>
                )}
                <button aria-label="关闭节点导航" onClick={() => jump()}>
                  收起
                </button>
              </div>
              <span id="nf-count" className="nf-count" role="status">
                {results.length} 个结果
                {results[cursor] ? '，当前选中' + results[cursor].name + '，' + excerpt(results[cursor]) : ''}
              </span>
              <div className="nf-nav">
                <div role="group" aria-label="筛选节点">
                  {filters.map((k) => (
                    <button
                      key={k}
                      aria-pressed={k === filter}
                      onClick={() => {
                        choose(k);
                        move(0);
                        tell('');
                      }}
                    >
                      {k}
                    </button>
                  ))}
                </div>
                <div role="group" aria-label="节点视图">
                  <button
                    aria-label="列表视图"
                    title="列表视图"
                    aria-pressed={!grid}
                    onClick={() => display(false)}
                  >
                    <List size={16} />
                  </button>
                  <button
                    aria-label="宫格视图"
                    title="宫格视图"
                    aria-pressed={grid}
                    onClick={() => display(true)}
                  >
                    <LayoutGrid size={16} />
                  </button>
                </div>
              </div>
              <div ref={area} className={'nf-results' + (grid ? ' nf-grid' : '')}>
                {results.map((c, i) => (
                  <div className="nf-item" data-active={i === cursor} key={c.id} onMouseEnter={() => move(i)}>
                    <button
                      className="nf-choose"
                      aria-label={c.name + '，' + excerpt(c)}
                      onClick={() => jump(c)}
                    >
                      {c.image ? (
                        <img src={c.image} alt="" />
                      ) : (
                        <span className="nf-text">{grid ? excerpt(c) : <AlignLeft size={18} />}</span>
                      )}
                      <span>
                        <strong>{c.name}</strong>
                        {!grid && <small>{excerpt(c)}</small>}
                      </span>
                    </button>
                    <button
                      className="nf-star"
                      title={stars.has(c.id) ? '取消收藏' : '收藏节点'}
                      aria-label={'收藏节点 · ' + excerpt(c)}
                      aria-pressed={stars.has(c.id)}
                      onClick={() => favorite(c)}
                    >
                      <Star size={15} fill={stars.has(c.id) ? 'currentColor' : 'none'} />
                    </button>
                  </div>
                ))}
                {!results.length && (
                  <div className="nf-empty">
                    <strong>
                      {filter === '收藏' && stars.size ? '收藏里没有匹配的节点' : '没有匹配的节点'}
                    </strong>
                    <button
                      onClick={() => {
                        resetSearch();
                        input.current?.focus();
                      }}
                    >
                      清空搜索，查看全部
                    </button>
                  </div>
                )}
              </div>
            </section>
          ) : (
            <div className="nf-overview">
              <button className="nf-return" ref={trigger} onClick={reopen}>
                <Search size={16} />
                节点导航
              </button>
              {selected ? (
                <div className="nf-focus">
                  <strong>
                    {selected.name}
                    {stars.has(selected.id) && <Star size={12} fill="currentColor" />}
                  </strong>
                  {selected.image ? (
                    <img src={selected.image} alt={selected.name} />
                  ) : (
                    <p>{selected.content}</p>
                  )}
                  {selected.prompt && <small>{selected.prompt}</small>}
                </div>
              ) : (
                <div className="nf-mini">
                  {cards.map((c) => (
                    <span key={c.id}>{c.image ? <img alt={c.name} src={c.image} /> : c.content}</span>
                  ))}
                </div>
              )}
            </div>
          )}
          <div className="wc-message" role="status">
            {message}
          </div>
        </div>
      </div>
      <aside className="rv-coach">
        <div className="rv-row">
          <strong>节点导航</strong>
          <small>猫咖周末海报</small>
        </div>
        <h2>{complete ? '落日版，找到了' : '哪张才是定稿？'}</h2>
        <p>
          {complete
            ? '接下来把照片存到个人数字资产，再带进海报画布。用练习副本试一次，原来的学习进度会保留。'
            : '店主要窗边那只橘猫。两张图都叫「橱窗主图」，他只记得改稿时说过「傍晚的暖光」。请在画布里选中那一张。'}
        </p>
        {complete ? (
          <>
            <button className="button main" onClick={() => practice(stars.has('evening'))}>
              把落日图带到新画布
              <ArrowRight size={15} />
            </button>
            {watch && (
              <button className="rv-link nf-play" onClick={watch}>
                <Play size={14} />
                看下一步怎样入库
              </button>
            )}
          </>
        ) : (
          <p className="rv-note-text">
            {!open
              ? '点「节点导航」重新查找。'
              : filter === '收藏'
                ? '试着保留「暖光」切换到「全部」。筛选时搜索框里的文字仍然生效。'
                : grid
                  ? '宫格适合看构图。主站电脑端可以切换视图，这里也可以在小屏试一试。'
                  : '电脑端点画布左侧「节点导航」。列表里可以用上下键和回车。主站的节点收藏是画布标记，协作者可能看到。'}
          </p>
        )}
        <div className="wc-foot">
          <a className="rv-link" href="/faq?topic=find-node">
            搜不到提示词？
          </a>
          <button
            className="rv-link"
            onClick={() => {
              star(new Set(['day']));
              select(undefined);
              display(false);
              reopen();
            }}
          >
            <RotateCcw size={14} />
            重新找图
          </button>
        </div>
      </aside>
    </div>
  );
}
