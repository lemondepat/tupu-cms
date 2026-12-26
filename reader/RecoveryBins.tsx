import { useState } from 'react';
import { ArrowLeft, ArrowRight, ChevronDown, Download, Images, RotateCcw, X } from 'lucide-react';
import { Graph } from './RecoveryBoard';
import { project, scenes, currentLine } from './recovery';

const nodeSteps = [
  '先打开「历史素材」',
  '切到「回收站」',
  '看缩略图和版本数',
  '打开午后图，核对版本',
  '放回整个节点',
  '检查刚放回的节点',
  '给它补上参考图',
  '从画布上选图',
  '点一下白窗参考',
  '核对新连线',
];
const canvasSteps = [
  '在原工作区打开菜单',
  '进入「垃圾箱」',
  '核对画布标题和缩略图',
  '切回画布列表',
  '挑出原画布',
  '核对找回的设计',
];
// The board gives the immediate action. The coach explains the consequence.
const nodeReasons = [
  '画布能打开，少的是图片节点。恢复整张画布也可能把今天刚改好的文案一同覆盖。',
  '留在左侧小面板。展开总览看到的是当前素材，找不到刚刚消失的图片。',
  '右上角的数字告诉你有几个版本。还要看一眼缩略图，确认是同一组。',
  '午后的窗外偏绿，落日的木头偏橙。点图只是看大图，不会把旧版改成主图。',
  '只需要午后版，就下载这一张。还要接着做海报，就把整个节点放回去。',
  '放回后还是落日版。没在原位看到时，用全局视图找找，位置可能避开了其他节点。',
  '提示词还在，原先的上游连线却可能断了。先选中用到参考图的那张成品。',
  '参考图已经在画布上。直接挑现有节点，方便以后顺着连线找原图。',
  '找左边颜色最浅的那张。选好后，输入区应出现小图和引用名称。',
  '若回收站里还留着卡片，先在画布找一遍，避免重复放回。检查位置、版本和参数后再继续创作。',
];
const canvasReasons = [
  '根目录按标题找不到文件夹里的画布。先确认当前空间和文件夹，同名空间还要核对日期和编号。',
  '电脑端从画布列表右上方进入。只少了一个图片节点时，要换到原画布里的「历史素材」。',
  '这里列出当前工作区的画布。试着搜「拉花」，看看旧筛选是否影响垃圾箱。真实界面里「恢复」旁还有「永久删除」，别点错。',
  '卡片消失说明它已经移出了垃圾箱。回到画布列表后，还要确认原稿能打开。',
  '原来的列表有时不会立刻更新。试试回上层再进原文件夹。原稿的修改时间可能没变，不一定排在首位。',
  '标题、封面和画布内的文案都确认了，才算找到了这张设计。重要版本记得再单独留存一份。',
];
const names = ['门店拉花', project];
function CanvasTrash({
  stale,
  refresh,
  step,
  next,
  say,
}: {
  step: number;
  next: (n: number) => void;
  say: (s: string) => void;
  stale: boolean;
  refresh: (v: boolean) => void;
}) {
  const [filter, menu] = useState(false);
  const [query, type] = useState('');
  const trash = step === 2 || step === 3;
  const restored = step >= 3;
  const toggle = () => {
    menu(!filter);
    if (step < 2) next(filter ? 0 : 1);
  };
  if (step === 5)
    return (
      <>
        <div className="wc-bar">
          <b>{project}</b>
          <small>已自动保存</small>
        </div>
        <Graph />
      </>
    );
  return (
    <div className="rc-collection">
      <div className="rc-browser">
        <strong>我的空间</strong>
        <label>
          <input
            aria-label="按画布标题搜索"
            placeholder="搜索画布"
            value={query}
            onChange={(e) => {
              type(e.target.value);
              say(trash ? '这里的搜索词不会过滤垃圾箱里的卡片。请按缩略图和名称查找。' : '');
            }}
          />
          {query && (
            <button
              aria-label="清空搜索"
              onClick={() => {
                say('');
                type('');
              }}
            >
              <X size={15} />
            </button>
          )}
        </label>
        <div className="rc-filter">
          <button aria-expanded={filter} onClick={toggle}>
            {trash ? '垃圾箱' : '全部画布'}
            <ChevronDown size={14} />
          </button>
          {filter && (
            <div>
              {trash ? (
                <button
                  onClick={() => {
                    menu(false);
                    next(restored ? 4 : 0);
                  }}
                >
                  返回画布
                </button>
              ) : (
                <button
                  onClick={() => {
                    menu(false);
                    next(restored ? 3 : 2);
                  }}
                >
                  垃圾箱
                </button>
              )}
            </div>
          )}
        </div>
      </div>
      {trash && <small>删除的画布保留 30 天，到期自动清理。</small>}
      {step === 4 && (
        <div className="rc-refresh">
          <span>{stale ? '已返回画布列表' : '列表已刷新'}</span>
          {stale && (
            <button
              onClick={() => {
                refresh(false);
                say(
                  query
                    ? '列表已刷新。若找不到目标，请清空原来的筛选词。'
                    : '列表已更新。请打开「木窗猫咖 · 周末」。',
                );
              }}
            >
              <RotateCcw size={14} />
              模拟刷新
            </button>
          )}
        </div>
      )}
      <div className="rc-cards">
        {names.map((name, i) => {
          if (i === 1 && ((trash && restored) || (!trash && (!restored || stale)))) return null;
          if (!trash && !name.includes(query.trim())) return null;
          const thumb = (
            <>
              <img src={i ? scenes.sunset : '/learn/media/latte-before.jpg'} alt="" />
              <span>{name}</span>
            </>
          );
          return trash ? (
            <article key={name}>
              {thumb}
              <small>{i ? '剩 25 天' : '剩 29 天'}</small>
              <button
                aria-label={'恢复' + name}
                onClick={() => (i ? next(3) : say('这是拉花图。只恢复你核对过的那一张。'))}
              >
                <RotateCcw size={13} />
                恢复
              </button>
            </article>
          ) : (
            <button key={name} onClick={() => (i ? next(5) : say('这张是拉花。目标画布的封面是落日橘猫。'))}>
              {thumb}
            </button>
          );
        })}
      </div>
      {!trash &&
        query &&
        !names.some((name, i) => name.includes(query.trim()) && (!i || (!stale && restored))) && (
          <small>没有匹配的画布。试试清空搜索。</small>
        )}
    </div>
  );
}

function NodeTrash({
  step,
  next,
  say,
}: {
  step: number;
  next: (n: number) => void;
  say: (s: string) => void;
}) {
  const [zoom, inspect] = useState<'noon' | 'sunset'>();
  return (
    <>
      <div className="wc-bar">
        <b>{project}</b>
        <small>已自动保存</small>
      </div>
      <div
        className="rc-table"
        onKeyDown={(e) => {
          if (e.key === 'Escape') inspect(undefined);
        }}
      >
        {step === 0 ? (
          <div className="rc-tools">
            <button onClick={() => next(1)}>
              <Images size={15} />
              历史素材
            </button>
            <button onClick={() => say('先看被删的那个节点。恢复整张旧版可能改变其他内容。')}>
              版本历史
            </button>
          </div>
        ) : (
          step < 5 && (
            <div className="rc-timeline">
              <div className="rv-row">
                <strong>历史素材</strong>
                <button aria-label="关闭历史素材" onClick={() => next(0)}>
                  <X size={16} />
                </button>
              </div>
              <div className="rc-pills">
                <button aria-pressed={step === 1} onClick={() => next(1)}>
                  全部
                </button>
                <button aria-pressed={step !== 1} onClick={() => next(2)}>
                  回收站
                </button>
              </div>
              {step === 1 ? (
                <div className="rc-brief">海报文案</div>
              ) : step === 2 ? (
                <div className="rc-bin-card">
                  <button aria-label="查看木窗猫咖的两个版本" onClick={() => next(3)}>
                    <img src={scenes.sunset} alt="" />
                    <b>2</b>
                  </button>
                  <button onClick={() => next(5)}>放回画布</button>
                </div>
              ) : (
                <>
                  <div className="rc-record">
                    <button onClick={() => next(2)}>
                      <ArrowLeft size={14} />
                      回收站
                    </button>
                    <button onClick={() => next(5)}>放回画布</button>
                  </div>
                  <div className="rc-vers">
                    {(['sunset', 'noon'] as const).map((key, i) => (
                      <button
                        key={key}
                        aria-label={i ? '预览午后旧图' : '预览落日主图'}
                        onClick={() => {
                          inspect(key);
                          if (i) next(4);
                          else say('这是落日主图。点右边树叶偏绿的那张看旧版。');
                        }}
                      >
                        <img src={scenes[key]} alt="" />
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>
          )
        )}
        {step < 5 ? (
          <div className="rc-graph">
            <div>
              <small>白窗参考</small>
              <img src={scenes.spare} alt="白窗橘猫" />
            </div>
            <div>
              <small>海报文案</small>
              <span>{currentLine}</span>
            </div>
          </div>
        ) : (
          <div className="rc-relink">
            <p className="rc-copy-line">海报文案 · {currentLine}</p>
            <div className={'rc-graph' + (step === 9 ? ' rc-linked' : '')}>
              <div>
                <small>白窗参考</small>
                <button
                  aria-label="白窗参考"
                  onClick={() => (step === 8 ? next(9) : say('先选中放回的落日图，从它的「+参考」进入。'))}
                >
                  <img src={scenes.spare} alt="白窗橘猫" />
                </button>
              </div>
              <div>
                <small>木窗猫咖 · 2 张</small>
                <button aria-label="选中放回的图片" onClick={() => step !== 9 && next(6)}>
                  <img src={scenes.sunset} alt="落日橘猫" />
                </button>
              </div>
            </div>
            {step >= 6 && (
              <div className="rc-references">
                {step === 9 ? (
                  <span>
                    <img src={scenes.spare} alt="" />
                    @白窗参考
                  </span>
                ) : (
                  <button onClick={() => next(7)}>+参考</button>
                )}
                {step === 7 && <button onClick={() => next(8)}>在画布上选择</button>}
                {step === 8 && <small>请在画布上选择</small>}
              </div>
            )}
          </div>
        )}
        {zoom && (
          <div className="rc-cover">
            <div className="rc-alert rc-zoom" role="group" aria-label="查看单张图片">
              <img src={scenes[zoom]} alt={zoom === 'noon' ? '午后橘猫' : '落日橘猫'} />
              <div>
                <a href={scenes[zoom]} download={zoom === 'noon' ? '木窗午后.jpg' : '落日橘猫.jpg'}>
                  <Download size={14} />
                  下载
                </a>
                <button onClick={() => inspect(undefined)} autoFocus>
                  关闭预览
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
export function RecoveryBins({ kind, switchTo }: { kind: 'node' | 'canvas'; switchTo: () => void }) {
  const [step, choose] = useState(0);
  const [revision, restart] = useState(0);
  const [stale, refresh] = useState(true);
  const [note, say] = useState('');
  const node = kind === 'node';
  const hints = node
    ? [
        '文案还在，图片节点不见了。点「历史素材」。',
        '切到「回收站」。若意外为空，可等连接恢复后切到「全部」再回来。',
        '右上角的 2 表示有两版。点图片区域查看。',
        '午后那张图里有绿色树叶。打开大图看一眼。',
        '下载只取单张。要放回整个节点，关闭预览后点「放回画布」。',
        '已放回画布。还是落日主图，原先的连线需要另接。点右边的落日照片。',
        '这张图原先参考了白窗图。点「+参考」。',
        '选「在画布上选择」，再指定上游图片。',
        '选左边的「白窗参考」。',
        '输入区有了「@白窗参考」，两张图之间也有了线。原图仍是落日版，不必重新生成。',
      ]
    : [
        '要找的是「木窗猫咖 · 周末」。打开「全部画布」菜单。',
        '从菜单进入垃圾箱。这次练习只保留找回入口。',
        '找落日橘猫的缩略图，确认标题后点「恢复」。',
        '卡片移出了垃圾箱。点「垃圾箱」菜单，再选「返回画布」。',
        stale
          ? '本例模拟列表还没更新。点「模拟刷新」，再看落日缩略图。'
          : '列表已刷新。清空搜索，打开「木窗猫咖 · 周末」的落日缩略图。',
        '标题、落日图和文案都对上了。',
      ];
  const next = (n: number) => {
    say('');
    choose(n);
  };
  const props = { step, next, say };
  return (
    <div className="rv-layout">
      <div className="rv-frame">
        <div className="wc-board rc-board">
          {node ? (
            <NodeTrash key={revision} {...props} />
          ) : (
            <CanvasTrash key={revision} stale={stale} refresh={refresh} {...props} />
          )}
          <div className="wc-message" role="status">
            {note || hints[step]}
          </div>
        </div>
      </div>
      <aside className="rv-coach">
        <div className="rv-row">
          <strong>{node ? '画布还在，少一张图' : '整张画布不见了'}</strong>
          <small>
            {step + 1} / {hints.length}
          </small>
        </div>
        <h2>{(node ? nodeSteps : canvasSteps)[step]}</h2>
        <p>{(node ? nodeReasons : canvasReasons)[step]}</p>
        <p className="rv-note-text">
          {node
            ? step < 3
              ? '找不到记录时，先确认所在画布和网络，再切到「全部」重新进入回收站。'
              : step < 5
                ? '下载带走单张照片。放回会取回节点及保留下来的版本。'
                : '这一步只检查和补接参考。不会发起生成。'
            : step < 3
              ? '整张画布在工作区的垃圾箱。单个节点在画布里的回收站。'
              : '刷新后可能回到工作区根目录。记得重新进入原文件夹。'}
        </p>
        <button className="button main" onClick={switchTo}>
          {node ? '试试找回整张画布' : '试试只找回一个节点'}
          <ArrowRight size={15} />
        </button>
        <div className="wc-foot">
          <a
            className="rv-link"
            href={
              node
                ? step >= 5
                  ? '/help?topic=reconnect-reference'
                  : '/faq?topic=recover-node'
                : step >= 3
                  ? '/faq?topic=canvas-after-restore'
                  : '/help?topic=restore-canvas'
            }
          >
            {node && step >= 5 ? '查看补接步骤' : !node && step >= 3 ? '恢复了还找不到？' : '查看具体步骤'}
          </a>
          <button
            className="rv-link"
            onClick={() => {
              next(0);
              refresh(true);
              restart((v) => v + 1);
            }}
          >
            <RotateCcw size={14} />
            重练本题
          </button>
        </div>
      </aside>
    </div>
  );
}
