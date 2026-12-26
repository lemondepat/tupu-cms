import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  ChevronDown,
  Download,
  Eye,
  Heart,
  Image as ImageIcon,
  Maximize2,
  MessageCircle,
  MessageSquare,
  MonitorPlay,
  Play,
  QrCode,
  RotateCcw,
  Share2,
  StickyNote,
  Users,
  X,
} from 'lucide-react';
import {
  project,
  milestones,
  progressOf,
  roleName,
  scenes,
  type Role,
  type Side,
  type ReviewState,
  type ReviewEvent,
} from './review';
import { photoBlob } from './pitch-slide';
import { reviewSheet } from './review-sheet';

type Props = {
  s: ReviewState;
  send: (e: ReviewEvent) => void;
  watch: (role: Role, n: number) => void;
  reset: () => void;
  active: boolean;
  handoff?: boolean;
};
type Panel =
  | 'clean'
  | 'share'
  | 'clock'
  | 'stop'
  | 'reply'
  | 'pin'
  | 'private'
  | 'reset'
  | 'people'
  | 'renew'
  | 'inspect'
  | 'stopLeft'
  | null;
function Sheet({ s }: { s: ReviewState }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [attempt, retry] = useState(0);
  const [status, mark] = useState('loading');
  const thread = s.thread;
  const closed = s.link === 'closed';
  useEffect(() => {
    const c = ref.current;
    if (!c || !thread?.reply) return;
    let active = true;
    mark('loading');
    reviewSheet(c, { ...thread, closed, author: roleName.guest })
      .then(() => {
        if (active) mark('ready');
      })
      .catch(() => {
        if (active) mark('error');
      });
    return () => {
      active = false;
    };
  }, [thread, closed, attempt]);
  async function save() {
    if (!ref.current || !thread?.reply) return;
    try {
      const blob = await photoBlob(ref.current);
      const el = document.createElement('a');
      el.download = '听见日常-' + thread.side + '版-内部改稿单.png';
      el.href = URL.createObjectURL(blob);
      el.click();
      setTimeout(() => URL.revokeObjectURL(el.href), 30000);
      mark('saved');
    } catch {
      mark('error');
    }
  }
  if (!thread?.reply) return null;
  return (
    <div className="rv-sheet">
      <canvas ref={ref} aria-label="音箱提案内部改稿单" role="img" width={1920} height={1350} />
      {status === 'error' ? (
        <button className="button subtle" onClick={() => retry((x) => x + 1)}>
          重新载入提案
        </button>
      ) : (
        <button className="button main" disabled={status === 'loading'} onClick={save}>
          <Download size={16} />
          下载内部改稿单
        </button>
      )}
      <small role="status">
        {status === 'saved'
          ? '已导出 PNG，含双方意见。请保留在团队内部。'
          : '仅含示例提案和本次演练的反馈，刷新后清空。'}
      </small>
    </div>
  );
}

function Request({ s, send }: { s: ReviewState; send: Props['send'] }) {
  const [now, time] = useState(Date.now);
  const request = s.request!;
  useEffect(() => {
    const timer = setInterval(() => {
      const at = Date.now();
      time(at);
      if (at >= request.until) send({ type: 'tick', now: at });
    }, 200);
    return () => clearInterval(timer);
  }, [request]);
  const seconds = Math.max(0, Math.min(10, Math.ceil((request.until - now) / 1000)));
  return (
    <div className="rv-answer" role="group" aria-label="演示权申请">
      <strong>{roleName[request.from]}想要演示画布</strong>
      <small>{seconds} 秒后自动同意</small>
      <progress value={seconds} max={10} aria-label="演示权申请倒计时" />
      <div className="rv-row">
        <button onClick={() => send({ type: 'answer', yes: false, now: Date.now() })}>拒绝</button>
        <button onClick={() => send({ type: 'answer', yes: true, now: Date.now() })}>交给他</button>
      </div>
    </div>
  );
}

function Feedback({
  s,
  send,
  close,
  target,
  reply,
}: {
  s: ReviewState;
  send: Props['send'];
  close: () => void;
  target: Side;
  reply: boolean;
}) {
  const [msg, write] = useState('');
  const side = reply && s.thread ? s.thread.side : target;
  const canWrite = !reply || !!(s.role === 'host' && s.link === 'live' && s.thread && !s.thread.reply);
  function submit() {
    if (!msg.trim()) return;
    send(reply ? { type: 'reply', text: msg } : { type: 'comment', side, text: msg });
    close();
  }
  const field = reply ? '给客户的回复' : '改稿意见';
  return (
    <>
      <h2>{reply ? '留言与评论' : '在' + side + '版旁留言'}</h2>
      <div className="rv-row rv-thread">
        <img src={scenes[side].src} alt="" />
        <div>
          <strong>
            {side} · {scenes[side].title}
          </strong>
          <small>演示 · 客户可见</small>
        </div>
      </div>
      {reply && s.thread && (
        <>
          <small>客户小林</small>
          <p>{s.thread.comment}</p>
          {s.thread.reply && (
            <>
              <small>一禾设计</small>
              <p>{s.thread.reply}</p>
            </>
          )}
        </>
      )}
      {canWrite && (
        <>
          <label>
            {field}
            <textarea
              aria-label={field}
              rows={3}
              maxLength={80}
              value={msg}
              onChange={(e) => write(e.target.value)}
              placeholder={reply ? '告诉客户保留什么、准备怎么改。' : '说清改哪一版、改哪里，说明使用场景。'}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.nativeEvent.isComposing && !e.shiftKey) {
                  e.preventDefault();
                  submit();
                }
              }}
            />
          </label>
          <div className="rv-row">
            <button
              className="rv-link"
              onClick={() => write(reply ? scenes[side].reply : scenes[side].suggestion)}
            >
              填入示例{reply ? '回复' : '意见'}
            </button>
            <button className="button main" disabled={!msg.trim()} onClick={submit}>
              {reply ? '回复' : '评论'}
            </button>
          </div>
          <small>仅在当前页面内演练。请用虚构内容。Enter 提交，Shift + Enter 换行。</small>
        </>
      )}
      {!canWrite && (
        <button className="button subtle" onClick={close}>
          返回画布
        </button>
      )}
    </>
  );
}

function coaching(s: ReviewState, placing: boolean, handoff?: boolean): [string, string, Role, number] {
  const host = s.role === 'host';
  const live = s.link === 'live';
  if (!host && !live)
    return [
      '还没进入演示',
      '只有有效的客户演示链接才能进入。换回设计师视角查看分享状态。',
      'guest',
      s.link === 'off' ? 1 : 8,
    ];
  if (!s.clean)
    return [
      '先替客户扫一眼画布',
      '两版提案都能给客户看。右下角还有团队的便签。先在练习副本里移出它，再打开「分享发布」。',
      'host',
      1,
    ];
  if (!live && s.link !== 'off')
    return [
      s.link === 'closed' ? '已收回客户访问' : '本次链接已到期',
      s.thread?.reply
        ? '原有留言仍会保留。下载内部改稿单，再对照 A、B 两版核对下一次要改的地方。'
        : '这次会话没有收齐双方的意见。保持同一客户可重新开启，再请客户看稿。换客户请另建专用画布。',
      'host',
      8,
    ];
  if (!live)
    return [
      '开启客户演示',
      '切到设计师，从「分享发布」找到「复制客户演示链接」。主站会先开启分享，再尝试复制。',
      'host',
      2,
    ];
  if (!s.guest)
    return ['换到客户这边', '选择「客户视角」，用虚构的客户小林进场。正式分享时先核对接收人。', 'guest', 1];
  if (s.request)
    return [
      '现在轮到谁来讲？',
      '本次申请在倒计时结束时自动同意。讲解还没结束就点「拒绝」，也可以选「交给他」。',
      'host',
      6,
    ];
  if (s.thread?.reply)
    return [
      '收回这次访问',
      s.presenter
        ? '切换到正在演示的人，点「演示中」交出演示权。再看链接是否还有效。'
        : '切到设计师，点右上角「关闭演示分享」。看清影响再确认，回客户视角检查结果。',
      'host',
      s.presenter ? 7 : 8,
    ];
  if (s.thread)
    return [
      '在原留言下回复',
      host
        ? '点「留言与评论」找到带「演示」标记的反馈。说明保留什么、怎么改。左侧的内部评论客户看不到。'
        : placing
          ? '点「完成」退出落点模式。换到设计师视角，从「留言与评论」回复原帖。'
          : '换到设计师视角，从「留言与评论」找到刚才的意见。',
      'guest',
      7,
    ];
  if (s.presenter === 'guest')
    return [
      '客户也可以演示',
      host
        ? '切换到客户，打开一版大图。再回这里点「演示」申请接手。'
        : '打开一版大图让设计师跟随。讲完后，点「演示中」交出控制。',
      'host',
      6,
    ];
  if (placing)
    return [
      '把意见钉在空白处',
      '选图下方的空白区落点。练习只收一条文字意见。赞是标签，不能用来对话。',
      'guest',
      6,
    ];
  if (!s.showed)
    return [
      '带客户看 B 版',
      !s.presenter
        ? '切回设计师，点「演示」。看到「演示中」再打开 B 版。'
        : !s.following
          ? '切换到客户，点「跟随」，再让设计师打开大图。'
          : '已显示「演示中」，不用再点。由设计师打开 B 版双人晚餐，换到客户视角检查是否看到同一张大图。',
      'host',
      s.presenter ? 5 : 4,
    ];
  if (handoff && !host && s.presenter === 'host')
    return [
      '向设计师申请演示',
      '客户点「演示」申请接手。请在倒计时内处理申请，或等 10 秒观察结果。',
      'host',
      6,
    ];
  if (!s.left && s.presenter === 'host')
    return ['试着脱离跟随', '在客户视角点「跟随中」，单独看另一版。设计师这边的画面不会跟着变。', 'guest', 3];
  if (!s.back && s.presenter === 'host')
    return [
      '回到刚才的画面',
      '在客户视角点「跟随」。跟随恢复后，关掉大图，给提案留一条具体建议。',
      'guest',
      4,
    ];
  return [
    '留一条具体意见',
    '切到客户视角，先关大图，再点「评论」。用版本、位置和改法说清楚需求。',
    'guest',
    6,
  ];
}

export function ReviewRoom({ s, send, watch, reset, active, handoff }: Props) {
  const [panel, open] = useState<Panel>(null);
  const [placing, place] = useState<'word' | 'tag' | null>(null);
  const [target, choose] = useState<Side>('B');
  const host = s.role === 'host',
    live = s.link === 'live',
    admitted = host || (live && s.guest);
  const speaker = s.presenter === s.role;
  const focus = host ? s.focus : s.local;
  const progress = progressOf(s);
  const [title, hint, role, chapter] = coaching(s, !!placing, handoff);
  const dialog = useRef<HTMLDialogElement>(null);
  const board = useRef<HTMLDivElement>(null);
  const audience = host ? '客户小林' : '一禾设计';
  function pop(next: Panel) {
    open(next);
  }
  function done() {
    dialog.current?.close();
    open(null);
  }
  function act(e: ReviewEvent) {
    send(e);
    done();
  }
  useEffect(() => {
    place(null);
  }, [s.role, s.link]);
  function switchTo(role: Role) {
    place(null);
    act({ type: 'switch', role });
  }
  function returnToCanvas() {
    if ((board.current?.getBoundingClientRect().top ?? 0) < 50)
      board.current?.scrollIntoView({ block: 'start' });
  }
  function mark(side: Side) {
    if (placing === 'tag') {
      send({ type: 'tag', side });
      place(null);
      return;
    }
    choose(side);
    pop('pin');
  }
  useEffect(() => {
    const d = dialog.current;
    if (panel && active && !d?.open) d?.showModal();
    else if (!panel || !active) d?.close();
  }, [panel, active]);
  useEffect(() => {
    function escape(e: KeyboardEvent) {
      if (!active || e.key !== 'Escape' || panel || document.querySelector('dialog[open]')) return;
      if (placing) place(null);
      else if (focus) send({ type: 'show', side: null });
    }
    window.addEventListener('keydown', escape);
    return () => window.removeEventListener('keydown', escape);
  }, [focus, panel, active, placing, send]);
  function show(side: Side | null) {
    if (host && !live && side) {
      choose(side);
      pop('inspect');
      return;
    }
    send({ type: 'show', side });
  }
  const thread = s.thread;
  const fresh = s.link === 'off';
  const closeTitle = s.guest
    ? '当前有 1 位客户正在看稿，确认后会立即移出。'
    : '已收到链接的人将不能再通过它打开画布。';
  return (
    <div className="rv-layout">
      <div className="rv-frame" ref={board}>
        <div className="rv-row rv-people">
          <div className="rv-switch">
            {(['host', 'guest'] as const).map((r) => (
              <button key={r} aria-pressed={s.role === r} onClick={() => switchTo(r)} disabled={!!s.request}>
                <span aria-hidden="true">{r === 'host' ? '禾' : '林'}</span>
                {r === 'host' ? '设计师视角' : '客户视角'}
              </button>
            ))}
          </div>
          <span className="rv-sub">{host ? '一禾设计 · 可编辑' : '客户小林 · 只读'}</span>
        </div>
        <div className="rv-space" data-placing={!!placing}>
          <div className="rv-row rv-top">
            <b>{admitted ? project : '客户看稿'}</b>
            {admitted && live && (
              <div className="rv-tools">
                <button onClick={() => pop('people')}>
                  <Users size={14} />
                  {s.guest ? '2' : '1'} 人在线
                </button>
                {!speaker && (!host || s.presenter === 'guest') && (
                  <button
                    aria-pressed={s.following}
                    onClick={() => send({ type: 'follow' })}
                    disabled={!s.presenter}
                  >
                    <Eye size={14} />
                    {s.following ? '跟随中' : '跟随'}
                  </button>
                )}
                <button
                  className="rv-present"
                  aria-pressed={speaker}
                  disabled={!!s.request}
                  onClick={() => send(speaker ? { type: 'release' } : { type: 'ask', now: Date.now() })}
                >
                  <MonitorPlay size={15} />
                  {speaker ? '演示中' : '演示'}
                </button>
                <button aria-label="演示链接二维码" title="演示链接二维码" onClick={() => pop('clock')}>
                  <QrCode size={15} />
                </button>
                {host && (
                  <button
                    className="rv-stop"
                    aria-label="关闭演示分享"
                    title="关闭演示分享"
                    onClick={() => pop('stop')}
                  >
                    <X size={16} />
                    <span>关闭演示分享</span>
                  </button>
                )}
              </div>
            )}
          </div>
          {s.request && <Request s={s} send={send} />}
          {!admitted ? (
            <div className="rv-gate">
              <div className="rv-avatar">林</div>
              <strong>
                {live
                  ? '怎么称呼你？'
                  : fresh
                    ? '还没有演示邀请'
                    : s.link === 'closed'
                      ? '演示已结束'
                      : '这份演示暂时看不了'}
              </strong>
              <p>
                {live
                  ? '本次练习使用「客户小林」作为反馈署名。'
                  : fresh
                    ? '回设计师视角，准备好提案后开启客户演示。'
                    : '客户无法再从演示入口打开这张画布。如需继续看稿，请联系设计师。'}
              </p>
              {live ? (
                <button onClick={() => act({ type: 'join', hostPresent: true })}>开始看稿</button>
              ) : (
                <button onClick={() => switchTo('host')}>回到设计师视角</button>
              )}
            </div>
          ) : (
            <>
              {focus && live ? (
                <div className="rv-focus">
                  <button className="rv-exit" onClick={() => show(null)}>
                    <X size={15} />
                    关闭大图
                  </button>
                  <img alt={focus + ' 版大图 · ' + scenes[focus].title} src={scenes[focus].src} />
                </div>
              ) : (
                <div className="rv-gallery">
                  {(['A', 'B'] as const).map((side) => (
                    <div key={side} className="rv-node">
                      <button
                        className="rv-picture"
                        aria-label={'查看 ' + side + ' 版'}
                        onClick={() => show(side)}
                      >
                        <span>
                          <ImageIcon size={14} /> {side} · {scenes[side].title}{' '}
                          {s.tag === side && <Heart size={15} fill="currentColor" aria-label="已赞" />}
                          <Maximize2 size={13} />
                        </span>
                        <img src={scenes[side].src} alt={scenes[side].title + '音箱提案'} />
                      </button>
                      {placing && (!thread || placing === 'tag') ? (
                        <button className="rv-place" onClick={() => mark(side)}>
                          {placing === 'word' ? '在 ' + side + ' 版旁落点' : '赞 ' + side + ' 版'}
                        </button>
                      ) : (
                        thread?.side === side && (
                          <button className="rv-pin" onClick={() => pop('reply')}>
                            <MessageCircle size={14} />
                            演示 · {thread.reply ? '已回复' : '1 条意见'}
                          </button>
                        )
                      )}
                    </div>
                  ))}
                  {!s.clean && (
                    <button className="rv-note" onClick={() => pop('clean')}>
                      <span>
                        <StickyNote size={15} />
                        团队便签
                      </span>
                      内部报价待核对{' '}
                      <span>
                        移出便签 <ArrowRight size={14} />
                      </span>
                    </button>
                  )}
                </div>
              )}
              <div className="rv-row rv-bottom">
                {host ? (
                  <div className="rv-tools">
                    <button onClick={() => pop('share')}>
                      <Share2 size={16} />
                      分享发布
                      <ChevronDown size={13} />
                    </button>
                    <button onClick={() => pop('private')}>
                      <MessageSquare size={14} />
                      评论留言
                    </button>
                  </div>
                ) : (
                  <span className="rv-guest-sign">客户小林 · 只读</span>
                )}
                {host
                  ? thread && (
                      <button className="rv-replies" onClick={() => pop('reply')}>
                        <MessageCircle size={15} />
                        留言与评论 <b>1</b>
                      </button>
                    )
                  : !focus && (
                      <div className="rv-tools">
                        {placing ? (
                          <button onClick={() => place(null)}>完成</button>
                        ) : (
                          <>
                            <button onClick={() => place('tag')}>
                              <Heart size={15} />
                              标签
                            </button>
                            <button onClick={() => (thread ? pop('reply') : place('word'))}>
                              <MessageCircle size={15} />
                              {thread ? '查看评论' : '评论'}
                            </button>
                          </>
                        )}
                      </div>
                    )}
              </div>
            </>
          )}
        </div>
        <div role="status" className="rv-notice">
          {!admitted
            ? live
              ? '确认署名再开始看稿。'
              : '只有有效的演示邀请才能进场。'
            : (!placing && s.notice) ||
              (placing
                ? thread && placing === 'word'
                  ? '已留下意见。点「完成」退出。'
                  : '点作品旁的空白处落点，点图片会打开大图。'
                : live
                  ? s.presenter
                    ? roleName[s.presenter] +
                      '正在演示。' +
                      (s.guest && s.presenter === 'host'
                        ? s.following
                          ? '客户正在跟随。'
                          : '客户独立浏览中。'
                        : '')
                    : '现在没有人带看，客户仍然可以访问。'
                  : fresh
                    ? s.clean
                      ? '两版都准备好了。确认可以分享后，点「分享发布」。'
                      : '这是画布上的文字便签，客户进场后也能看到。'
                    : '内部演示记录只保留在当前页。')}
        </div>
      </div>
      <aside className="rv-coach">
        <div className="rv-row">
          <strong>互动跟练</strong>
          <button className="rv-link" onClick={() => pop('reset')}>
            <RotateCcw size={14} />
            重来
          </button>
        </div>
        <ol aria-label="看稿进度">
          {milestones.map((label, i) => (
            <li
              key={label}
              className={i < progress ? 'passed' : ''}
              aria-current={i === progress ? 'step' : undefined}
              title={label}
              aria-label={label}
            />
          ))}
        </ol>
        <small>
          {progress === 6 ? '演练收尾' : '第 ' + (progress + 1) + ' / 6 步 · ' + milestones[progress]}
        </small>
        <h2>{title}</h2>
        <p>{hint}</p>
        <button className="button subtle rv-demo" onClick={() => watch(role, chapter)}>
          <Play size={14} />看{role === 'host' ? '设计师' : '客户'}第 {chapter} 章
        </button>
        <div className="rv-state" aria-label="本次演示状态">
          <div>
            <span>演示链接</span>
            <b data-on={live}>
              {live
                ? '有效 · 剩 ' + s.hours + ' 小时'
                : fresh
                  ? '未开启'
                  : s.link === 'closed'
                    ? '已关闭'
                    : '已到期'}
            </b>
          </div>
          <div>
            <span>正在带看</span>
            <b>{s.presenter ? roleName[s.presenter] : '无人'}</b>
          </div>
          <div>
            <span>{audience}</span>
            <b>
              {!s.guest && host
                ? '不在场'
                : !admitted && !host
                  ? '未连接'
                  : host && s.local
                    ? s.local + ' 版大图'
                    : !host && s.focus
                      ? s.focus + ' 版大图'
                      : '两版总览'}
            </b>
          </div>
          {s.guest && (
            <div>
              <span>客户状态</span>
              <b>
                {s.presenter === 'guest'
                  ? s.following
                    ? '正在演示，设计师跟随中'
                    : '正在演示，设计师独立浏览'
                  : s.presenter === 'host' && s.following
                    ? '跟随中'
                    : '独立浏览'}
              </b>
            </div>
          )}
        </div>
        {host && live && (
          <button className="rv-link rv-time" onClick={() => pop('clock')}>
            试试复制与续期 <ArrowRight size={15} />
          </button>
        )}
        {!host && admitted && thread && !thread.reply && (
          <button
            className="button main"
            onClick={() => {
              switchTo('host');
              returnToCanvas();
            }}
          >
            切换到设计师回复
          </button>
        )}
        {host && admitted && thread && !thread.reply && (
          <button className="button main" onClick={() => pop('reply')}>
            查看演示留言
          </button>
        )}
        {host && live && s.guest && !thread && s.presenter === 'host' && (
          <button
            className="button main"
            onClick={() => {
              switchTo('guest');
              returnToCanvas();
            }}
          >
            看客户的屏幕
          </button>
        )}
        {host && live && !s.guest && (
          <button
            className="button main"
            onClick={() => {
              switchTo('guest');
              returnToCanvas();
            }}
          >
            切换到客户进场
          </button>
        )}
        {host && <Sheet s={s} />}
      </aside>
      <dialog
        ref={dialog}
        className="rv-dialog"
        aria-label="演练操作"
        onCancel={done}
        onClick={(e) => {
          if (e.target === e.currentTarget) done();
        }}
      >
        <div>
          <button className="rv-dismiss" aria-label="关闭弹窗" onClick={done}>
            <X size={18} />
          </button>
          {panel === 'inspect' && (
            <>
              <h2>
                {target} · {scenes[target].title}
              </h2>
              <img
                className="rv-inspect"
                src={scenes[target].src}
                alt={target + ' 版大图 · ' + scenes[target].title}
              />
              <p>设计师自行检查画面。还要确认两版以外的节点、便签和演示留言也可以给这位客户看。</p>
              <button className="button main" onClick={done}>
                返回画布
              </button>
            </>
          )}
          {panel === 'clean' && (
            <>
              <h2>客户能看到这张便签吗？</h2>
              <p>
                能。客户可以看到这张非公开画布中的文字、节点名称和成品。成员内部评论和节点提示词通常不会出现在外部访客视角。
              </p>
              <p>先在专用画布上移出内部说明。演示期间也不要往里面加报价和工作笔记。</p>
              <button className="button main" onClick={() => act({ type: 'clean' })}>
                移出内部便签
              </button>
            </>
          )}
          {panel === 'share' && (
            <>
              <h2>分享发布</h2>
              <p>
                本机只模拟操作，点击不会产生链接或写入剪贴板。主站上这一步会开启分享，复制失败也请检查是否已开启。
              </p>
              {fresh && !s.clean && <p className="rv-warn">还有内部便签，请先移出。</p>}
              <button
                className="button main"
                onClick={() => (!s.clean ? pop('clean') : fresh ? act({ type: 'copy' }) : pop('renew'))}
              >
                {live ? '复制客户演示链接（已开启）' : '复制客户演示链接'}
              </button>
              {live && (
                <button className="button subtle" onClick={() => pop('stopLeft')}>
                  关闭客户演示
                </button>
              )}
            </>
          )}
          {panel === 'clock' && (
            <>
              <h2>演示链接二维码</h2>
              <p>练习不会生成真实的二维码。复制这里的现有链接不会延长有效期。拿到链接的人也能转发。</p>
              <p>
                本机演练还剩 {s.hours} 小时。{host && '试着快进，再从左侧「分享发布」复制一次，看看有效期。'}
              </p>
              <button className="button main" onClick={() => act({ type: 'copyExisting' })}>
                复制链接
              </button>
              {host && (
                <div className="rv-row">
                  <button className="button subtle" onClick={() => act({ type: 'advance', hours: 6 })}>
                    快进 6 小时
                  </button>
                  <button className="button subtle" onClick={() => act({ type: 'advance', hours: s.hours })}>
                    模拟到期
                  </button>
                </div>
              )}
            </>
          )}
          {panel === 'renew' && (
            <>
              <h2>{live ? '续期这张画布？' : '继续用原画布看稿？'}</h2>
              <p>
                有效期会从现在起重算 24
                小时。旧链接和二维码仍能进入，原来的演示评论也会保留。换客户请另备一张只有成稿的新画布。
              </p>
              <button className="button main" onClick={() => act({ type: 'copy' })}>
                {live ? '模拟续期' : '模拟重新开启'}
              </button>
              <button className="button subtle" onClick={done}>
                取消
              </button>
            </>
          )}
          {(panel === 'stop' || panel === 'stopLeft') && (
            <>
              <h2>{panel === 'stop' ? '关闭演示分享？' : '关闭客户演示？'}</h2>
              <p>{closeTitle}已有的演示评论会保留。结束带看只需点「演示中」。</p>
              <div className="rv-row">
                <button className="button subtle" onClick={done}>
                  取消
                </button>
                <button className="button main" onClick={() => act({ type: 'close' })}>
                  {panel === 'stop' ? '确定关闭' : '关闭演示'}
                </button>
              </div>
            </>
          )}
          {panel === 'people' && (
            <>
              <h2>谁在看稿？</h2>
              <p>一禾设计 · 设计师</p>
              {s.guest && <p>客户小林 · 访客</p>}
              <p>有人演示时，换到另一人的视角点「演示」，就能试试申请和交接。</p>
            </>
          )}
          {panel === 'private' && (
            <>
              <h2>这是团队内部的入口</h2>
              <p>
                编辑端「评论留言」用于内部交流。要让客户收到回复，在「留言与评论」找到带「演示」标记的文字反馈，再进入原对话。
              </p>
              {thread && (
                <button className="button main" onClick={() => pop('reply')}>
                  打开演示留言
                </button>
              )}
            </>
          )}
          {(panel === 'reply' || panel === 'pin') && (
            <Feedback key={panel} s={s} send={send} close={done} target={target} reply={panel === 'reply'} />
          )}
          {panel === 'reset' && (
            <>
              <h2>重新练习？</h2>
              <p>本次模拟会话和意见将清空。需要保留记录，请先下载改稿单。</p>
              <div className="rv-row">
                <button className="button subtle" onClick={done}>
                  取消
                </button>
                <button
                  className="button main"
                  onClick={() => {
                    done();
                    reset();
                  }}
                >
                  重新开始
                </button>
              </div>
            </>
          )}
        </div>
      </dialog>
    </div>
  );
}
