import { useState } from 'react';
import { ChevronLeft, ChevronRight, Undo2 } from 'lucide-react';
import { pictures } from './citrus-model';

// These are exports from the main editor fed two fixed local replies. A batch owns
// its starting document. Looking at another batch never applies it implicitly.
const cases = [
  {
    title: '新增排版',
    brief: '在水影原片上新增四组文字，保留瓶身和木盖。',
    items: [
      ['暖纸留白', pictures.paper, '标题在左侧，水面的明暗不影响文字。'],
      ['暮色右栏', pictures.dusk, '把文字与侧栏一起移到右边。'],
      ['本批原稿', pictures.water, '第一批从空底图开始。还没有任何标题。'],
    ],
  },
  {
    title: '调整现有图层',
    brief: '以上一批的暖纸左栏为起点。锁住落款，让主标题小一点。',
    items: [
      ['标题缩小', '/learn/kits/citrus-small.png', '只缩小主标题，底部 50ml EDP 仍在原位。'],
      ['本批原稿', pictures.paper, '这里已经有四组字。第二批的起点是第一批选中的暖纸版。'],
    ],
  },
] as const;
type Choice = { page: number; index: number };
const item = (c: Choice) => cases[c.page].items[c.index];
export function CitrusHistory({ leave }: { leave: () => void }) {
  const [page, browse] = useState(1);
  const [active, set] = useState<Choice>({ page: 1, index: 0 });
  const [undo, save] = useState<Choice>();
  const [pending, ask] = useState<Choice>();
  const [status, tell] = useState('试试「本批原稿」。回到这一批开始前，四组文字还在吗？');
  function apply(next: Choice) {
    save(active);
    set(next);
    ask(undefined);
    tell(item(next)[2]);
  }
  function change(page: number) {
    browse(page);
    ask(undefined);
    tell('你正在查看第 ' + (page + 1) + ' 批候选，当前稿没有变化。点选该批的方案才能切换。');
  }
  return (
    <div className="ct-grid" aria-label="排版历史模拟">
      <div className="ct-line ct-sides">
        <strong>AI 排版 · 认识本批原稿</strong>
        <button className="ct-btn" onClick={leave}>
          回到套版
        </button>
      </div>
      <p>
        这里演示主站「图片编辑 → 模板 → AI
        排版」的两批方案。使用手工设计的固定样稿，独立于你的课堂稿。翻页和切换都不发起生成。
      </p>
      <div className="ct-bench">
        <div className="ct-grid ct-display">
          <div className="ct-proof">
            <img
              alt={'第 ' + (active.page + 1) + ' 批 · ' + item(active)[0]}
              src={item(active)[1]}
              width="1280"
              height="960"
            />
          </div>
          <div className="ct-line ct-sides">
            <small>
              当前稿 · 第 {active.page + 1} 批 · {item(active)[0]}
            </small>
            <button
              className="ct-quiet"
              disabled={!undo || !!pending}
              onClick={() => {
                if (!undo) return;
                set(undo);
                save(undefined);
                tell('已撤销。当前稿回到上一次切换之前，正在看的候选批次保持不变。');
              }}
            >
              <Undo2 size={14} />
              撤销切换
            </button>
          </div>
        </div>
        <div className="ct-grid ct-tools">
          <div className="ct-line ct-sides">
            <button className="ct-btn" onClick={() => change(0)} disabled={!page || !!pending}>
              <ChevronLeft size={14} />
              上一批
            </button>
            <small>{page + 1} / 2</small>
            <button className="ct-btn" onClick={() => change(1)} disabled={!!page || !!pending}>
              下一批
              <ChevronRight size={14} />
            </button>
          </div>
          <strong>{cases[page].title}</strong>
          <p>{cases[page].brief}</p>
          {cases[page].items.map(([name], index) => (
            <button
              key={name}
              className="ct-btn"
              aria-pressed={active.page === page && active.index === index}
              disabled={!!pending}
              onClick={() => {
                const next = { page, index };
                if (active.page !== page) ask(next);
                else if (active.index !== index) apply(next);
                else tell(item(active)[2]);
              }}
            >
              {name}
            </button>
          ))}
        </div>
      </div>
      {pending ? (
        <div className="ct-grid ct-note" role="group" aria-label="确认方案">
          <strong>切换排版方案？</strong>
          <p>
            恢复第 {pending.page + 1} 批的「{item(pending)[0]}」会替换上方的演示稿。可以取消，确认后也能撤销。
          </p>
          <div className="ct-line">
            <button
              autoFocus
              className="ct-btn"
              onClick={() => {
                ask(undefined);
                tell('已取消，演示稿没有变化。');
              }}
            >
              取消
            </button>
            <button className="ct-btn ct-main" onClick={() => apply(pending)}>
              确认切换
            </button>
          </div>
        </div>
      ) : (
        <div className="ct-note" role="status">
          {status}
        </div>
      )}
      <small>
        在主站，切到不包含当前修改的方案时请留意确认提示。想找回已经存进画布的某一稿，去编辑稿的「节点历史」里选中旧版，再点「设为主图」。
      </small>
    </div>
  );
}
