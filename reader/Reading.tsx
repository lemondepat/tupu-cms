import { ToolbarLab } from './ToolbarLab';
import { toolbarId } from './toolbar-model';
import {CatLab} from './CatLab';
import {catId} from './cat-model';
import { FacadeLab } from './FacadeLab';
import {facadeId} from './facade-model';
import { TulipLab } from './TulipLab';
import { tulipId } from './tulip';
import { CitrusLab } from './CitrusLab';
import { citrusId } from './citrus-model';
import { DepthLab } from './DepthLab';
import { depthId } from './depth-model';
import { FrameLab } from './FrameLab';
import { framesId } from './frames';
import { SketchLab } from './SketchLab';
import { sketchId } from './sketch';
import { PetalLab } from './PetalLab';
import { isPetal, splitId } from './petal';
import { useEffect, useRef, useState, type RefObject } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  AudioLines,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clipboard,
  Clock3,
  Headphones,
  List,
  MousePointerClick,
  Pause,
  Play,
  RotateCcw,
} from 'lucide-react';
import { VideoExample, Checkpoint } from './VideoPractice';
import { Cards } from './Academy';
import { LessonFilm, chaptersFor } from './LessonFilm';
import { Drill, resumeDrill } from './Drill';
import { CanvasKit } from './CanvasKit';
import { PathLink } from './Paths';
import { ReferenceDrill, flippedGuide, savedReference } from './ReferenceDrill';
import { Lamp, lampResume } from './Lamp';
import { AgentPitch, pitchResume, setPitchTab } from './AgentPitch';
import { AgentPrep, prepResume, openBrief } from './AgentPrep';
import { ProofLab, proofResume } from './ProofLab';
import { proofId } from './proof';
import { pitchId, agentId, bloomId, referenceId, lampId, voiceId, hasDrill, hasChapterDrill } from './data';
import Voice, { voiceResume } from './Voice';
import { Bloom, bloomResume } from './Bloom';
import { lessonReferences } from './SupportCatalog';
import { pieces } from './collections';
import {
  type Article,
  type Course,
  type Lesson,
  type Portal,
  type Progress,
  type Step,
  practiceURL,
  progress,
  writeLocal,
  sections,
} from './data';
import './reading.css';

function Copy({ text }: { text: string }) {
  const [label, set] = useState('复制提示词');
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      set('已复制');
    } catch {
      set('请选中提示词手动复制');
    }
    setTimeout(() => set('复制提示词'), 2200);
  }
  return (
    <div className="example">
      <p>{text}</p>
      <button onClick={copy}>
        <Clipboard size={14} />
        {label}
      </button>
    </div>
  );
}

function Narration({ step, video }: { step: Step; video: RefObject<HTMLVideoElement> }) {
  const audio = useRef<HTMLAudioElement>(null);
  const [listening, set] = useState(false);
  const [error, fail] = useState(false);
  useEffect(() => {
    const node = audio.current;
    if (!node) return;
    let restore: (() => void) | undefined;
    function stop() {
      restore?.();
      restore = undefined;
    }
    function accompany() {
      const demo = video.current;
      if (!demo) return;
      // 仅循环课程自带的短片，较长的教学视频保留自己的声音和播放进度。
      if (!demo.dataset.example) {
        demo.pause();
        return;
      }
      const { muted, loop } = demo;
      demo.dataset.narrating = 'true';
      demo.muted = true;
      demo.loop = true;
      restore = () => {
        demo.pause();
        delete demo.dataset.narrating;
        demo.muted = muted;
        demo.loop = loop;
      };
      demo.play().catch(stop);
    }
    node.addEventListener('play', accompany);
    node.addEventListener('pause', stop);
    return () => {
      node.removeEventListener('play', accompany);
      node.removeEventListener('pause', stop);
      node.pause();
      stop();
    };
  }, [video]);
  if (!step.audio) return null;
  function toggle() {
    const node = audio.current;
    if (!node) return;
    if (node.paused) {
      node.play().catch((e) => {
        if (e.name !== 'AbortError') fail(true);
      });
    } else node.pause();
  }
  return (
    <>
      <audio
        ref={audio}
        src={step.audio}
        preload="none"
        onPlay={() => set(true)}
        onPause={() => set(false)}
        onError={() => fail(true)}
      />
      <button className="listen" disabled={error} onClick={toggle}>
        {listening ? <Pause size={15} /> : <Headphones size={16} />}
        {error ? '配音暂不可用' : listening ? '暂停讲解' : '听讲解'}
      </button>
    </>
  );
}

function Launch({ path }: { path: string }) {
  return (
    <div className="launch">
      <a className="button main" href={practiceURL(path)} target="_blank" rel="noopener noreferrer">
        <MousePointerClick size={18} />
        进入画布跟练 <ArrowUpRight size={16} />
      </a>
      <p>请在电脑上使用已开通互动课程的账号登录主站。</p>
    </div>
  );
}

function Coach({
  course,
  lesson,
  record,
  go,
  video,
  playStep,
}: {
  course: Course;
  lesson: Lesson;
  record: Progress;
  go: (p: Progress) => void;
  playStep?: () => void;
  video: RefObject<HTMLVideoElement>;
}) {
  const { steps } = lesson,
    { step, done } = record;
  const current = steps[step];
  const [finished, finish] = useState(done.length === steps.length);
  const [outline, show] = useState(false);
  const panel = useRef<HTMLElement>(null);
  function jump(index: number) {
    finish(false);
    show(false);
    go({ step: index, done });
  }
  function next() {
    const completed = [...new Set([...done, step])];
    const end = completed.length === steps.length;
    const following = step < steps.length - 1 ? step + 1 : steps.findIndex((_, i) => !completed.includes(i));
    finish(end);
    go({ step: end ? step : following, done: completed });
  }
  useEffect(() => {
    if (done.length < steps.length) finish(false);
    const scroller = panel.current?.querySelector('.step-text');
    if (scroller) scroller.scrollTop = 0;
  }, [step]);
  return (
    <aside className="coach" ref={panel} aria-label="互动跟练">
      <div className="coach-head">
        <h2>互动跟练</h2>
        <button aria-expanded={outline} onClick={() => show(!outline)}>
          <List size={17} />
          课程目录 <ChevronDown size={14} />
        </button>
      </div>
      <div className="progress-row" aria-label={'已跟读 ' + done.length + ' 步，共 ' + steps.length + ' 步'}>
        {steps.map((s, i) => (
          <button
            key={i}
            className={done.includes(i) ? 'done' : ''}
            aria-label={'第 ' + (i + 1) + ' 步 ' + s.title}
            title={s.title}
            aria-current={!finished && i === step ? 'step' : undefined}
            onClick={() => jump(i)}
          />
        ))}
      </div>
      {outline ? (
        <div className="syllabus">
          {steps.map((s, i) => (
            <button key={i} onClick={() => jump(i)} aria-current={i === step ? 'step' : undefined}>
              {done.includes(i) ? <CheckCircle2 size={16} /> : <span>{i + 1}</span>}
              {s.title}
            </button>
          ))}
        </div>
      ) : finished ? (
        <div className="congrats">
          <CheckCircle2 size={38} />
          <h3>本节步骤已读完</h3>
          <p>接下来可以在画布上实际操作。主站会单独记录你的练习进度。</p>
          <button
            className="button subtle"
            onClick={() => {
              finish(false);
              go({ step: 0, done: [] });
            }}
          >
            <RotateCcw size={15} />
            重新跟读
          </button>
        </div>
      ) : (
        <>
          <div className="step-text">
            <div className="step-index">
              <span>
                第 {step + 1} / {steps.length} 步
              </span>
              <div className="step-tools">
                <Narration key={step} step={current} video={video} />
                {playStep && (
                  <button className="listen" onClick={playStep}>
                    <Play size={14} />
                    看本步示范
                  </button>
                )}
              </div>
            </div>
            <h3 aria-live="polite">{current.title}</h3>
            <p>{current.body}</p>
            {current.items?.map((item, i) => (
              <div className="point" key={i}>
                <b>{item.label}</b>
                {item.detail}
              </div>
            ))}
            {current.prompt && <Copy text={current.prompt} />}
          </div>
          <div className="step-actions">
            <button className="button subtle" disabled={!step} onClick={() => jump(step - 1)}>
              <ChevronLeft size={16} />
              上一步
            </button>
            <button className="button main" onClick={next}>
              {step === steps.length - 1 ? '完成这一步' : '下一步'}
              <ChevronRight size={16} />
            </button>
          </div>
        </>
      )}
      <Launch path={course.article?.practicePath || lesson.path} />
    </aside>
  );
}

function Classroom({ course }: { course: Course }) {
  const { lesson, article, cover, video: src } = course;
  const params = new URLSearchParams(location.search);
  const paired = hasDrill(course);
  const lamp = lesson?.id === lampId;
  const prep = lesson?.id === agentId;
  const proof = lesson?.id === proofId;
  const petal = isPetal(lesson?.id);
  const sketch = lesson?.id === sketchId;
  const frames = lesson?.id === framesId && !article?.video;
  const depth = lesson?.id === depthId && !article?.video;
  const toolbar = lesson?.id === toolbarId && !article?.video;
  const cat=lesson?.id===catId && !article?.video;
  const facade = lesson?.id === facadeId && !article?.video;
  const tulip = lesson?.id === tulipId && !article?.video;
  const citrus = lesson?.id === citrusId && !article?.video;
  const pairedStudio = hasChapterDrill(course);
  const lastStudioStep = useRef<number>();
  const pitch = lesson?.id === pitchId;
  const AgentProject = prep ? AgentPrep : pitch ? AgentPitch : undefined;
  const voice = lesson?.id === voiceId;
  const [voiceOpened, openVoice] = useState(() => voice && params.has('drill'));
  const references = lesson?.id === referenceId;
  const [reversed, reverse] = useState(() => references && savedReference() === 'reversed');
  const [refStep, setRefStep] = useState(() =>
    params.has('poster') ? 12 : references && savedReference() ? 10 : 5,
  );
  const flower = lesson?.id === bloomId;
  const chapters = chaptersFor(course);
  const film = Boolean((src || course.recording) && chapters.length);
  function drillStart() {
    if (pairedStudio) {
      if (toolbar && params.has('barfilm')) return 2;
      if (cat && params.has('catfilm')) return 13;
      if (facade && params.has('gradefilm')) return 4;
      if (tulip && params.has('boardfilm')) return 4;
      if (citrus && params.has('typefilm')) return 12;
      if (depth && params.has('studio')) return 8;
      if (frames && params.has('extract')) return 14;
      if (petal && params.has('inspect')) return lesson?.id === splitId ? 4 : 5;
      const i = Number(params.get('step')) - 1;
      return lesson?.steps[i]
        ? i
        : (lastStudioStep.current ?? (cat || frames ? 4 : depth ? 5 : citrus ? 9 : (tulip || facade) ? 4 : 2));
    }
    if (proof) return proofResume();
    if (prep) return prepResume();
    if (pitch) return pitchResume();
    if (voice) return voiceResume();
    if (lamp) return lampResume();
    if (references) return refStep;
    if (flower) return bloomResume() - 1;
    return resumeDrill();
  }
  function practiceLabel() {
    if (backToDrill) return '返回刚才的练习';
    if (pairedStudio) return '试做这一章';
    if (proof) return '试做香水选稿';
    if (prep) return '试查素材引用';
    if (pitch) return '试做音箱提案';
    if (voice) return '试做短片配音';
    if (lamp) return '试做台灯配色';
    if (references) return '练习多图参考';
    if (flower) return '试做花展海报';
    return '练习视频换背景';
  }
  const [mode, choose] = useState(
    paired
      ? params.has('drill')
        ? 'drill'
        : params.has('watch') && film
          ? 'watch'
          : 'example'
      : film
        ? 'watch'
        : 'example',
  );
  const [record, setRecord] = useState(() => {
    const saved = progress(course),
      to = Number(params.get('step')) - 1;
    if (mode === 'drill') return { ...saved, step: drillStart() };
    return lesson?.steps[to] ? { ...saved, step: to } : saved;
  });
  const video = useRef<HTMLVideoElement>(null);
  const step = lesson?.steps[record.step];
  const image = step?.image || cover;
  function go(next: Progress) {
    writeLocal('progress.' + course.id, next);
    setRecord(next);
  }
  const [singleChapter, requestClip] = useState<{ step: number; returnToDrill: boolean }>();
  const backToDrill = singleChapter?.returnToDrill && singleChapter.step === record.step;
  function switchMode(next: 'example' | 'watch' | 'drill', index?: number, clip = false) {
    requestClip(clip ? { step: record.step, returnToDrill: mode === 'drill' } : undefined);
    if (pairedStudio && mode === 'drill') lastStudioStep.current = record.step;
    if (pairedStudio && mode === 'drill' && next === 'drill') return;
    if (voice && next === 'drill') openVoice(true);
    if (mode === 'watch' && next === 'drill') {
      if (backToDrill || proof || pairedStudio) index = record.step;
      else if (pitch && record.step <= 5) {
        const plugin = record.step >= 4;
        setPitchTab(plugin);
        index = record.step;
      } else if (prep) {
        openBrief();
        index = record.step;
      }
    }
    choose(next);
    if (index !== undefined) go({ ...record, step: index });
    const url = new URL(location.href);
    for (const key of [
      'watch',
      'drill',
      'step',
      'cue',
      'inspect',
      'gallery',
      'chapter',
      'extract',
      'studio',
      'barfilm',
      'catfilm',
      'gradefilm',
      'editor',
      'boardfilm',
      'typefilm',
      'batch',
    ])
      url.searchParams.delete(key);
    if (next !== 'example') url.searchParams.set(next, '1');
    history.replaceState(null, '', url);
    const room = document.querySelector('.classroom');
    if (room && room.getBoundingClientRect().top < 0) room.scrollIntoView({ block: 'start' });
  }
  useEffect(() => {
    if (lesson && (params.has('practice') || params.has('watch') || params.has('drill'))) {
      writeLocal('progress.' + course.id, record);
      if (matchMedia('(max-width: 850px), (max-height: 920px)').matches)
        document.querySelector('.classroom')?.scrollIntoView();
    }
  }, []);
  if (!lesson && !src && !cover && !article?.practicePath && !article?.canvasPath) return null;
  return (
    <>
      {paired && (
        <div className="film-modes">
          <button aria-pressed={mode === 'example'} onClick={() => switchMode('example')}>
            <Play size={15} />
            效果对比
          </button>
          {film && (
            <button aria-pressed={mode === 'watch'} onClick={() => switchMode('watch')}>
              <BookOpen size={16} />
              完整教学<span> · {chapters.length} 章</span>
            </button>
          )}
          <button aria-pressed={mode === 'drill'} onClick={() => switchMode('drill', drillStart())}>
            <MousePointerClick size={16} />
            动手演练
          </button>
          <a href="#example-canvas">
            领取练习素材 <ArrowRight size={14} />
          </a>
        </div>
      )}
      <div
        className={'classroom' + (!lesson ? ' solo' : '')}
        onPlayCapture={
          frames || depth || citrus || tulip || facade || cat || toolbar
            ? (event) => {
                // The secondary film and personal clip have their own players.
                const playing = event.target;
                if (!(playing instanceof HTMLMediaElement)) return;
                for (const media of event.currentTarget.querySelectorAll<HTMLMediaElement>('audio,video')) {
                  if (media !== playing && !media.paused) media.pause();
                }
              }
            : undefined
        }
      >
        <div className="demo">
          {references && (
            <div hidden={mode === 'watch'}>
              <ReferenceDrill
                exercise={mode === 'drill'}
                reversed={reversed}
                reverse={reverse}
                start={() => switchMode('drill', drillStart())}
                move={(index) => {
                  setRefStep(index);
                  go({ ...record, step: index });
                }}
                watch={film ? (index) => switchMode('watch', index) : undefined}
              />
            </div>
          )}
          {voice && voiceOpened && (
            <Voice
              active={mode === 'drill'}
              move={(index) => go({ ...record, step: index })}
              watch={film ? (index) => switchMode('watch', index) : undefined}
            />
          )}
          {proof && (
            <ProofLab
              active={mode !== 'watch'}
              exercise={mode === 'drill'}
              step={record.step}
              start={() => switchMode('drill', drillStart())}
              move={(index) => go({ ...record, step: index })}
              watch={film ? (index) => switchMode('watch', index) : undefined}
            />
          )}
          {toolbar && lesson && (
            <ToolbarLab
              active={mode !== 'watch'}
              exercise={mode === 'drill'}
              step={record.step}
              start={(i) => switchMode('drill', i)}
              move={(i) => go({ ...record, step: i })}
              watch={film ? (i) => switchMode('watch', i, true) : undefined}
            />
          )}
          {cat && lesson && (
            <CatLab
              active={mode !== 'watch'}
              exercise={mode === 'drill'}
              step={record.step}
              start={() => switchMode('drill', drillStart())}
              move={(i) => go({ ...record, step: i })}
              watch={film ? (i) => switchMode('watch', i, true) : undefined}
            />
          )}
          {facade && lesson && (
            <FacadeLab
              active={mode !== 'watch'}
              exercise={mode === 'drill'}
              step={record.step}
              start={() => switchMode('drill', drillStart())}
              move={(i) => go({ ...record, step: i })}
              watch={film ? (i) => switchMode('watch', i, true) : undefined}
            />
          )}
          {tulip && lesson && (
            <TulipLab
              active={mode !== 'watch'}
              exercise={mode === 'drill'}
              step={record.step}
              start={() => switchMode('drill', drillStart())}
              move={(i) => go({ ...record, step: i })}
              watch={film ? (i) => switchMode('watch', i, true) : undefined}
            />
          )}
          {citrus && lesson && (
            <CitrusLab
              guide={lesson.steps[8]?.prompt || ''}
              active={mode !== 'watch'}
              exercise={mode === 'drill'}
              step={record.step}
              start={() => switchMode('drill', drillStart())}
              move={(i) => go({ ...record, step: i })}
              watch={film ? (i) => switchMode('watch', i, true) : undefined}
            />
          )}
          {depth && lesson && (
            <DepthLab
              guide={lesson.steps[6]?.prompt || ''}
              active={mode !== 'watch'}
              exercise={mode === 'drill'}
              step={record.step}
              start={() => switchMode('drill', drillStart())}
              move={(i) => go({ ...record, step: i })}
              watch={film ? (i) => switchMode('watch', i, true) : undefined}
            />
          )}
          {frames && lesson && (
            <FrameLab
              guide={lesson.steps[8]?.prompt || ''}
              active={mode !== 'watch'}
              exercise={mode === 'drill'}
              step={record.step}
              start={() => switchMode('drill', drillStart())}
              move={(i) => go({ ...record, step: i })}
              watch={film ? (i) => switchMode('watch', i, true) : undefined}
            />
          )}
          {sketch && lesson && (
            <SketchLab
              guide={lesson.steps[7]?.prompt || ''}
              active={mode !== 'watch'}
              exercise={mode === 'drill'}
              step={record.step}
              start={() => switchMode('drill', drillStart())}
              move={(i) => go({ ...record, step: i })}
              watch={film ? (i) => switchMode('watch', i, true) : undefined}
            />
          )}
          {petal && lesson && (
            <PetalLab
              lesson={lesson}
              active={mode !== 'watch'}
              exercise={mode === 'drill'}
              step={record.step}
              start={() => switchMode('drill', drillStart())}
              move={(i) => go({ ...record, step: i })}
              watch={film ? (i) => switchMode('watch', i, true) : undefined}
            />
          )}
          {(proof || pairedStudio) && mode !== 'watch' ? null : AgentProject && mode !== 'watch' ? (
            <AgentProject
              exercise={mode === 'drill'}
              move={(index) => go({ ...record, step: index })}
              start={() => switchMode('drill', drillStart())}
              watch={film ? (index) => switchMode('watch', index) : undefined}
            />
          ) : voice && mode === 'drill' ? null : lamp && mode !== 'watch' ? (
            <Lamp
              exercise={mode === 'drill'}
              move={(index) => go({ ...record, step: index })}
              start={() => switchMode('drill', drillStart())}
              watch={film ? (index) => switchMode('watch', index) : undefined}
            />
          ) : references && mode !== 'watch' ? null : flower && mode !== 'watch' ? (
            <Bloom
              exercise={mode === 'drill'}
              start={() => switchMode('drill', drillStart())}
              watch={film ? (index) => switchMode('watch', index) : undefined}
            />
          ) : mode === 'drill' ? (
            <Drill
              move={(index) => go({ ...record, step: index })}
              compare={() => switchMode('example', 7)}
            />
          ) : film && mode === 'watch' ? (
            <LessonFilm
              course={course}
              video={video}
              step={record.step}
              playStep={singleChapter?.step}
              cueMs={
                params.has('cue') && params.has('watch') && params.has('step')
                  ? Number(params.get('cue'))
                  : undefined
              }
              follow={(index) => go({ ...record, step: index })}
              practice={
                paired
                  ? {
                      label: practiceLabel(),
                      open: () => switchMode('drill', drillStart()),
                    }
                  : undefined
              }
            />
          ) : src ? (
            <>
              <VideoExample course={course} step={step} video={video} />
              {voice && (
                <button className="button main" onClick={() => switchMode('drill', drillStart())}>
                  <AudioLines size={16} />
                  给短片配音
                </button>
              )}
            </>
          ) : (
            image && (
              <>
                <div className="player">
                  <img src={image} alt={course.title} />
                </div>
                <div className="demo-meta">
                  <span>
                    <BookOpen size={16} />
                    课程示例
                  </span>
                </div>
              </>
            )
          )}
          {article?.canvasPath && (
            <a
              className="button subtle"
              href={practiceURL(article.canvasPath)}
              target="_blank"
              rel="noopener noreferrer"
            >
              打开示例画布
              <ArrowUpRight size={15} />
            </a>
          )}
          {!lesson && article?.practicePath && <Launch path={article.practicePath} />}
        </div>
        {lesson && (
          <Coach
            key={mode}
            playStep={
              mode !== 'watch' && course.recording && chapters.some((c) => c.step === record.step + 1)
                ? () => switchMode('watch', record.step, true)
                : undefined
            }
            course={course}
            lesson={references && reversed && mode !== 'watch' ? flippedGuide(lesson) : lesson}
            record={record}
            go={go}
            video={video}
          />
        )}
      </div>
      {lesson && <Checkpoint lesson={lesson} />}
    </>
  );
}

function Body({ article }: { article: Article }) {
  const headings = Array.from(
    new DOMParser().parseFromString(article.bodyHtml, 'text/html').querySelectorAll('h2[id]'),
  );
  return (
    <div className="prose-area">
      {/* Only the server's HTML-disabled markdown-it renderer produces this field. */}
      <article className="prose" dangerouslySetInnerHTML={{ __html: article.bodyHtml }} />
      {headings.length > 1 && (
        <aside>
          <h3>本文目录</h3>
          {headings.map((h) => (
            <a key={h.id} href={'#' + h.id}>
              {h.textContent}
            </a>
          ))}
        </aside>
      )}
    </div>
  );
}

export function Reading({
  section,
  portal,
  slug,
}: {
  section: (typeof sections)[number];
  portal: Portal;
  slug: string;
}) {
  const href = section.path + '/' + slug;
  const course =
    portal.courses.find((c) => c.href === href) ||
    (section.key === 'academy'
      ? portal.courses.find((c) => c.lesson && 'course-' + c.id === slug)
      : undefined);
  const article = portal.articles.find((a) => a.href === href) || course?.article;
  const lesson =
    course?.lesson || portal.courses.find((c) => c.lesson?.path === article?.practicePath)?.lesson;
  if (!article && !course)
    return (
      <div className="notice">
        <p>该内容暂未开放或已下架。</p>
        <a className="button main" href={section.path}>
          返回{section.title}
        </a>
      </div>
    );
  const unit = course || {
    id: lesson?.id || slug,
    article,
    lesson,
    title: article!.title,
    subtitle: article!.summary,
    group: section.title,
    href,
    cover: article?.cover || lesson?.cover || '',
    video: article?.video || lesson?.video || '',
    duration: '',
    tags: article?.tags || [],
  };
  const related = portal.articles.filter((a) => article?.relatedSlugs.includes(a.slug));
  const sample = lesson && pieces(portal, 'cases').find((x) => x.course?.id === unit.id);
  const { questions, guide } = lessonReferences(portal.articles, lesson, article);
  const more = portal.courses
    .filter((c) => c.href !== href && c.id !== unit.id)
    .sort((a, b) => Number(b.group === unit.group) - Number(a.group === unit.group))
    .slice(0, 4);
  return (
    <section className="reading">
      <a className="back" href={section.path}>
        <ArrowLeft size={16} />
        {section.title}
      </a>
      <div className="reader-head">
        <div className="subline">
          {unit.group}
          {lesson && (
            <>
              <i />
              <Clock3 size={14} />
              {lesson.durationLabel}
              {lesson.steps.some((s) => s.audio) && (
                <>
                  <i />
                  <AudioLines size={16} />
                  语音讲解
                </>
              )}
            </>
          )}
          {article && (
            <>
              <i />
              {article.reviewDate ? '本地审稿' : new Date(article.publishedAt).toLocaleDateString('zh-CN')}
            </>
          )}
        </div>
        <h1>{unit.title}</h1>
        {unit.subtitle && <p>{unit.subtitle}</p>}
      </div>
      <Classroom course={unit} />
      <PathLink course={unit} courses={portal.courses} />
      {article?.prompt && <Copy text={article.prompt} />}
      {lesson && <CanvasKit course={unit} />}
      {(questions.length > 0 || sample || guide) && (
        <section className="lesson-support">
          <h2>跟练时遇到问题？</h2>
          {questions.map((q) => (
            <details key={q.path}>
              <summary>{q.title}</summary>
              <p>{q.body}</p>
              <a href={q.path} className="question-link">
                {q.steps || q.tip ? '查看完整排查步骤' : '查看这条答疑'}
                <ArrowRight size={14} />
              </a>
            </details>
          ))}
          <div>
            {sample && (
              <a href={sample.href}>
                看案例 · {sample.title}
                <ArrowRight size={14} />
              </a>
            )}
            {guide && (
              <a href={guide.path}>
                {guide.title}
                <ArrowRight size={14} />
              </a>
            )}
            <a href="/faq">
              全部常见问题
              <ArrowRight size={14} />
            </a>
          </div>
        </section>
      )}
      {article?.bodyHtml && <Body article={article} />}
      {related.length > 0 && (
        <section className="related">
          <h2>相关文章</h2>
          {related.map((a) => (
            <a href={a.href} key={a.slug}>
              {a.title}
              <ArrowRight size={16} />
            </a>
          ))}
        </section>
      )}
      {!!more.length && (
        <section className="related">
          <h2>推荐课程</h2>
          <Cards courses={more} />
        </section>
      )}
    </section>
  );
}
