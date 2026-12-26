import { useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, BookOpen, Clapperboard, GitBranch, Play, RotateCcw } from 'lucide-react';
import { type Article, readLocal, writeLocal } from './data';
import {
  recoveryEntry,
  recoveryPath,
  recoveryWatch,
  recoveryDrill,
  recoveryTitle,
  recoverySummary,
  recoveryKey,
  type RecoveryStage,
  type RecoveryMode,
  recoveryStep,
  stageAt,
  readStage,
  tasks,
} from './recovery';
import { recoveryRecording } from './recovery-film';
import { LessonFilm } from './LessonFilm';
import { RecoveryBoard } from './RecoveryBoard';
import { RecoveryBins } from './RecoveryBins';
import { RecoveryProof } from './RecoveryProof';
import './recovery.css';

export function CanvasRecovery({ article }: { article?: Article }) {
  const entry = useRef(recoveryEntry(location.search)).current;
  const [mode, show] = useState<RecoveryMode>(entry.mode);
  const [saved, commit] = useState(() => readStage(readLocal(recoveryKey, null)));
  const [sample, preview] = useState<RecoveryStage | undefined>(() =>
    entry.extra === 'busy'
      ? 'busy'
      : entry.extra === 'late'
        ? 'target'
        : entry.sample && (entry.step > 1 || saved !== 'current')
          ? stageAt(entry.step)
          : undefined,
  );
  const [late, glitch] = useState(entry.extra === 'late');
  const [warn, ask] = useState(false);
  const [local, session] = useState(true);
  const [at, mark] = useState(entry.step);
  const [offset, seek] = useState({ step: entry.step, play: false, cue: entry.cue });
  // Keep each exercise in this tab when learners alternate between looking at a
  // version, retrieving an image and checking the two layouts. Load on first use.
  const [opened, remember] = useState(() => new Set<RecoveryMode>([entry.mode]));
  const video = useRef<HTMLVideoElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const film = recoveryRecording(article);
  const custom = !!article?.video;
  const stage = sample || saved;
  const step = recoveryStep(stage);
  const done = stage === 'done';
  const [headline, tip] =
    stage === 'busy'
      ? [
          '确认协作状态',
          '这个提示不一定代表另一位设计师正在改稿。核对当前账号和打开的页面。如果只是对照，选「恢复到新画布」。',
        ]
      : stage === 'space'
        ? ['根据封面找回原画布', '别被排在前面的副本带走。看一眼标题和缩略图，打开落日那张。']
        : done
          ? [
              '两版都在',
              '午后图和一句旧文案在历史副本里。原画布仍是落日版。试试把两个方案排在同一张图上，给店主选。',
            ]
          : tasks[step - 1];
  function write(s: RecoveryStage) {
    ask(false);
    if (sample) {
      preview(s);
      return;
    }
    commit(s);
    writeLocal(recoveryKey, s);
    session(readLocal<string | null>(recoveryKey, null) === s);
  }
  function change(next: RecoveryMode, practice = sample, play = false) {
    show(next);
    if (!opened.has(next)) remember((prior) => new Set(prior).add(next));
    ask(false);
    if (next === 'watch') {
      const n = custom ? 1 : step;
      mark(n);
      seek({ step: n, play, cue: undefined });
    }
    const path =
      next === 'watch'
        ? recoveryWatch + (custom ? '' : '&step=' + step)
        : next === 'desk'
          ? practice
            ? recoveryDrill + '&step=' + recoveryStep(practice)
            : recoveryPath
          : recoveryDrill + '&case=' + next;
    history.replaceState(null, '', path);
    if ((panel.current?.getBoundingClientRect().top ?? 0) < 72)
      panel.current?.scrollIntoView({ block: 'start' });
  }
  function tryIt() {
    if (at === step && !done) {
      change('desk');
      return;
    }
    const copy = stageAt(at);
    preview(copy);
    glitch(false);
    change('desk', copy);
  }
  function back() {
    preview(undefined);
    glitch(false);
    ask(false);
    show('desk');
    history.replaceState(null, '', recoveryPath);
    panel.current?.scrollIntoView({ block: 'start' });
  }
  const tabs: [RecoveryMode, string][] = [
    ['desk', '保留两版'],
    ['watch', custom ? '课程视频' : '看实录'],
    ['node', '找回节点'],
    ['canvas', '找回画布'],
    ['compare', '做对照图'],
  ];
  return (
    <div className="rv rc">
      <a className="back" href="/academy">
        <ArrowLeft size={16} />
        教程学院
      </a>
      <div className="rv-head">
        <h1>{article?.title || recoveryTitle}</h1>
        <p>{article?.summary || recoverySummary}</p>
      </div>
      <div className="rv-session" ref={panel}>
        <div className="rv-row rv-tabs">
          <div className="rv-switch">
            {tabs.map(([key, name]) => (
              <button
                key={key}
                aria-pressed={key === mode}
                onClick={() => {
                  if (key !== mode) change(key);
                }}
              >
                {key === 'desk' && <GitBranch size={15} />}
                {key === 'watch' && <Clapperboard size={15} />}
                {name}
                {key === 'watch' && !custom && <span aria-hidden="true">· 6 章</span>}
              </button>
            ))}
          </div>
          <small className="rv-sub">本机模拟电脑端操作，不读写你的画布和历史记录</small>
        </div>
        {mode === 'watch' && (
          <div className="rv-layout">
            <div className="rv-movie">
              <LessonFilm
                video={video}
                course={custom ? { article, video: article!.video } : { recording: film, video: '' }}
                step={custom ? undefined : offset.step - 1}
                cueMs={custom ? undefined : offset.cue}
                playStep={!custom && offset.play ? offset.step - 1 : undefined}
                onChapter={(ch) => mark(ch?.step || 1)}
                practice={custom ? undefined : { label: '试做这一章', open: tryIt }}
              />
            </div>
            <aside className="rv-coach">
              <div className="rv-row">
                <strong>{custom ? '课程视频' : '木窗猫咖 · 找回旧稿'}</strong>
                {!custom && <small>{at} / 6</small>}
              </div>
              <h2>{custom ? article?.title : film.chapters[at - 1]?.title}</h2>
              <p>{custom ? article?.summary : tasks[at - 1][1]}</p>
              {!custom && (
                <p className="rv-note-text">实录在隔离画布中完成。确认框只演示取消，另存操作使用模拟服务。</p>
              )}
              <button className="button main" onClick={() => change('desk')}>
                回到刚才的练习
                <ArrowRight size={15} />
              </button>
            </aside>
          </div>
        )}
        <div hidden={mode !== 'desk'}>
          {sample && (
            <div className="rv-resume">
              <p>{late ? '加练 · 时间没变，数字怎么变了？' : '章节副本 · 不会覆盖原练习'}</p>
              <button className="rv-link" onClick={back}>
                <RotateCcw size={14} />
                回到原练习
              </button>
            </div>
          )}
          <div className="rv-layout">
            <div className="rv-frame">
              <RecoveryBoard
                key={late ? 'late' : sample ? 'copy' : 'main'}
                stage={stage}
                set={write}
                late={late}
              />
            </div>
            <aside className="rv-coach">
              <div className="rv-row">
                <strong>
                  {done ? '已对照原稿' : stage === 'copy' ? '打开了历史副本' : '木窗猫咖 · 周末'}
                </strong>
                <small>{step} / 6</small>
              </div>
              <ol aria-label="练习进度">
                {tasks.map(([label], i) => (
                  <li
                    key={label}
                    aria-label={label}
                    aria-current={!done && step === i + 1 ? 'step' : undefined}
                    className={done || step > i + 1 ? 'passed' : ''}
                  />
                ))}
              </ol>
              <h2>{headline}</h2>
              <p>{tip}</p>
              {stage === 'warning' && (
                <p className="rv-note-text">
                  别把自动保存当成备份。需要保留两版时，取消后点「恢复到新画布」，再检查副本能否打开。
                </p>
              )}
              {done ? (
                <button className="button main" onClick={() => change('compare')}>
                  把两版排在一起
                  <ArrowRight size={16} />
                </button>
              ) : (
                <button className="button main" onClick={() => change('watch', sample, true)}>
                  <Play size={15} />
                  {custom ? '看课程视频' : '看这一步的实录'}
                </button>
              )}
              <div className="wc-foot">
                <small>
                  {sample
                    ? '副本只在本页保留。'
                    : local
                      ? '进度仅保存在当前浏览器。'
                      : '浏览器未能保存，请在本页完成。'}
                </small>
                {sample ? (
                  <button className="rv-link" onClick={back}>
                    继续原练习
                  </button>
                ) : warn ? (
                  <div className="rv-row">
                    <button
                      className="rv-link"
                      onClick={() => {
                        write('current');
                        back();
                      }}
                    >
                      清空本课进度
                    </button>
                    <button className="rv-link" onClick={() => ask(false)}>
                      暂不清空
                    </button>
                  </div>
                ) : (
                  <button className="rv-link" onClick={() => ask(true)}>
                    <RotateCcw size={14} />
                    重新练习
                  </button>
                )}
              </div>
            </aside>
          </div>
        </div>
        {(['node', 'canvas'] as const).map(
          (kind) =>
            opened.has(kind) && (
              <div hidden={mode !== kind} key={kind}>
                <RecoveryBins kind={kind} switchTo={() => change(kind === 'node' ? 'canvas' : 'node')} />
              </div>
            ),
        )}
        {opened.has('compare') && (
          <div hidden={mode !== 'compare'}>
            <RecoveryProof />
          </div>
        )}
      </div>
      {article?.bodyHtml && (
        <div className="prose rv-prose" dangerouslySetInnerHTML={{ __html: article.bodyHtml }} />
      )}
      <div className="rv-learn">
        <section>
          <h2>先看丢了什么</h2>
          <p>
            画布还在，单张图片选错了，先找节点的「历史版本」。要对照整套布局，才用画布左侧的「版本历史」。
          </p>
          <a href="/academy/asset-library?drill=1&past=1">
            只找一张旧照片
            <ArrowRight size={15} />
          </a>
          <a href="/faq?topic=recover-node">
            图片节点被删了
            <ArrowRight size={15} />
          </a>
          <a href="/help?topic=restore-canvas">
            整个画布不见了
            <ArrowRight size={15} />
          </a>
        </section>
        <section>
          <h2>别急着覆盖</h2>
          <p>只需要对照时用「恢复到新画布」。节点数量只是线索，打开后还要看文案、照片和连线。</p>
          <a href="/help?topic=keep-revision">
            <BookOpen size={15} />
            查看另存步骤
            <ArrowRight size={15} />
          </a>
          <a href={recoveryDrill + '&case=late'}>
            试试记录里的数字变了怎么办
            <ArrowRight size={15} />
          </a>
          <a href="/faq?topic=restore-busy">
            只有我，为什么提示有人在编辑？
            <ArrowRight size={15} />
          </a>
        </section>
      </div>
    </div>
  );
}
