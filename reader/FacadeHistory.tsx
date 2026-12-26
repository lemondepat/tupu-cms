import { useMemo, useState } from 'react';
import { ArrowRight, Check, RotateCcw } from 'lucide-react';
import { house } from './facade-model';
import { render } from './facade-pixels';
import { PhotoView, type Tools } from './FacadeGrade';

// Both branches replay a locally observed version switch, never the learner’s
// own editor. Rebuild the three looks using the actual saved brush coordinates.
export function FacadeHistory({ study, move, update }: Tools) {
  const versions = useMemo(() => {
    const plan = house(study.engine.defaultGrade);
    return [13, -38, 16].map((temperature) => {
      const value = { ...plan, grade: { ...plan.grade, temperature } };
      return { temperature, value, photo: render(study, value).canvas };
    });
  }, [study]);
  const [stage, show] = useState<'old' | 'wrong' | 'copy' | 'choose' | 'ready' | 'done'>('old');
  const begin = stage === 'old',
    error = stage === 'wrong',
    changed = stage === 'done';
  const right = versions[error || stage === 'copy' ? 1 : changed ? 2 : 0];
  const pair = error ? [versions[0], versions[1]] : begin ? [versions[0], versions[1]] : [versions[1], right];
  const step = stage === 'copy' || stage === 'choose';
  return (
    <div className="tp-grid fc-gap">
      <div className="tp-row tp-sides">
        <strong>想接着改暖色旧稿，冷色版也要留</strong>
        <button className="tp-btn" onClick={() => show('old')}>
          <RotateCcw size={14} />
          重来
        </button>
      </div>
      <p>同一个节点先保存了暖色稿，再调成冷色。试着取回第一版，把色温从 13 调到 16。</p>
      <div className="tp-duo">
        {pair.map((v, i) => (
          <div className="fc-detail" key={i}>
            <PhotoView label={i ? '恢复练习右图' : '恢复练习左图'} photo={v.photo} />
            <div className="tp-row tp-sides">
              <span>
                {begin
                  ? ['暖色旧稿', '当前主图'][i]
                  : error
                    ? ['缩略图分支', '打开调色后'][i]
                    : i
                      ? stage === 'choose'
                        ? '选中的旧稿'
                        : '副本主图'
                      : '原节点'}
              </span>
              <b>色温 {v.temperature}</b>
            </div>
          </div>
        ))}
      </div>
      {begin ? (
        <div className="tp-row">
          <button className="tp-btn" onClick={() => show('wrong')}>
            从旧缩略图分支
          </button>
          <button className="tp-btn" onClick={() => show('copy')}>
            先复制整个节点
          </button>
        </div>
      ) : error ? (
        <div className="tp-grid tp-pad">
          <strong>两边对不上，先别保存。</strong>
          <p>
            本机这一版里，缩略图分支仍显示暖色图，打开调色却读到冷色参数。请核对编辑器的参数和画面。出现这种情况先退出，再尝试整个节点的副本。
          </p>
          <button className="tp-btn" onClick={() => show('copy')}>
            改用整个节点的副本
          </button>
        </div>
      ) : (
        <div className="tp-grid tp-pad fc-gap">
          <b>
            {stage === 'copy'
              ? '副本还有两版。先看旧稿。'
              : stage === 'choose'
                ? '单看旧稿还没切换主图。'
                : changed
                  ? '副本现在有三版，原稿保留两版。'
                  : '副本调色面板已经回到 13。'}
          </b>
          <p>
            {step
              ? '在副本的「更多操作」里打开历史版本，点选暖色那张。'
              : changed
                ? '这次调色只保存在副本。想继续练习，可以把 16 这一版带到课堂，替换当前试调。'
                : '先双击编辑稿，核对整张图片的色温，再修改。'}
          </p>
          {changed ? (
            <button
              className="tp-btn"
              onClick={() => {
                update({ draft: right.value });
                move(4);
              }}
            >
              <Check size={14} />用 16 这版继续调
            </button>
          ) : (
            <button
              className="tp-btn tp-main"
              onClick={() => show(stage === 'copy' ? 'choose' : stage === 'choose' ? 'ready' : 'done')}
            >
              {stage === 'copy' ? '在副本看暖色旧稿' : stage === 'choose' ? '设为主图' : '改到 16 并保存修改'}
              <ArrowRight size={14} />
            </button>
          )}
        </div>
      )}
      <small>按本机编辑器实测顺序演练。流程中的副本不写入主站或编辑器存档。</small>
    </div>
  );
}
