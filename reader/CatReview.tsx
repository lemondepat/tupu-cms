import { useState } from 'react';
import { Check, ChevronDown, RotateCcw } from 'lucide-react';
import { photos } from './cat-model';

// Two small replays of the observed single-image editor. The timeline, prompts
// and switches are fixed so we can explain the discrepancy without a paid task.
export function Timing() {
  const [phase, advance] = useState<'ready' | 'sent' | 'rewritten' | 'early' | 'done' | 'after'>('ready');
  const sent = phase !== 'ready',
    waiting = phase === 'sent' || phase === 'rewritten',
    early = phase === 'early';
  const sunset = '保留猫的前爪和窗框，只换成日落。',
    rain = '雨后蓝调，不要落日。';
  const input = early || phase === 'rewritten' || phase === 'after' ? rain : sunset;
  return (
    <details className="cat-extra">
      <summary>
        等图时先写下一稿，会留下哪一句？ <ChevronDown size={15} />
      </summary>
      <div className="tp-grid tp-pad">
        <div className="tp-row tp-sides">
          <strong>把日落改成雨后</strong>
          <button className="tp-text" onClick={() => advance('ready')}>
            <RotateCcw size={14} />
            重来
          </button>
        </div>
        <small>本机普通画布的两次对照。试一遍发送后马上改词，再试一遍等出图后改。这里不发请求。</small>
        <div className="cat-log" aria-live="polite">
          <span>输入框</span>
          <b>{input}</b>
          <span>实际提交</span>
          <b>{sent ? sunset : '还没提交'}</b>
          <span>节点历史</span>
          <b>{!sent ? '暂无记录' : waiting ? '等待结果' : early ? rain : sunset}</b>
        </div>
        <div className="tp-row">
          {!sent && (
            <button className="tp-btn" onClick={() => advance('sent')}>
              演练提交日落
            </button>
          )}
          {phase === 'sent' && (
            <button className="tp-btn" onClick={() => advance('rewritten')}>
              等待中换成雨后
            </button>
          )}
          {waiting && (
            <button className="tp-btn" onClick={() => advance(phase === 'rewritten' ? 'early' : 'done')}>
              等结果回来
            </button>
          )}
          {phase === 'done' && (
            <button className="tp-btn" onClick={() => advance('after')}>
              出图后换成雨后
            </button>
          )}
        </div>
        {early && (
          <p>历史显示雨后，唯一提交的却是日落。本机这版在出图时记下了输入框里的新词。请另存提交时的指令。</p>
        )}
        {phase === 'after' && <p>输入框是雨后，历史还是日落。这样能在准备下一版时保留上一版的记录。</p>}
      </div>
    </details>
  );
}
export function Reorder() {
  const [stage, set] = useState(0);
  const connected = stage !== 1,
    reversed = stage >= 2,
    fixed = stage === 3;
  const photosInOrder = connected ? (reversed ? [0, 1] : [1, 0]) : [0];
  return (
    <details className="cat-extra">
      <summary>
        两张参考断开再接，编号还对吗？ <ChevronDown size={15} />
      </summary>
      <div className="tp-grid tp-pad">
        <div className="tp-row tp-sides">
          <strong>木窗给姿势，白窗给光线</strong>
          <button className="tp-text" onClick={() => set(0)}>
            <RotateCcw size={13} />
            重来
          </button>
        </div>
        <div className="tp-duo">
          {photosInOrder.map((v, i) => (
            <div key={v} className="cat-node">
              <img src={photos[v].src} alt={photos[v].name} />
              <small>
                图片 {i + 1} · {photos[v].name}
              </small>
            </div>
          ))}
        </div>
        <strong>
          「@image{fixed ? 2 : 1} 保留猫姿，@image{fixed ? 1 : 2} 只取光线。」
        </strong>
        <p aria-live="polite">
          {
            [
              '先断开第一张木窗图，观察剩下那张的编号。',
              '剩下的白窗图占了第一位。第二个编号已经找不到对应图片。',
              '接回的木窗排到了第二。指令没变，提供姿势的却成了白窗图。',
              '删掉旧编号，点上方图片名重新插入。现在姿势来自木窗，光线来自白窗。',
            ][stage]
          }
        </p>
        {fixed ? (
          <span className="tp-row">
            <Check size={16} />
            图和文字对应上了
          </span>
        ) : (
          <button className="tp-btn" onClick={() => set(stage + 1)}>
            {['断开木窗图', '重新接回木窗图', '按新顺序重插编号'][stage]}
          </button>
        )}
        <small>这是独立演练，不会改上面的连线。真实画布如有空图，请先断开空输入，再从头核对。</small>
      </div>
    </details>
  );
}
