import { useState } from 'react';
import { ArrowRight, Check, CirclePlus, Clapperboard, Film, ImageIcon, RotateCcw } from 'lucide-react';
import { latteEdit, latteOriginal, latteVideo, latteCover, readLocal, writeLocal } from './data';
import './drill.css';

type Work = { linked: boolean; prompt: string; reviewing: boolean; checked: boolean };
const key = 'latte.workshop.v1';
const initial: Work = { linked: false, prompt: '', reviewing: false, checked: false };
export function resumeDrill() {
  const state = readLocal<Work>(key, initial);
  return state.checked ? 8 : state.reviewing ? 7 : state.linked ? 5 : 3;
}
export function Drill({ move, compare }: { move: (step: number) => void; compare: () => void }) {
  const [state, update] = useState<Work>(() => readLocal(key, initial));
  const [menu, show] = useState(false);
  const [wrong, setWrong] = useState(false);
  const { linked, prompt, reviewing, checked } = state;
  const checks = [
    {
      label: '保留主体或运镜',
      ok: /(保留|不变|保持|一致|不动|延续|锁定|维持|原样|preserv|maintain|keep)/i.test(prompt),
    },
    {
      label: '说明要改的背景',
      ok: /(更换|换成|替换|背景|改成|改为|吧台|场景|改为|换为|环境|变成|background|replace)/i.test(prompt),
    },
    {
      label: '描述环境光',
      ok: /(光|影|照明|日落|夕阳|黄昏|傍晚|明暗|反射|倒映|light|sunset|shadow)/i.test(prompt),
    },
  ];
  const complete = checks.every(c => c.ok);
  function change(values: Partial<Work>, step?: number) {
    const next = { ...state, ...values };
    update(next);
    writeLocal(key, next);
    if (step !== undefined) move(step);
  }
  return (
    <section className="drill" aria-label="拉花换背景动手演练">
      <div className="drill-head">
        <b>本地演练 · 0 金币</b>
        <button
          onClick={() => {
            change(initial, 3);
            show(false);
            setWrong(false);
          }}
        >
          <RotateCcw size={14} />
          重新练习
        </button>
      </div>
      <div className="exercise-flow">
        <div className="source-node">
          <span>
            <Film size={14} />
            原视频
          </span>
          <video
            src={latteOriginal}
            aria-label="拉花原片"
            controls
            playsInline
            muted
            poster="/learn/media/latte-before.jpg"
          />
          {!linked && (
            <button
              className="link-port"
              aria-expanded={menu}
              aria-label="添加下游节点"
              onClick={() => show(!menu)}
            >
              <CirclePlus size={29} />
            </button>
          )}
        </div>
        <div className={'edge-preview' + (linked ? ' connected' : '')} />
        {linked ? (
          <div className="target-node">
            <span>
              <Clapperboard size={15} />
              改视频 · 6 秒
            </span>
            {reviewing ? (
              <video
                src={latteVideo}
                controls
                playsInline
                muted
                poster={latteCover}
                aria-label="拉花示例成片"
              />
            ) : (
              <p>在下方写出修改要求</p>
            )}
          </div>
        ) : (
          <div className="node-choice">
            {menu ? (
              <>
                <button onClick={() => setWrong(true)}>
                  <ImageIcon size={16} />
                  图片
                </button>
                <button
                  onClick={() => {
                    show(false);
                    setWrong(false);
                    change({ linked: true }, 5);
                  }}
                >
                  <Film size={16} />
                  视频
                </button>
              </>
            ) : (
              <p>
                点击原片右侧的 ＋<br />
                添加下游节点
              </p>
            )}
          </div>
        )}
      </div>
      <div className="exercise-body" aria-live="polite">
        {!linked ? (
          <>
            <h3>先选对下游节点</h3>
            <p>
              {wrong
                ? '图片节点只会输出静帧。想保留整段拉花动作，换一个节点试试。'
                : '你有一段清晨的拉花镜头。试着把它接到能改变视频背景的节点上。'}
            </p>
          </>
        ) : reviewing ? (
          <>
            <h3>{checked ? '完成演练' : '对照两段素材'}</h3>
            <p>
              这里播放的是预先生成的示例，自己的指令可以复制到主站生成。检查杯口形状、奶流轨迹和手指是否连贯。
            </p>
            <div className="exercise-actions">
              <button onClick={() => change({ reviewing: false, checked: false }, 5)}>修改指令</button>
              {!checked ? (
                <button className="button main" onClick={() => change({ checked: true }, 8)}>
                  <Check size={16} />
                  已检查画面
                </button>
              ) : (
                <button className="button main" onClick={compare}>
                  拖动对比
                  <ArrowRight size={16} />
                </button>
              )}
            </div>
          </>
        ) : (
          <>
            <div className="exercise-actions">
              <h3>写一条改视频指令</h3>
              <button onClick={() => change({ prompt: latteEdit })}>填入示例</button>
            </div>
            <textarea
              value={prompt}
              onChange={e => change({ prompt: e.target.value })}
              maxLength={1200}
              rows={3}
              aria-label="练习修改指令"
              placeholder="保留哪些动作？把背景换成什么？环境光怎样打在杯子上？"
            />
            <ul>
              {checks.map(c => (
                <li key={c.label} data-ready={c.ok}>
                  {c.ok ? <Check size={13} /> : <i />}
                  {c.label}
                </li>
              ))}
            </ul>
            <div className="exercise-actions">
              <small>仅检查关键词，使用预制成片</small>
              <button
                className="button main"
                disabled={!complete}
                onClick={() => change({ reviewing: true }, 7)}
              >
                查看示例结果
                <ArrowRight size={16} />
              </button>
            </div>
          </>
        )}
      </div>
    </section>
  );
}
