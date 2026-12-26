import { useEffect, useRef, useState, type RefObject } from 'react';
import type { Article, Course } from './data';
import { ArrowRight, Play, RotateCcw, Search } from 'lucide-react';
type Cue = { start: number; text: string };

// Keep the current line in its own small scroll area without moving the page.
function revealCurrent(list: HTMLElement | null) {
  const row = list?.querySelector<HTMLElement>('[aria-current="true"]');
  if (!row || !list || !list.clientHeight || list.scrollHeight <= list.clientHeight) return;
  const area = list.getBoundingClientRect(),
    target = row.getBoundingClientRect();
  if (target.top < area.top) list.scrollTop += target.top - area.top;
  else if (target.bottom > area.bottom) list.scrollTop += target.bottom - area.bottom;
}

const clock = (t: number) => Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0');
type Film = Pick<Course, 'lesson' | 'video' | 'article' | 'recording'>;
export const chaptersFor = (course: Film): Article['chapters'] =>
  course.article?.chapters?.length ? course.article.chapters : course.recording?.chapters || [];
export function LessonFilm({
  course,
  video,
  step,
  cueMs,
  playStep,
  follow,
  onChapter,
  practice,
}: {
  course: Film;
  video: RefObject<HTMLVideoElement>;
  step?: number;
  cueMs?: number;
  playStep?: number;
  follow?: (next: number) => void;
  onChapter?: (chapter: Article['chapters'][number] | undefined) => void;
  practice?: { label: string; open: () => void };
}) {
  const chapters = chaptersFor(course);
  const src = course.recording?.url || course.video;
  const captions = course.recording?.captions;
  const [cues, read] = useState<Cue[]>([]);
  const [active, highlight] = useState(-1);
  const [query, search] = useState('');
  const [unavailable, missing] = useState(false);
  const captionRef = useRef<HTMLTrackElement>(null);
  const transcript = useRef<HTMLDivElement>(null);
  const transcriptBox = useRef<HTMLDetailsElement>(null);
  const appliedCue = useRef(false);
  const indexRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = captionRef.current;
    if (!el) return;
    const track = el.track;
    const next = () => highlight(track.activeCues?.[0]?.startTime ?? -1);
    const load = () => {
      read(Array.from(track.cues || [], cue => ({ start: cue.startTime, text: (cue as VTTCue).text })));
      next();
    };
    const fail = () => missing(true);
    if (el.readyState === 2) load();
    if (el.readyState === 3) fail();
    el.addEventListener('load', load);
    el.addEventListener('error', fail);
    track.addEventListener('cuechange', next);
    return () => {
      el.removeEventListener('load', load);
      el.removeEventListener('error', fail);
      track.removeEventListener('cuechange', next);
    };
  }, [captions]);
  const results = cues.filter(cue => cue.text.toLowerCase().includes(query.trim().toLowerCase()));
  const [at, mark] = useState(chapters[0]?.seconds === 0 ? 0 : -1);
  const [failed, fail] = useState(false);
  const [limit, setLimit] = useState(Infinity);
  const [byChapter, stopBetween] = useState(playStep !== undefined);
  const playedStep = useRef(false);
  // A fast click can precede loadedmetadata. Keep the last selection, including
  // its exact subtitle time, ahead of the original entry link when media arrives.
  const pending = useRef<{ from?: number; index: number; time: number }>();
  function seek(index: number, time: number) {
    appliedCue.current = true;
    playedStep.current = true;
    if (!Number.isFinite(limit)) pending.current = { from: step, index, time };
    if (video.current) video.current.currentTime = time;
  }
  const [pausedAfter, stopped] = useState<number>();
  const [blocked, askToPlay] = useState(false);
  const chapterAt = (time: number) =>
    chapters.reduce((found, ch, i) => (ch.seconds <= time + 0.02 ? i : found), -1);
  useEffect(() => {
    onChapter?.(chapters[at]);
    revealCurrent(indexRef.current);
  }, [at]);
  useEffect(() => {
    if (!query.trim()) revealCurrent(transcript.current);
  }, [active, query]);
  function show(index: number) {
    const ch = chapters[index];
    if (!ch || ch.seconds >= limit) return;
    seek(index, ch.seconds);
    stopped(undefined);
    mark(index);
    if (ch.step && course.lesson?.steps[ch.step - 1]) follow?.(ch.step - 1);
  }
  function replay(index: number) {
    show(index);
    video.current?.play().catch(e => {
      if (e.name !== 'AbortError') askToPlay(true);
    });
  }
  function align(index: number) {
    if (index === at) return;
    stopped(undefined);
    mark(index);
    const current = chapters[index]?.step;
    if (current && course.lesson?.steps[current - 1] && current - 1 !== step) follow?.(current - 1);
  }
  // Avoid playing the next instruction while the learner is still following
  // this one. A manual seek, including a subtitle click, takes precedence.
  const edge = at >= 0 ? chapters[at + 1]?.seconds : undefined;
  function pauseAtBoundary(v: HTMLVideoElement) {
    if (!byChapter || !edge || edge >= limit || v.seeking || v.paused || v.currentTime < edge - 0.05)
      return false;
    v.pause();
    v.currentTime = Math.max(chapters[at].seconds, edge - 0.08);
    stopped(at);
    return true;
  }
  useEffect(() => {
    const node = video.current;
    if (!byChapter || !node || !edge || edge >= limit) return;
    let frame = 0;
    const tick = () => {
      if (node.paused || pauseAtBoundary(node)) return;
      frame = requestAnimationFrame(tick);
    };
    const begin = () => {
      cancelAnimationFrame(frame);
      tick();
    };
    node.addEventListener('playing', begin);
    if (!node.paused) begin();
    return () => {
      node.removeEventListener('playing', begin);
      cancelAnimationFrame(frame);
    };
  }, [byChapter, edge, limit, at]);
  // The coach requests one chapter explicitly. Normal visits and search links stay paused.
  useEffect(() => {
    if (playedStep.current || playStep === undefined || !Number.isFinite(limit)) return;
    playedStep.current = true;
    const index = chapters.findIndex(c => c.step === playStep + 1);
    if (index >= 0 && chapters[index].seconds < limit) replay(index);
  }, [playStep, limit]);
  // Resolve only an existing public cue that still belongs to this chapter.
  // Once applied, leave playback and manual seeking under the learner's control.
  useEffect(() => {
    const v = video.current;
    if (
      appliedCue.current ||
      !captions ||
      cueMs === undefined ||
      !v ||
      !Number.isFinite(limit) ||
      !cues.length
    )
      return;
    appliedCue.current = true;
    const hit = cues.find(c => Math.round(c.start * 1000) === cueMs);
    if (!hit || hit.start >= limit || step === undefined || chapters[chapterAt(hit.start)]?.step !== step + 1)
      return;
    v.pause();
    v.currentTime = hit.start + 0.01;
    stopped(undefined);
    mark(chapterAt(hit.start));
    if (transcriptBox.current) transcriptBox.current.open = true;
  }, [cueMs, captions, cues, limit, step]);
  // 跳转到某一步时，只有当前视频仍停在另一章才重新定位。
  useEffect(() => {
    const node = video.current;
    if (!node) return;
    const choice = pending.current;
    if (choice) {
      const same = choice.from === step || (step !== undefined && chapters[choice.index]?.step === step + 1);
      if (same && !Number.isFinite(limit)) return;
      pending.current = undefined;
      if (same && choice.time < limit) {
        node.currentTime = choice.time;
        stopped(undefined);
        mark(choice.index);
        return;
      }
    }
    if (step === undefined || step < 0) return;
    const target = chapters.findIndex(c => c.step === step + 1);
    if (
      target !== -1 &&
      chapters[chapterAt(node.currentTime)]?.step !== step + 1 &&
      chapters[target].seconds < limit
    ) {
      node.currentTime = chapters[target].seconds;
      stopped(undefined);
      mark(target);
    }
  }, [step, limit]);
  return (
    <div className="walkthrough">
      <div className="player">
        <video
          ref={video}
          src={src}
          poster={course.recording?.poster}
          controls
          playsInline
          aria-label="操作教学视频"
          preload={course.recording ? 'auto' : 'metadata'}
          onPlay={() => {
            document.querySelector<HTMLAudioElement>('.coach audio')?.pause();
            askToPlay(false);
            if (byChapter && pausedAfter === at && edge && edge < limit) show(at + 1);
            stopped(undefined);
          }}
          onSeeking={e => {
            const v = e.currentTarget;
            if (byChapter && (!edge || Math.abs(v.currentTime - (edge - 0.08)) > 0.01)) {
              stopped(undefined);
              align(chapterAt(v.currentTime));
            }
          }}
          onEnded={() => {
            if (byChapter) stopped(at);
          }}
          onLoadedMetadata={e => setLimit(e.currentTarget.duration)}
          onTimeUpdate={e => {
            const v = e.currentTarget;
            if (!pauseAtBoundary(v)) align(chapterAt(v.currentTime));
          }}
          onError={() => fail(true)}
        >
          {captions && (
            <track kind="captions" label="简体中文" srcLang="zh-CN" src={captions} default ref={captionRef} />
          )}
        </video>
        {failed && <span>教学视频暂时无法播放</span>}
      </div>
      {practice && !failed && at >= 0 && (
        <div className="film-follow">
          <label>
            <input
              type="checkbox"
              checked={byChapter}
              onChange={e => {
                stopBetween(e.target.checked);
                stopped(undefined);
              }}
            />
            每章结束时暂停
          </label>
          {pausedAfter === at && edge && edge < limit ? (
            <button onClick={() => replay(at + 1)}>
              <Play size={14} />
              播放下一章
            </button>
          ) : (
            <button onClick={() => replay(at)}>
              <RotateCcw size={14} />
              重播本章
            </button>
          )}
          <button onClick={practice.open}>
            {practice.label}
            <ArrowRight size={14} />
          </button>
          {pausedAfter === at && <p role="status">第 {at + 1} 章已播完，可以对照这一步练习。</p>}
          {blocked && <p role="status">请点击视频中的播放按钮继续。</p>}
        </div>
      )}
      {course.recording?.url === '/learn/recordings/basics-video-edit-audio.mp4' && (
        <p className="clip-note">
          演练播放固定样音。要听自己的录音，请在配音台选择「本机旁白」。切回第 14 步前先下载主站合成的短片。
        </p>
      )}
      {course.recording?.url.endsWith('/basics-multi-ref.mp4') && at >= 11 && (
        <p className="clip-note">
          录音保留旧版叫法。局部调整请在「画板」选择「改选中区域」并用套索圈选。海报文字直接排版，无需先分层。
        </p>
      )}
      {course.recording?.url.endsWith('/whatsnew-agent-v2.mp4') && at >= 6 && (
        <p className="clip-note">
          为了对比粘贴和真正的引用，最后两章继续使用主站第 6 步的输入框。演示停在发送前。
        </p>
      )}
      {unavailable && <p className="clip-note">暂时无法加载字幕，仍可使用章节定位。</p>}
      {!!cues.length && (
        <details
          className="transcript"
          ref={transcriptBox}
          onToggle={e => {
            if (e.currentTarget.open) revealCurrent(transcript.current);
          }}
        >
          <summary>
            搜索讲解字幕 <span>{cues.length} 句</span>
          </summary>
          <label>
            <Search size={16} />
            <input
              type="search"
              value={query}
              aria-label="搜索讲解字幕"
              placeholder="输入一句话里的关键词"
              onChange={e => search(e.target.value)}
            />
          </label>
          <div className="cue-list" ref={transcript}>
            {!results.length && <p>没有找到这句话。试试更短的词。</p>}
            {results.map(({ start, text }) => (
              <button
                key={start}
                aria-current={start === active ? 'true' : undefined}
                onClick={() => {
                  const v = video.current;
                  if (!v || start >= limit) return;
                  v.pause();
                  stopped(undefined);
                  const index = chapterAt(start);
                  seek(index, start + 0.01);
                  mark(index);
                  const next = chapters[index]?.step;
                  if (next && course.lesson?.steps[next - 1]) follow?.(next - 1);
                  onChapter?.(chapters[index]);
                  if (v.getBoundingClientRect().top < 70) v.scrollIntoView({ block: 'center' });
                }}
              >
                <small>{clock(start)}</small>
                {text}
              </button>
            ))}
          </div>
        </details>
      )}
      <div className="film-index" aria-label="视频章节" ref={indexRef}>
        {chapters.map(({ seconds, title }, i) => (
          <button
            key={seconds + '-' + i}
            disabled={seconds >= limit}
            onClick={() => show(i)}
            aria-current={i === at ? 'true' : undefined}
          >
            <small>{clock(seconds)}</small>
            {title}
          </button>
        ))}
      </div>
    </div>
  );
}
