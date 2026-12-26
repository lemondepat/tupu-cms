// This lesson is a two-role rehearsal. The clock, people and comments exist
// only in this page. There is no share URL, clipboard or network adapter.
export type Role = 'host' | 'guest';
export type Side = 'A' | 'B';
export const roleName = { host: '一禾设计', guest: '客户小林' };
export const scenes = {
  A: {
    title: '午后阅读',
    src: '/learn/media/speaker-reading.jpg',
    suggestion: 'A 版午后阅读，保留斜阳和翻开的书。请把音箱放大一点，让主角更突出。',
    reply: '收到。我会保留夕阳和书，把音箱放大，再请你确认构图。',
  },
  B: {
    title: '双人晚餐',
    src: '/learn/media/speaker-dinner.jpg',
    suggestion: 'B 版双人晚餐，保留桌面暖光。左侧说明放大一级，方便手机阅读。',
    reply: '收到。我会保留暖光，把左侧说明放大一级，再发一版供你用手机确认。',
  },
};
export const project = '听见日常 · 两版选稿';
export const reviewPath = '/academy/client-review';
export const reviewTitle = '带客户看两版提案，收齐改稿意见';
export type Thread = { side: Side; comment: string; reply: string };
export type ReviewState = {
  role: Role;
  clean: boolean;
  link: 'off' | 'live' | 'closed' | 'expired';
  hours: number;
  guest: boolean;
  presenter: Role | null;
  request: { from: Role; until: number } | null;
  following: boolean;
  focus: Side | null;
  local: Side | null;
  showed: boolean;
  left: boolean;
  back: boolean;
  stopped: boolean;
  thread: Thread | null;
  tag: Side | null;
  notice: string;
};
export const startRoom = (): ReviewState => ({
  role: 'host',
  clean: false,
  link: 'off',
  hours: 0,
  guest: false,
  presenter: null,
  request: null,
  following: true,
  focus: null,
  local: null,
  showed: false,
  left: false,
  back: false,
  stopped: false,
  thread: null,
  tag: null,
  notice: '',
});
export type ReviewEvent =
  | { type: 'clean' | 'copy' | 'copyExisting' | 'follow' | 'release' | 'close' }
  | { type: 'join'; hostPresent?: boolean }
  | { type: 'switch'; role: Role }
  | { type: 'advance'; hours: number }
  | { type: 'ask' | 'tick'; now: number }
  | { type: 'answer'; yes: boolean; now: number }
  | { type: 'show'; side: Side | null }
  | { type: 'tag'; side: Side }
  | { type: 'comment'; side: Side; text: string }
  | { type: 'reply'; text: string };
const textLimit = (value: string) => Array.from(value.trim()).slice(0, 80).join('');
export function transition(s: ReviewState, e: ReviewEvent): ReviewState {
  const live = s.link === 'live',
    host = s.role === 'host',
    speaker = s.presenter === s.role;
  const patch = (p: Partial<ReviewState>, notice = ''): ReviewState => ({ ...s, ...p, notice });
  const end = (expired: boolean) =>
    patch(
      {
        link: expired ? 'expired' : 'closed',
        hours: 0,
        guest: false,
        presenter: null,
        request: null,
        focus: null,
        local: null,
        following: true,
        showed: false,
        left: false,
        back: false,
        stopped: false,
      },
      expired
        ? '有效期到了。这个演练只模拟链接再次打开时的结果。'
        : '已关闭演示分享。访客已退出，原来的演示留言仍在。',
    );
  function give(role: Role, auto = false) {
    return patch(
      { presenter: role, request: null, focus: null, local: null, following: true, stopped: false },
      auto
        ? '申请持续了 10 秒，演示权已自动移交给' + roleName[role] + '。'
        : '现在由' + roleName[role] + '演示。',
    );
  }
  if (s.request && (e.type === 'tick' || e.type === 'answer' || e.type === 'ask') && e.now >= s.request.until)
    return give(s.request.from, true);
  switch (e.type) {
    case 'clean':
      return host && !live ? patch({ clean: true }, '已在练习副本里移出便签。现在只剩下两版提案。') : s;
    case 'copy': {
      if (!host) return s;
      if (!s.clean) return patch({}, '先移出内部便签。练习会提醒你检查，主站点击复制就可能直接开启分享。');
      return patch(
        { link: 'live', hours: 24 },
        live
          ? '左侧重新复制，到期时间从现在起重算 24 小时。'
          : s.link === 'off'
            ? '已模拟开启，有效期 24 小时。真实操作完成后再把链接交给客户。'
            : '同一张画布重新开启后，原来的链接也能再次使用。',
      );
    }
    case 'copyExisting':
      return live && (host || s.guest) ? patch({}, '已模拟复制现有链接。到期时间不变。') : s;
    case 'advance': {
      if (!live || !host || !Number.isFinite(e.hours) || e.hours <= 0) return s;
      if (e.hours >= s.hours) return end(true);
      return patch({ hours: s.hours - e.hours }, '已快进 ' + e.hours + ' 小时。计时仅用于本次练习。');
    }
    case 'switch':
      return patch({ role: e.role });
    case 'join': {
      // In an idle room, when the first visitor arrives the longest-present member
      // becomes presenter. When the visitor arrives first, no one is auto-assigned.
      const automatic = !!e.hostPresent && !s.presenter;
      return live && !s.guest
        ? patch(
            {
              role: 'guest',
              guest: true,
              presenter: automatic ? 'host' : s.presenter,
              following: true,
              local: s.presenter === 'host' ? s.focus : null,
              showed: s.presenter === 'host' && !!s.focus,
            },
            automatic
              ? '设计师在场，客户进来后自动由设计师带看。现在切回设计师。'
              : '已用「客户小林」进入。客户可以看稿、反馈，也可以申请演示。',
          )
        : s;
    }
    case 'ask':
      if (!live || speaker || (!host && !s.guest) || s.request || !Number.isFinite(e.now)) return s;
      return s.presenter
        ? patch(
            { request: { from: s.role, until: e.now + 10000 }, role: s.presenter },
            '已切到当前演示者。申请还在时，10 秒不回应会自动同意。',
          )
        : give(s.role);
    case 'tick':
      return s;
    case 'answer':
      if (!s.request || !speaker) return s;
      return e.yes ? give(s.request.from) : patch({ request: null }, '已拒绝申请。演示权还在你手里。');
    case 'release':
      return speaker
        ? patch(
            { presenter: null, request: null, focus: null, local: null, following: true, stopped: true },
            '已交出演示权。链接仍然有效，客户可以继续看稿。',
          )
        : s;
    case 'show': {
      if (!live || (!host && !s.guest)) return s;
      if (host)
        return patch({
          focus: e.side,
          local: speaker && s.guest && s.following ? e.side : s.local,
          showed: s.showed || (speaker && !!e.side && s.guest && s.following),
        });
      return patch({
        local: e.side,
        focus: speaker && s.following ? e.side : s.focus,
        showed: s.showed || (speaker && !!e.side && s.following),
      });
    }
    case 'follow':
      if (!live || !s.guest || !s.presenter || speaker) return s;
      if (host)
        return s.following
          ? patch({ following: false }, '设计师可以独立看稿，客户演示的画面不受影响。')
          : patch({ following: true, focus: s.local }, '已回到客户正在展示的画面。');
      return s.following
        ? patch({ following: false, left: true }, '已脱离。客户现在可以单独看另一版，设计师的画面不受影响。')
        : patch(
            { following: true, local: s.focus, back: true, showed: s.showed || !!s.focus },
            '已回到设计师的视角。',
          );
    case 'tag':
      return !host && s.guest
        ? patch({ tag: e.side }, '已贴赞。标签不能回复，需要文字改稿意见时请点「评论」。')
        : s;
    case 'comment': {
      const comment = textLimit(e.text);
      if (host || !s.guest || s.thread || !comment) return s;
      return patch(
        { thread: { side: e.side, comment, reply: '' } },
        '意见已钉在' + e.side + '版旁。点「完成」退出落点模式。',
      );
    }
    case 'reply': {
      const reply = textLimit(e.text);
      if (!host || !s.thread || !live || !reply || s.thread.reply) return s;
      return patch({ thread: { ...s.thread, reply } }, '已在原留言下回复。请对照双方意见，确认还要改什么。');
    }
    case 'close':
      return host && live ? end(false) : s;
  }
}

export const milestones = ['整理画布', '开启演示', '带看提案', '客户反馈', '回复意见', '收回链接'] as const;
export function progressOf(s: ReviewState) {
  if (!s.clean) return 0;
  if ((s.link === 'closed' || s.link === 'expired') && s.thread?.reply) return 6;
  if (s.link !== 'live' || !s.guest) return 1;
  if (s.thread) return s.thread.reply ? 5 : 4;
  if (!s.showed) return 2;
  return 3;
}
export function exampleAt(role: Role, ch: number): ReviewState {
  let s = startRoom();
  function run(e: ReviewEvent) {
    s = transition(s, e);
  }
  if (role === 'host' && ch === 1) return s;
  run({ type: 'clean' });
  if (role === 'host' && ch === 2) return s;
  run({ type: 'copy' });
  if (role === 'host' && ch === 3) {
    run({ type: 'advance', hours: 6 });
    return s;
  }
  if (role === 'guest' && ch === 1) {
    run({ type: 'switch', role: 'guest' });
    return s;
  }
  run({ type: 'join' });
  run({ type: 'switch', role: 'host' });
  if (role === 'host' && ch === 4) return s;
  run({ type: 'ask', now: 0 });
  if (role === 'host' && ch === 5) return s;
  run({ type: 'show', side: 'B' });
  run({ type: 'switch', role: 'guest' });
  // Later clips pick up after the client has practiced leaving and resuming follow.
  if (role === 'guest' && ch >= 5) {
    run({ type: 'follow' });
    run({ type: 'follow' });
  }
  if (role === 'guest' && ch <= 5) {
    if (ch === 4) {
      run({ type: 'follow' });
      run({ type: 'show', side: 'A' });
    }
    if (ch === 5) run({ type: 'show', side: null });
    return s;
  }
  if (role === 'host' && ch === 6)
    return { ...s, notice: '以客户身份点「演示」申请接手。随后自动切到设计师处理。' };
  run({ type: 'switch', role: 'host' });
  run({ type: 'show', side: null });
  run({ type: 'switch', role: 'guest' });
  if (role === 'guest' && ch === 6) return s;
  run({ type: 'comment', side: 'B', text: scenes.B.suggestion });
  if (role === 'guest' && ch === 7) return s;
  run({ type: 'switch', role: 'host' });
  run({ type: 'reply', text: scenes.B.reply });
  if (role === 'host' && ch === 7) return s;
  run({ type: 'release' });
  if (role === 'guest') {
    run({ type: 'close' });
    run({ type: 'switch', role: 'guest' });
  }
  return s;
}
