import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Clapperboard, Lightbulb, MousePointer2, RotateCcw } from 'lucide-react';
import type { Article } from './data';
import { LessonFilm } from './LessonFilm';
import { ReviewRoom } from './ReviewRoom';
import {
  exampleAt,
  reviewPath,
  reviewTitle,
  startRoom,
  transition,
  type Role,
  type ReviewEvent,
  type ReviewState,
} from './review';
import { angles, reviewFilms } from './review-films';
import './review.css';
const directions = {
  host: [
    '只带提案进场。检查名字、画布上的可见文字、没打算讲的素材和旧的演示留言。确认后移出报价便签。',
    '在「分享发布」中模拟复制客户演示链接。主站点击这一项会直接开启访问。请勿用正式客户画布做试验。',
    '右上角的二维码面板可以复制现有链接。试完后，改用左侧「分享发布」再复制，比较剩余小时数。',
    '试另一种进场顺序。此处客户先到，设计师后到，没人带看时点「演示」。录屏中设计师先到，已显示「演示中」可以直接讲。',
    '打开双人晚餐的大图，再换到客户视角。跟随者也能看到你主动打开的某些大图，连历史里的备选稿也要留意。',
    '现在客户想讲 B 版。请在客户视角点「演示」申请，再由设计师决定是否交给他。',
    '先点「演示中」，再看看链接状态。停止带看后，客户仍可访问并留言。',
    '点击「关闭演示分享」，确认在线人数。关闭后切换到客户视角，再回到设计师处下载改稿单。',
  ],
  guest: [
    '用客户小林进场。正式看稿先填好署名，留言后确认署名与图钉位置。',
    '确认只读和「跟随中」。客户不能直接改作品，也可以申请演示权。',
    '点「跟随中」离开带看，再单独浏览 A 版。主站上中键拖动、滚轮平移也可能脱离跟随。',
    '点「跟随」回到设计师正在展示的 B 版。手机总览暂时是占位块时，可双指放大，放大后再核对跟随状态。',
    '点 B 版看大图，再关闭。需要留言时，给图片旁边留出一点空白。',
    '点「评论」，在 B 版旁落点。把版本、想保留的内容和要修改的位置都写清楚。',
    '点击演示图钉核对意见，再切到设计师的「留言与评论」回复。图钉跟着画布坐标，移动作品后记得核对。',
    '已结束时无法继续从演示入口看稿。需要继续看时联系原分享人。换到设计师视角，检查留言是否保留。',
  ],
};
type View = 'room' | Role;
function playerParams() {
  const p = new URLSearchParams(location.search);
  const watch = p.get('watch');
  const role: View = watch === 'guest' ? 'guest' : watch === 'host' || watch === '1' ? 'host' : 'room';
  const step = Number(p.get('step'));
  return {
    role,
    step: Number.isSafeInteger(step) && step >= 1 && step <= 8 ? step : 1,
    cue: p.has('cue') ? Number(p.get('cue')) : undefined,
  };
}
export function ClientReview({ article }: { article?: Article }) {
  const entry = useRef(playerParams()).current;
  const [mode, view] = useState<View>(entry.role);
  const [at, chapter] = useState(entry.step);
  const [offset, locate] = useState({ step: entry.step, cue: entry.cue });
  const [state, set] = useState<ReviewState>(startRoom);
  const [original, stash] = useState<ReviewState>();
  const [preview, sample] = useState<{ role: Role; step: number }>();
  const [edition, key] = useState(0);
  const video = useRef<HTMLVideoElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const [touched, mark] = useState(false);
  const role: Role = mode === 'guest' ? 'guest' : 'host';
  const film = reviewFilms[role];
  const custom = role === 'host' && !!article?.video;
  function change(value: View, n = 1) {
    const step = custom && value === 'host' ? 1 : n;
    chapter(step);
    locate({ step, cue: undefined });
    view(value);
    const u = new URL(location.href);
    for (const name of ['watch', 'step', 'cue', 'drill']) u.searchParams.delete(name);
    if (value !== 'room') {
      u.searchParams.set('watch', value);
      u.searchParams.set('step', String(step));
    }
    history.replaceState(null, '', u);
    if ((panel.current?.getBoundingClientRect().top ?? 0) < 60)
      panel.current?.scrollIntoView({ block: 'start' });
  }
  function open(role: Role, n: number) {
    change(role, role === 'host' && article?.video ? 1 : n);
  }
  function send(event: ReviewEvent) {
    mark(true);
    set((s) => transition(s, event));
  }
  function restart() {
    set(startRoom());
    sample(undefined);
    stash(undefined);
    key((x) => x + 1);
    choose(undefined);
    mark(false);
    change('room');
  }
  function tryChapter() {
    if (!original) stash(state);
    set(exampleAt(role, at));
    sample({ role, step: at });
    key((x) => x + 1);
    change('room');
  }
  function restore() {
    set(original || startRoom());
    stash(undefined);
    sample(undefined);
    key((x) => x + 1);
    change('room');
  }
  const practice = custom
    ? { label: '进入演练', open: () => change('room') }
    : { label: '试做这一章', open: tryChapter };
  const [answer, choose] = useState<number>();
  useEffect(() => {
    document.title = (article?.title || reviewTitle) + ' · 灵感图谱';
  }, [article?.title]);
  return (
    <div className="rv">
      <a className="back" href="/academy">
        <ArrowLeft size={16} />
        教程学院
      </a>
      <div className="rv-head">
        <h1>{article?.title || reviewTitle}</h1>
        <p>
          {article?.summary ||
            '同一台音箱，两版提案。轮流扮演设计师和客户，带看、留言、回复，再把改稿意见带回团队。'}
        </p>
      </div>
      <div ref={panel} className="rv-session">
        <div className="rv-row rv-tabs">
          <div className="rv-switch">
            <button onClick={() => change('room')} aria-pressed={mode === 'room'}>
              <MousePointer2 size={16} />
              动手演练
            </button>
            {(['host', 'guest'] as const).map((r) => (
              <button key={r} aria-pressed={mode === r} onClick={() => change(r)}>
                <Clapperboard size={15} />
                {r === 'host' && article?.video ? '课程视频' : angles[r] + '实录'}
                <span>
                  {r === 'host' && article?.video ? '' : ' · ' + reviewFilms[r].chapters.length + ' 章'}
                </span>
              </button>
            ))}
          </div>
          <small className="rv-sub">本机模拟 · 不会创建链接或通知他人</small>
        </div>
        {mode === 'room' && preview && (
          <div className="rv-resume">
            <p>
              <b>
                {angles[preview.role]} · 第 {preview.step} 章练习
              </b>
              　{directions[preview.role][preview.step - 1]}
            </p>
            <button onClick={restore} className="rv-link">
              <RotateCcw size={14} />
              回到原练习
            </button>
          </div>
        )}
        <div hidden={mode !== 'room'}>
          <ReviewRoom
            key={edition}
            s={state}
            send={send}
            watch={open}
            reset={restart}
            active={mode === 'room'}
            handoff={preview?.role === 'host' && preview.step === 6}
          />
        </div>
        {mode !== 'room' && (
          <div className="rv-layout">
            <div className="rv-movie">
              <LessonFilm
                key={role}
                video={video}
                course={custom ? { article, video: article!.video } : { video: '', recording: film }}
                step={custom ? undefined : offset.step - 1}
                cueMs={custom ? undefined : offset.cue}
                onChapter={(item) => chapter(item?.step ?? 1)}
                practice={practice}
              />
            </div>
            <aside className="rv-coach">
              <div className="rv-row">
                <strong>{custom ? '课程视频' : angles[role] + '视角'}</strong>
                <small>{custom ? '' : at + ' / ' + film.chapters.length}</small>
              </div>
              <h2>{custom ? article?.title : film.chapters[at - 1]?.title}</h2>
              <p>{custom ? article?.summary : directions[role][at - 1]}</p>
              {!custom && (
                <p className="rv-note-text">
                  <Lightbulb size={15} />
                  点击「试做这一章」会打开相应场景的练习副本，可随时回到原练习。
                </p>
              )}
              <button className="button main" onClick={() => change('room')}>
                {touched || preview ? '继续刚才的演练' : '从头开始演练'}
                <ArrowRight size={15} />
              </button>
            </aside>
          </div>
        )}
      </div>
      {article?.bodyHtml && (
        <div className="prose rv-prose" dangerouslySetInnerHTML={{ __html: article.bodyHtml }} />
      )}
      <div className="rv-learn">
        <section>
          <h2>讲完了，还能继续看吗？</h2>
          <p>客户希望明早再补一条意见，链接还剩 18 小时。现在只想停止带看，应该点哪里？</p>
          <div className="rv-row">
            {['演示中', '关闭演示分享', '再复制一次链接'].map((t, i) => (
              <button
                key={i}
                className={'button ' + (answer === i ? 'main' : 'subtle')}
                aria-label={'小测选项，' + t}
                aria-pressed={answer === i}
                onClick={() => choose(i)}
              >
                {t}
              </button>
            ))}
          </div>
          {answer !== undefined && (
            <p role="status">
              {
                [
                  '选对了。交出演示权后，链接在有效期内仍然能用。',
                  '这会把在场客户移出并收回访问。试试只交出演示权。',
                  '左侧复制会续期，二维码面板的复制保留期限。两处都不能停止带看。',
                ][answer]
              }
            </p>
          )}
        </section>
        <section>
          <h2>看稿时遇到问题</h2>
          {[
            ['/help?topic=review-comments', '留言钉在哪里，设计师如何回复？'],
            ['/faq?topic=review-scope', '客户能看到哪些内容？'],
            ['/faq?topic=review-turn', '有人申请演示，要怎么交接？'],
            ['/faq?topic=review-renew', '重新开启后，原链接还能用吗？'],
            ['/academy/course-basics-inspire-agent?drill=1', '回到上一课，制作两版音箱提案'],
          ].map(([href, title]) => (
            <a key={href} href={href}>
              {title}
              <ArrowRight size={14} />
            </a>
          ))}
        </section>
      </div>
    </div>
  );
}
