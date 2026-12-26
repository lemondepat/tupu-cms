import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Clapperboard, MousePointer2, RotateCcw, Download, Play } from 'lucide-react';
import { type Article, readLocal, writeLocal } from './data';
import { LessonFilm } from './LessonFilm';
import { WelcomeDesk, FolderTask, PairTask, TwinsTask } from './WelcomeDesk';
import { welcomeRecording } from './welcome-film';
import {
  welcomeTitle,
  welcomePath,
  welcomeSummary,
  fromUrl,
  practiceAt,
  restoreWork,
  chapterOf,
  chapterNames,
  photo,
  noon,
  workKey,
  instructions,
  type Work,
  type Scene,
} from './welcome';
import './welcome.css';

export function FirstCanvas({ article }: { article?: Article }) {
  const initial = useRef(fromUrl(location.search)).current;
  const [watch, view] = useState(initial.watching);
  const [scene, switchScene] = useState(initial.scene);
  const [work, store] = useState(() => restoreWork(readLocal(workKey, null)));
  const [sample, example] = useState<Work | undefined>(() =>
    initial.example && (initial.step > 1 || work.stage !== 'home') ? practiceAt(initial.step) : undefined,
  );
  const [offset, jump] = useState({ step: initial.step, cue: initial.cue, play: false });
  const [current, chapter] = useState(initial.step);
  const [sessionOnly, temporary] = useState(() => {
    try {
      localStorage.getItem('tupu.learn.' + workKey);
      return false;
    } catch {
      return true;
    }
  });
  const [reset, requestReset] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const custom = !!article?.video;
  const welcomeFilm = welcomeRecording(article);
  const active = sample || work;
  const step = chapterOf(active);
  const done = active.stage === 'done';
  const practice = scene === 'main';
  const related = scene === 'pair' ? 4 : !practice ? 6 : step;
  useEffect(() => {
    if (work.stage === 'home' && readLocal(workKey, null) === null) return;
    writeLocal(workKey, work);
    temporary(JSON.stringify(work) !== JSON.stringify(readLocal(workKey, null)));
  }, [work]);
  function navigate(next: Scene, film = false, n = 1, play = false, copy?: Work) {
    requestReset(false);
    switchScene(next);
    view(film);
    if (film) {
      const step = custom ? 1 : n;
      chapter(step);
      jump({ step, cue: undefined, play });
    } else if (next === 'main') example(copy);
    const url = new URL(welcomePath, location.href);
    if (film) {
      url.searchParams.set('watch', '1');
      if (!custom) url.searchParams.set('step', String(n));
    } else if (next !== 'main' || copy) {
      url.searchParams.set('drill', '1');
      if (next !== 'main') url.searchParams.set(next, '1');
      else url.searchParams.set('step', String(n));
    }
    history.replaceState(null, '', url);
    if ((panel.current?.getBoundingClientRect().top ?? 0) < 65)
      panel.current?.scrollIntoView({ block: 'start' });
  }
  const resume = () => navigate('main');
  const replay = () => navigate(scene, true, related, true);
  const practiceChapter = () => {
    if (scene === 'main' && current === step) {
      navigate('main', false, step, false, sample);
      return;
    }
    navigate('main', false, current, false, practiceAt(current));
  };
  return (
    <div className="rv wc">
      <a className="back" href="/academy">
        <ArrowLeft size={16} />
        教程学院
      </a>
      <header className="rv-head">
        <h1>{article?.title || welcomeTitle}</h1>
        <p>{article?.summary || welcomeSummary}</p>
      </header>
      <div className="rv-session" ref={panel}>
        <div className="rv-row rv-tabs">
          <div className="rv-switch">
            <button
              aria-pressed={!watch && practice}
              onClick={() => navigate('main', false, step, false, sample)}
            >
              <MousePointer2 size={16} />
              动手演练
            </button>
            <button
              aria-pressed={watch}
              onClick={() => {
                if (!watch) navigate(scene, true, related);
              }}
            >
              <Clapperboard size={16} />
              {custom ? '课程视频' : '看实录'}
              {!custom && <span aria-hidden="true">· 6 章</span>}
            </button>
          </div>
          <small className="rv-sub">电脑端流程 · 本机模拟，不上传文件，不改主站画布</small>
        </div>
        {watch && (
          <div className="rv-layout">
            <div className="rv-movie">
              <LessonFilm
                video={video}
                course={custom ? { video: article!.video, article } : { video: '', recording: welcomeFilm }}
                step={custom ? undefined : offset.step - 1}
                cueMs={custom ? undefined : offset.cue}
                playStep={!custom && offset.play ? offset.step - 1 : undefined}
                onChapter={(ch) => chapter(ch?.step || 1)}
                practice={custom ? undefined : { label: '试做这一章', open: practiceChapter }}
              />
            </div>
            <aside className="rv-coach">
              <div className="rv-row">
                <strong>{custom ? '课程视频' : '电脑端实录'}</strong>
                {!custom && <small>{current} / 6</small>}
              </div>
              <h2>{custom ? article?.title : welcomeFilm.chapters[current - 1]?.title}</h2>
              <p>{custom ? article?.summary : instructions[current - 1]}</p>
              {!custom && (
                <p className="rv-note-text">
                  点「试做这一章」可接着做，跳到其他章节会打开练习副本，保留原进度。
                </p>
              )}
              <button className="button main" onClick={() => navigate(scene, false, step, false, sample)}>
                {scene !== 'main' ? '回到加练' : active.stage === 'home' ? '开始演练' : '继续刚才的演练'}
                <ArrowRight size={16} />
              </button>
            </aside>
          </div>
        )}
        <div hidden={watch}>
          {(!practice || sample) && (
            <div className="rv-resume">
              <p>
                {!practice ? '加练 · ' : ''}
                {scene === 'pair'
                  ? '从两张叠放的照片到交付'
                  : scene === 'folder'
                    ? '找回文件夹里的画布'
                    : scene === 'twins'
                      ? '给同名稿里的定稿起个好记的名字'
                      : '章节副本 · 不影响原练习进度'}
              </p>
              <button className="rv-link" onClick={resume}>
                <RotateCcw size={14} />
                回到原练习
              </button>
            </div>
          )}
          <div className="rv-layout">
            <div className="rv-frame">
              {practice ? (
                <WelcomeDesk key={sample ? 'copy' : 'work'} work={active} set={sample ? example : store} />
              ) : scene === 'folder' ? (
                <FolderTask />
              ) : scene === 'twins' ? (
                <TwinsTask />
              ) : (
                <PairTask />
              )}
            </div>
            <aside className="rv-coach">
              {practice ? (
                <>
                  <div className="rv-row">
                    <strong>{sample ? '章节练习' : done ? '已完成' : '第一张画布'}</strong>
                    <small>{step} / 6</small>
                  </div>
                  <ol aria-label="练习进度">
                    {chapterNames.map((label, i) => (
                      <li
                        aria-label={label}
                        key={label}
                        className={done || i + 1 < step ? 'passed' : ''}
                        aria-current={!done && i + 1 === step ? 'step' : undefined}
                      />
                    ))}
                  </ol>
                  <h2>{done ? '橘猫回来了！' : chapterNames[step - 1]}</h2>
                  <p>
                    {done
                      ? '你已经能找回这张画布。接下来可以用同一张橘猫图，试着把午后的光换成夕阳。'
                      : instructions[step - 1]}
                  </p>
                  {done ? (
                    <a className="button main" href="/academy/course-basics-image-i2i?drill=1&step=5">
                      接着练图生图
                      <ArrowRight size={16} />
                    </a>
                  ) : (
                    <button className="button main" onClick={replay}>
                      <Play size={15} />
                      {custom ? '看课程视频' : '看这一步的实录'}
                    </button>
                  )}
                  {step === 5 && (
                    <p className="wc-warning">
                      试试「模拟断线」。看到「重连中…」时，最好另存重要的文字和图片，再检查标题和布局。
                    </p>
                  )}
                  <div className="wc-foot">
                    <small>
                      {sample
                        ? '章节副本仅供本次练习。'
                        : sessionOnly
                          ? '当前浏览器无法保存进度，请在本页完成。'
                          : '名称和步骤保存在此浏览器，可随时重练。'}
                    </small>
                    {reset ? (
                      <div className="rv-row">
                        <button
                          className="rv-link"
                          onClick={() => {
                            store(practiceAt());
                            resume();
                          }}
                        >
                          清空本课进度
                        </button>
                        <button className="rv-link" onClick={() => requestReset(false)}>
                          取消
                        </button>
                      </div>
                    ) : sample ? (
                      <button className="rv-link" onClick={resume}>
                        继续原练习
                        <ArrowRight size={14} />
                      </button>
                    ) : (
                      <button className="rv-link" onClick={() => requestReset(true)}>
                        <RotateCcw size={14} />
                        重新练习
                      </button>
                    )}
                  </div>
                </>
              ) : scene === 'twins' ? (
                <>
                  <h2>找出已完成的爱心拉花</h2>
                  <p>
                    两张图片都在昨天改过。点击预览，看清牛奶有没有停下来、杯里有没有完整的心形。第三张是文字稿。
                  </p>
                  <p>
                    返回后，重新搜索「未命名」。双击确认过的标题，或点它旁边的铅笔，改成带「爱心拉花」的名字。再搜新名字，点预览核对一遍。
                  </p>
                  <a className="rv-link" href="/faq?topic=welcome-twins">
                    看看同名画布怎么区分
                    <ArrowRight size={15} />
                  </a>
                </>
              ) : scene === 'pair' ? (
                <>
                  <h2>把两张图都交出去</h2>
                  <p>
                    同一次拖入的图片可能叠在一起。在只有这两张图的练习画布里，先整理，确认午后和傍晚都在，再全选下载。
                  </p>
                  <p>
                    主站「一键整理」会改变布局。已有排版时先拖开最上面那张。下载的 ZIP
                    只包含所选素材，不能用来还原画布。
                  </p>
                  <a className="rv-link" href="/help?topic=welcome-stack">
                    查看多图整理步骤
                    <ArrowRight size={15} />
                  </a>
                </>
              ) : (
                <>
                  <h2>为什么搜不到「晚霞」？</h2>
                  <p>试着在「我的空间」搜「晚霞」，再搜「门店」。点进文件夹后，看看搜索框里还剩什么。</p>
                  <p>清空搜索词，或者输入画布标题中的字。画面上的字和提示词不一定能搜到。</p>
                  <a className="rv-link" href="/faq?topic=welcome-search">
                    查看搜索排查步骤
                    <ArrowRight size={15} />
                  </a>
                </>
              )}
            </aside>
          </div>
        </div>
      </div>
      {article?.bodyHtml && (
        <div className="prose rv-prose" dangerouslySetInnerHTML={{ __html: article.bodyHtml }} />
      )}
      <div className="rv-learn">
        <section>
          <h2>再试三种常见情况</h2>
          <button className="rv-link" onClick={() => navigate('twins')}>
            三张同名稿，哪张是拉花定稿？
            <ArrowRight size={16} />
          </button>
          <button className="rv-link" onClick={() => navigate('folder')}>
            文件夹里明明有画布，怎么找不到？
            <ArrowRight size={16} />
          </button>
          <button className="rv-link" onClick={() => navigate('pair')}>
            拖入两张只见一张，整理后打包下载
            <ArrowRight size={16} />
          </button>
          <a href="/academy/asset-library">
            把橘猫带到下一张画布做海报
            <ArrowRight size={16} />
          </a>
          <a href="/faq?topic=welcome-empty">
            只改了名字就离开，还能找到吗？
            <ArrowRight size={16} />
          </a>
        </section>
        <section>
          <h2>带走随课图</h2>
          <p>两张 1200 × 896 的 JPG。回到电脑端，可以把图片直接拖进自己的画布。</p>
          <div className="wc-pics">
            {[photo, noon].map((url, i) => (
              <a key={url} download={i ? '木窗午后.jpg' : '木窗橘猫.jpg'} href={url}>
                <img src={url} alt="" />
                {i ? '午后' : '傍晚'}
                <Download size={14} />
              </a>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
