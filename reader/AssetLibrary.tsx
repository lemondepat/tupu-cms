import { useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Clapperboard,
  MousePointer2,
  RotateCcw,
  Play,
  Sun,
  BookOpen,
} from 'lucide-react';
import { type Article, readLocal, writeLocal } from './data';
import {
  assetPath,
  assetTitle,
  assetSummary,
  assetKey,
  photos,
  actions,
  captions,
  startAsset,
  restoreAsset,
  readAssetUrl,
  stepOf,
  type AssetWork,
} from './asset-course';
import { NodeLocator } from './NodeLocator';
import { AssetDesk } from './AssetDesk';
import { AssetPoster } from './AssetPoster';
import { LessonFilm } from './LessonFilm';
import { assetRecording } from './asset-film';
import './asset-course.css';

type Mode = 'desk' | 'movie' | 'poster' | 'find';
export function AssetLibrary({ article }: { article?: Article }) {
  const entry = useRef(readAssetUrl(location.search)).current;
  const [mode, switchMode] = useState<Mode>(
    entry.watch ? 'movie' : entry.poster ? 'poster' : entry.find ? 'find' : 'desk',
  );
  const [original, commit] = useState(() => restoreAsset(readLocal(assetKey, null)));
  const [sample, snapshot] = useState<AssetWork | undefined>(() =>
    entry.past
      ? startAsset(1, 'day')
      : entry.sample && (entry.step > 1 || original.stage !== 'source')
        ? startAsset(entry.step)
        : undefined,
  );
  const work = sample || original;
  const [sessionOnly, temporary] = useState(false);
  const [at, mark] = useState(entry.step);
  const [offset, jump] = useState({ step: entry.step, play: false, cue: entry.cue });
  const [ask, confirm] = useState(false);
  const [revision, refresh] = useState(0);
  const [locator, startLocator] = useState(entry.find);
  const [poster, create] = useState(entry.poster);
  const panel = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const film = assetRecording(article);
  const custom = !!article?.video;
  const step = stepOf(work);
  const done = work.stage === 'done';
  const alt = work.version === 'day';
  const hint =
    alt && step === 1
      ? '要用午后旧图做另一版，当前落日主图要保留。右键点图，选「历史版本」，在节点历史里右键点午后缩略图。'
      : actions[step - 1];
  function save(s: AssetWork) {
    commit(s);
    writeLocal(assetKey, s);
    temporary(JSON.stringify(readLocal(assetKey, null)) !== JSON.stringify(s));
  }
  function change(next: Mode, copy = sample, n = step, play = false) {
    confirm(false);
    switchMode(next);
    if (next === 'movie') {
      const target = custom ? 1 : n;
      mark(target);
      jump({ step: target, play, cue: undefined });
    }
    if (next === 'poster') create(true);
    if (next === 'find') startLocator(true);
    if (next === 'desk' && copy !== sample) {
      snapshot(copy);
      refresh((i) => i + 1);
    }
    const u = new URL(assetPath, location.href);
    if (next === 'movie') {
      u.searchParams.set('watch', '1');
      if (!custom) u.searchParams.set('step', String(n));
    } else if (next === 'find') {
      u.searchParams.set('drill', '1');
      u.searchParams.set('find', '1');
    } else if (next === 'poster' || copy) {
      u.searchParams.set('drill', '1');
      if (next === 'poster') {
        u.searchParams.set('poster', '1');
        if (copy?.version === 'day') u.searchParams.set('past', '1');
      } else if (copy?.version === 'day') u.searchParams.set('past', '1');
      else u.searchParams.set('step', String(n));
    }
    history.replaceState(null, '', u);
    if ((panel.current?.getBoundingClientRect().top ?? 0) < 72)
      panel.current?.scrollIntoView({ block: 'start' });
  }
  function back() {
    snapshot(undefined);
    confirm(false);
    refresh((i) => i + 1);
    switchMode('desk');
    history.replaceState(null, '', assetPath);
    if ((panel.current?.getBoundingClientRect().top ?? 0) < 72)
      panel.current?.scrollIntoView({ block: 'start' });
  }
  function practice() {
    if (at === step && !alt && !done) change('desk');
    else change('desk', startAsset(at), at);
  }
  return (
    <div className="rv ac">
      <a className="back" href="/academy">
        <ArrowLeft size={16} />
        教程学院
      </a>
      <div className="rv-head">
        <h1>{article?.title || assetTitle}</h1>
        <p>{article?.summary || assetSummary}</p>
      </div>
      <div className="rv-session" ref={panel}>
        <div className="rv-row rv-tabs">
          <div className="rv-switch">
            <button aria-pressed={mode === 'desk'} onClick={() => change('desk')}>
              <MousePointer2 size={16} />
              跨画布练习
            </button>
            <button
              aria-pressed={mode === 'movie'}
              onClick={() => {
                if (mode !== 'movie') change('movie');
              }}
            >
              <Clapperboard size={16} />
              {custom ? '课程视频' : '看实录'}
              {!custom && <span aria-hidden="true">· 6 章</span>}
            </button>
            <button aria-pressed={mode === 'find'} onClick={() => change('find')}>
              节点导航
            </button>
            <button aria-pressed={mode === 'poster'} onClick={() => change('poster')}>
              做海报
            </button>
          </div>
          <small className="rv-sub">电脑端流程 · 本机模拟，不会在主站创建收藏或上传文件</small>
        </div>
        {mode === 'movie' && (
          <div className="rv-layout">
            <div className="rv-movie">
              <LessonFilm
                video={video}
                course={custom ? { article, video: article!.video } : { recording: film, video: '' }}
                step={custom ? undefined : offset.step - 1}
                cueMs={custom ? undefined : offset.cue}
                playStep={!custom && offset.play ? offset.step - 1 : undefined}
                onChapter={(c) => mark(c?.step || 1)}
                practice={custom ? undefined : { label: '试做这一章', open: practice }}
              />
            </div>
            <aside className="rv-coach">
              <div className="rv-row">
                <strong>{custom ? '课程视频' : '木窗猫咖 · 取图实录'}</strong>
                {!custom && <small>{at} / 6</small>}
              </div>
              <h2>{custom ? article?.title : film.chapters[at - 1]?.title}</h2>
              <p>{custom ? article?.summary : actions[at - 1]}</p>
              {!custom && (
                <p className="rv-note-text">点「试做这一章」接着做。跳到其他章节时，练习副本会保留原进度。</p>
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
              <p>{alt ? '加练 · 取午后旧稿，保留落日主图' : '章节副本 · 不影响原练习进度'}</p>
              <button className="rv-link" onClick={back}>
                <RotateCcw size={14} />
                回到原练习
              </button>
            </div>
          )}
          <div className="rv-layout">
            <div className="rv-frame">
              <AssetDesk key={revision} work={work} set={sample ? snapshot : save} />
            </div>
            <aside className="rv-coach">
              <div className="rv-row">
                <strong>{done ? '已取回照片' : alt ? '午后旧稿' : '落日定稿'}</strong>
                <small>{step} / 6</small>
              </div>
              <ol aria-label="练习进度">
                {captions.map((title, i) => (
                  <li
                    key={title}
                    aria-label={title}
                    aria-current={!done && step === i + 1 ? 'step' : undefined}
                    className={done || i + 1 < step ? 'passed' : ''}
                  />
                ))}
              </ol>
              <h2>{done ? '拿到的是哪一版？' : captions[step - 1]}</h2>
              <p>
                {done
                  ? '你把' +
                    photos[work.version].name +
                    '的图带到了海报画布。原图的名字、提示词、模型、上游连线和版本历史没有跟着这次拖放一起过来。'
                  : hint}
              </p>
              {done ? (
                <button className="button main" onClick={() => change('poster')}>
                  用这张图做海报
                  <ArrowRight size={16} />
                </button>
              ) : (
                <button className="button main" onClick={() => change('movie', sample, step, true)}>
                  <Play size={15} />
                  {custom ? '看课程视频' : alt && step === 1 ? '对照落日主图的操作' : '看这一步的实录'}
                </button>
              )}
              <div className="wc-foot">
                <small>
                  {sample
                    ? '副本仅留在本页。'
                    : sessionOnly
                      ? '此浏览器未能保存。请在本页完成。'
                      : '仅在当前浏览器记录文件夹名与练习进度。'}
                </small>
                {sample ? (
                  <button className="rv-link" onClick={back}>
                    继续原练习
                    <ArrowRight size={14} />
                  </button>
                ) : ask ? (
                  <div className="rv-row">
                    <button
                      className="rv-link"
                      onClick={() => {
                        save(startAsset());
                        back();
                      }}
                    >
                      清空本课进度
                    </button>
                    <button className="rv-link" onClick={() => confirm(false)}>
                      取消
                    </button>
                  </div>
                ) : (
                  <button className="rv-link" onClick={() => confirm(true)}>
                    <RotateCcw size={14} />
                    重新练习
                  </button>
                )}
              </div>
            </aside>
          </div>
        </div>
        {locator && (
          <div hidden={mode !== 'find'}>
            <NodeLocator
              practice={(pin) => change('desk', { ...startAsset(1), pin }, 1)}
              watch={custom ? undefined : () => change('movie', sample, 1, true)}
            />
          </div>
        )}
        {poster && (
          <div hidden={mode !== 'poster'}>
            <div className="rv-resume">
              <p>
                {done
                  ? '已取回' + photos[work.version].name + '照片，换图排版不会改动练习结果。'
                  : '随课底图为' + photos[work.version].name + '版。换图排版不会改动取图练习。'}
              </p>
              <button className="rv-link" onClick={() => change('desk')}>
                <ArrowLeft size={14} />
                返回取图练习
              </button>
            </div>
            <AssetPoster version={work.version} />
          </div>
        )}
      </div>
      {article?.bodyHtml && (
        <div className="prose rv-prose" dangerouslySetInnerHTML={{ __html: article.bodyHtml }} />
      )}
      <div className="rv-learn">
        <section>
          <h2>同一张图，三种保存方式</h2>
          <p>
            「收藏节点」方便在这张画布里定位，协作者也可能看到标记。图片上的星标会存到数字资产的「收藏」里。要挑文件夹，右键选「加入数字资产」。
          </p>
          <button className="rv-link" onClick={() => change('desk', startAsset(1, 'day'), 1)}>
            <Sun size={16} />
            改用历史里的午后图 <ArrowRight size={15} />
          </button>
          <a href="/faq?topic=asset-star">
            收藏过的图为什么找不到？
            <ArrowRight size={15} />
          </a>
        </section>
        <section>
          <h2>把照片用起来</h2>
          <a href="/academy/first-canvas">
            <BookOpen size={15} />
            先建一张自己的画布
            <ArrowRight size={15} />
          </a>
          <a href="/academy/canvas-recovery">
            对照上周的布局，保留今天的稿子
            <ArrowRight size={15} />
          </a>
          <a href="/help?topic=reuse-assets">
            跨画布取图步骤
            <ArrowRight size={15} />
          </a>
          <a href="/faq?topic=asset-prompt">
            新节点为什么没有提示词？
            <ArrowRight size={15} />
          </a>
          <a href="/academy/course-design-poster-layout?drill=1&step=5">
            继续练习图文排版
            <ArrowRight size={15} />
          </a>
        </section>
      </div>
    </div>
  );
}
