import { useState, type CSSProperties } from 'react';
import { ArrowRight, Check, ChevronLeft, ChevronRight, Plus, X } from 'lucide-react';
import { pictures, brief, fields, labels, sideBrief, guidePlan } from './citrus-model';

const chapters = [
  ['整张', '木盖是识别这款香水的关键。拉动分界线，看原片和样片的差别。'],
  ['木盖', '木盖顶端离画面上沿约 97 像素，浅色标题带高约 288 像素。还没读到商品名，木盖就被挡住了大半。'],
  ['落款', '样片把「50ml EDP」放在瓶底反光上。缩小海报再看，容量很难读。更稳妥的做法是把落款移到侧栏。'],
];
export function Compare({ advance }: { advance?: () => void }) {
  const [part, set] = useState(0);
  const [percent, slide] = useState(48);
  const [picked, mark] = useState<Set<number>>(new Set());
  const style: CSSProperties = {
    width: part ? '250%' : '100%',
    height: part ? '250%' : '100%',
    left: part ? '-75%' : '0',
    top: part === 2 ? '-150%' : '0',
  };
  const choose = (n: number) => {
    set(n);
    slide(50);
    mark(new Set([...picked, n]));
  };
  return (
    <div className="ct-grid">
      <div className="ct-line ct-sides">
        <strong>样片能直接交吗？</strong>
        <div role="group" aria-label="挑选验稿位置" className="ct-line">
          {chapters.map(([name], i) => (
            <button key={name} className="ct-btn" aria-pressed={part === i} onClick={() => choose(i)}>
              {i > 0 && picked.has(i) && <Check size={14} />}
              {name}
            </button>
          ))}
        </div>
      </div>
      <div className="ct-pictures">
        <div>
          <img src={pictures.sample} alt="上方有浅色标题带的固定样片" style={style} draggable={false} />
        </div>
        <div style={{ clipPath: 'inset(0 ' + (100 - percent) + '% 0 0)' }}>
          <img alt="水影原片的木盖与瓶身" src={pictures.water} style={style} draggable={false} />
        </div>
        <span className="ct-swipe" hidden={percent === 0 || percent === 100} style={{ left: percent + '%' }}>
          <span>
            <ChevronLeft size={13} />
            <ChevronRight size={13} />
          </span>
        </span>
        <input
          type="range"
          aria-label="滑动比较原片和样片"
          min="0"
          max="100"
          value={percent}
          onChange={(e) => slide(e.target.valueAsNumber)}
        />
      </div>
      <div className="ct-line ct-sides">
        <button className="ct-quiet" onClick={() => slide(100)}>
          只看原片
        </button>
        <small>左右拖动或按方向键</small>
        <button className="ct-quiet" onClick={() => slide(0)}>
          只看样片
        </button>
      </div>
      <p role="status">{chapters[part][1]}</p>
      {advance && (
        <div className="ct-line">
          <button className="ct-btn ct-main" onClick={advance}>
            改成侧栏版 <ArrowRight size={14} />
          </button>
          <small>使用干净底图和手工排好的文字层</small>
        </div>
      )}
    </div>
  );
}
export function CitrusExample({ start }: { start?: () => void }) {
  const [tab, select] = useState(0);
  const names = ['暖纸左栏', '深棕右栏', '浅色套版', '核对样片'];
  return (
    <section className="ct-lab ct-grid" aria-label="晨光柑橘海报对照">
      <div className="ct-line ct-sides">
        <strong>晨光柑橘</strong>
        <div className="ct-line">
          {names.map((n, i) => (
            <button key={n} aria-pressed={i === tab} className="ct-btn" onClick={() => select(i)}>
              {n}
            </button>
          ))}
        </div>
      </div>
      {tab === 3 ? (
        <Compare />
      ) : (
        <>
          <div className="ct-proof">
            <img
              width="1280"
              height="960"
              src={[pictures.paper, pictures.dusk, pictures.applied][tab]}
              alt={names[tab] + ' · 四处文字都在木盖的侧面'}
            />
          </div>
          <p>
            {
              [
                '原片里，木盖距离上边只有画高的一成。把四组文字排到左侧，留住瓶盖与水面的反光。选「核对样片」看看改稿前的遮挡。',
                '想保留左边的水面，可以把文字全部换到右侧。缩小后先读中文名，再检查下方的容量。',
                '同一套文字和间距，换成浅色产品图。两张图都是横向 4∶3。换不同画幅时，记得再看一次字距和边缘。',
              ][tab]
            }
          </p>
        </>
      )}
      {start && (
        <div className="ct-line">
          <button className="ct-btn ct-main" onClick={start}>
            试排香水海报 <ArrowRight size={15} />
          </button>
          <small>在这里改字、套版和下载</small>
        </div>
      )}
    </section>
  );
}
export type Cable = { on: boolean; message: string; stock: 'water' | 'sample' };
export function Connect({
  state,
  patch,
  example,
  advance,
}: {
  state: Cable;
  patch: (v: Cable) => void;
  example: string;
  advance: () => void;
}) {
  const { on, message, stock } = state;
  const [missing, check] = useState(false);
  const set = (s: Partial<Cable>) => patch({ ...state, ...s });
  const issues = fields.filter((k) => !message.includes(brief[k]));
  return (
    <div className="ct-grid">
      <strong>别把上一版的字带进新图</strong>
      <div className="ct-sources" role="group" aria-label="选一张图作为输入">
        {(['water', 'sample'] as const).map((key) => (
          <button
            key={key}
            className="ct-source"
            aria-pressed={stock === key}
            onClick={() => set({ stock: key })}
          >
            <img alt="" src={pictures[key]} />
            <span>
              {stock === key && <Check size={14} />}
              {key === 'water' ? '干净底图' : '带字样片'}
            </span>
          </button>
        ))}
      </div>
      <div className="ct-line">
        <button className="ct-btn" onClick={() => set({ on: !on })}>
          {on ? (
            <>
              <X size={15} />
              断开图片
            </>
          ) : (
            <>
              <Plus size={15} />
              从右侧接出图片
            </>
          )}
        </button>
        {on && (
          <span className="ct-source-link">
            <ArrowRight size={16} />
            <img alt={stock === 'sample' ? '带字样片已接入' : '干净底图已接入'} src={pictures[stock]} />
            新图片
          </span>
        )}
      </div>
      {on ? (
        <>
          {stock === 'sample' && (
            <div role="status" className="ct-note">
              标题带已经挡住瓶盖。换回干净底图，避免旧字和新字叠在一起。
            </div>
          )}
          <label className="ct-input">
            版式要求与文案
            <textarea
              rows={5}
              maxLength={620}
              value={message}
              placeholder="留住哪些产品细节？文字放哪边？每行写什么？"
              onChange={(e) => set({ message: e.target.value })}
            />
          </label>
          <div className="ct-line">
            <button className="ct-btn" onClick={() => set({ message: example })}>
              一键填入示例提示词
            </button>
            <button className="ct-btn" onClick={() => set({ message: guidePlan(sideBrief) })}>
              改写成左栏版
            </button>
            <button className="ct-btn" onClick={() => check(!missing)} aria-expanded={missing}>
              逐项核对
            </button>
          </div>
          {missing && (
            <div className="ct-note ct-grid" role="status">
              {fields.map((k) => (
                <span key={k}>
                  {issues.includes(k) ? '○' : '✓'} {labels[k]} · {brief[k]}
                </span>
              ))}
              <small>
                {issues.length ? '空圈表示还没找到这段原文。' : '已找到四处原文。'}
                请另行检查重复、活动日期与优惠信息。这里仅查找字面内容。
              </small>
            </div>
          )}
          <div className="ct-line">
            <button
              disabled={!message.trim() || stock === 'sample'}
              className="ct-btn ct-main"
              onClick={advance}
            >
              看固定样片 <ArrowRight size={14} />
            </button>
            <small>可反复改写。本机不向模型发送文字。</small>
          </div>
        </>
      ) : (
        <p>主站从图片右侧的加号选「图片」，再核对新节点输入栏的缩略图。这一步得到的是带字的平面图。</p>
      )}
    </div>
  );
}
