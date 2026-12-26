import { useState } from 'react';
import { ArrowLeft, ChevronDown, Copy, GitBranch, Images, RotateCcw, X } from 'lucide-react';
import { currentLine, duplicate, oldLine, project, scenes, versions, type RecoveryStage } from './recovery';

export function Graph({ old = false }: { old?: boolean }) {
  return (
    <div className={'rc-graph' + (old ? ' rc-old' : '')}>
      <div>
        <small>海报文案</small>
        <span>{old ? oldLine : currentLine}</span>
      </div>
      <div>
        <small>{old ? '午后主图' : '落日主图'}</small>
        <img alt={old ? '午后橘猫' : '落日橘猫'} src={old ? scenes.noon : scenes.sunset} />
      </div>
      {old && (
        <div>
          <small>备选图</small>
          <img alt="浅色窗台橘猫" src={scenes.spare} />
        </div>
      )}
    </div>
  );
}

export function RecoveryBoard({
  stage,
  set,
  late,
}: {
  stage: RecoveryStage;
  set: (s: RecoveryStage) => void;
  late: boolean;
}) {
  const [note, say] = useState('');
  const [uncertain, doubt] = useState(late);
  const [warned, mark] = useState(false);
  const go = (s: RecoveryStage) => {
    set(s);
    say('');
  };
  const space = stage === 'space';
  const done = stage === 'done';
  const copy = stage === 'copy';
  const panel = !['current', 'done', 'copy', 'space'].includes(stage);
  const warn = stage === 'warning';
  const busy = stage === 'busy';
  const chosen =
    stage === 'recent' ? 0 : stage === 'early' ? 2 : ['current', 'list'].includes(stage) ? -1 : 1;
  const message =
    note ||
    (uncertain && stage === 'target'
      ? '练习情境：这一行刚才还是 3 个节点，切换后数字变了。先收起，再重新展开这条记录。'
      : warn
        ? '只在这里读提示。要同时保留两版，请点「取消」。'
        : busy
          ? '本次模拟收到协作提示。先核对现稿，不要反复覆盖。'
          : stage === 'ready'
            ? '已取消覆盖。现在把这一版另存出来。'
            : stage === 'target'
              ? '两张图加一段文案。核对这一版的结构，再决定如何恢复。'
              : stage === 'recent'
                ? '只有两个节点。上周的备选图还没找到，再看下一条。'
                : stage === 'early'
                  ? '这一版只有一个节点，试着展开上面一条。'
                  : stage === 'list'
                    ? '展开一条记录，查找 3 个节点、1 条连线的版本。'
                    : copy
                      ? '标题末尾有「历史副本」。午后图、文案和备选图都在。点「返回」核对原稿。'
                      : done
                        ? '确认完成。落日主图还在，文案还是「落日场，周末见」。'
                        : '当前稿是落日版。要对照整张画布，请打开「版本历史」。');
  const back = () => (copy ? go('space') : say('先保留眼前的落日稿，打开版本历史。'));
  const cancel = () => go('ready');
  if (space)
    return (
      <div className="wc-space ac-hub rc-hub">
        <div className="wc-bar">
          <small>设计空间</small>我的空间
        </div>
        <div className="wc-shelf">
          <h2>全部画布</h2>
          <div className="ac-pair">
            <button onClick={() => go('copy')}>
              <img src={scenes.noon} alt="" />
              {duplicate}
              <small>刚刚</small>
            </button>
            <button onClick={() => go('done')}>
              <img src={scenes.sunset} alt="" />
              {project}
              <small>2 小时前</small>
            </button>
          </div>
        </div>
        <div className="wc-message" role="status">
          看缩略图和画布名。打开原来那张落日稿。
        </div>
      </div>
    );
  return (
    <div
      className="wc-board rc-board"
      onKeyDown={(e) => {
        if (e.key !== 'Escape') return;
        if (warn) cancel();
        else if (panel) go('current');
      }}
    >
      <div className="wc-bar">
        {!warn && !done && (
          <button aria-label="返回我的空间" onClick={back}>
            <ArrowLeft size={15} />
            返回
          </button>
        )}
        <b>{copy ? duplicate : project}</b>
        <small>已自动保存</small>
      </div>
      <div className="rc-table">
        {!panel && !copy && !done && (
          <div className="rc-tools">
            <button onClick={() => say('历史素材可以查这张画布用过的图。找旧布局要点「版本历史」。')}>
              <Images size={16} />
              历史素材
            </button>
            <button onClick={() => go('list')}>
              <GitBranch size={15} />
              版本历史
            </button>
          </div>
        )}
        {panel && !warn && (
          <div className="rc-timeline" aria-label="画布版本历史" role="group">
            <div className="rv-row">
              <strong>版本历史</strong>
              <button aria-label="关闭版本历史" onClick={() => go('current')}>
                <X size={15} />
              </button>
            </div>
            {busy && (
              <div role="alert" className="rc-halt">
                有协作者正在编辑，请让所有人退出后再恢复
              </div>
            )}
            {versions.map(({ time, size, nodes, edges }, i) => {
              const active = chosen === i;
              const changing = uncertain && i === 1;
              const wrong = () => say('目标是 12/12 15:30 的午后版。先把节点和连线数量对上。');
              return (
                <div className={'rc-entry' + (active ? ' rc-selected' : '')} key={time}>
                  <button
                    className="rc-time"
                    aria-label={time}
                    aria-expanded={active}
                    onClick={() => {
                      if (active && i === 1 && uncertain) {
                        doubt(false);
                        mark(true);
                      }
                      go(active ? 'list' : i === 1 ? 'target' : i === 0 ? 'recent' : 'early');
                    }}
                  >
                    <GitBranch size={15} />
                    <span>
                      {time}
                      <small>木窗设计师 · {size}</small>
                    </span>
                    <ChevronDown size={16} />
                  </button>
                  {active && (
                    <div className="rc-detail">
                      <div>
                        {changing ? 2 : nodes} 个节点 · {changing ? 0 : edges} 条连线
                      </div>
                      {changing ? (
                        <button
                          className="rc-bright"
                          onClick={() => {
                            doubt(false);
                            mark(true);
                            go('list');
                          }}
                        >
                          收起记录，重新核对
                        </button>
                      ) : (
                        <>
                          {i === 1 && warned && <small>已重新展开。先另存，打开副本核对画面。</small>}
                          <div>
                            <button
                              onClick={
                                i === 1
                                  ? () =>
                                      busy
                                        ? say('请先确认协作状态。只想对照，选「恢复到新画布」。')
                                        : go('warning')
                                  : wrong
                              }
                            >
                              <RotateCcw size={13} />
                              恢复此版本
                            </button>
                            <button onClick={i === 1 ? () => go('copy') : wrong}>
                              <Copy size={13} />
                              恢复到新画布
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
        <Graph old={copy} />
        {warn && (
          <div className="rc-cover">
            <div className="rc-alert" role="group" aria-label="覆盖提示">
              <strong>恢复到「12/12 15:30」这一版？</strong>
              <p>当前画布内容会被这一版覆盖。需要同时保留两稿，请取消后选「恢复到新画布」。</p>
              <div>
                <button autoFocus onClick={cancel}>
                  取消
                </button>
                <button className="rc-bright" onClick={() => go('busy')}>
                  恢复此版本
                </button>
              </div>
              <small>课堂模拟。点「恢复此版本」可演练遇到协作者时怎么办。</small>
            </div>
          </div>
        )}
      </div>
      <div className="wc-message" role="status">
        {message}
      </div>
    </div>
  );
}
