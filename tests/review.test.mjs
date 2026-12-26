import { test } from 'node:test';
import assert from 'node:assert/strict';
import { exampleAt, milestones, progressOf, scenes, startRoom, transition } from '../reader/review.ts';

const host = { type: 'switch', role: 'host' };
const guest = { type: 'switch', role: 'guest' };
const show = (side) => ({ type: 'show', side });
const ask = (now) => ({ type: 'ask', now });
const tick = (now) => ({ type: 'tick', now });
const answer = (yes, now) => ({ type: 'answer', yes, now });
const advance = (hours) => ({ type: 'advance', hours });
const comment = (side, text) => ({ type: 'comment', side, text });
const reply = (text) => ({ type: 'reply', text });
const like = (side) => ({ type: 'tag', side });
const run = (initial, ...events) =>
  events.reduce(
    (state, event) => transition(state, typeof event === 'string' ? { type: event } : event),
    initial,
  );
const shared = () => run(startRoom(), 'clean', 'copy');
const together = () => run(shared(), guest, 'join', host);
const presenting = () => run(together(), ask(100), show('B'));
const pending = () => run(presenting(), guest, ask(500));
const answered = () =>
  run(presenting(), guest, comment('B', scenes.B.suggestion), host, reply(scenes.B.reply));

function unchanged(state, ...events) {
  const previous = structuredClone(state);
  for (const event of events) assert.deepEqual(run(state, event), previous, JSON.stringify(event));
}
function assertEnded(s, link) {
  assert.equal(s.link, link);
  assert.equal(s.hours, 0);
  assert.equal(s.guest, false);
  assert.equal(s.presenter, null);
  assert.equal(s.request, null);
  assert.equal(s.focus, null);
  assert.equal(s.local, null);
}

test('整理副本前不能开启演示，未入场的客户不能更改画布或留下反馈', () => {
  const fresh = startRoom();
  assert.equal(progressOf(fresh), 0);
  const denied = run(fresh, 'copy');
  assert.equal(denied.link, 'off');
  assert.equal(denied.hours, 0);
  assert.match(denied.notice, /便签/);
  unchanged(fresh, 'join', 'close', 'copyExisting', 'release', ask(0), show('A'), advance(3));
  unchanged(run(fresh, guest), 'clean', 'copy', 'close', 'join', ask(0), show('A'), reply('收到'));
  const live = shared();
  unchanged(live, 'clean', like('A'), comment('B', '客户才可以留言'), reply('还没有客户的意见'));
  unchanged(
    run(live, guest),
    'copy',
    'copyExisting',
    'close',
    advance(1),
    ask(300),
    show('B'),
    'follow',
    like('A'),
    comment('A', '未进场'),
  );
  const admitted = run(live, guest, 'join');
  assert.equal(admitted.guest, true);
  assert.equal(admitted.role, 'guest');
  unchanged(admitted, 'join', 'clean', 'copy', 'close', advance(1), 'release');
});

test('复制现有链接不续期，设计师重新开启或续期会从当下起重算 24 小时', () => {
  const room = shared();
  assert.equal(room.hours, 24);
  unchanged(room, advance(0), advance(-1), advance(NaN), advance(Infinity));
  const later = run(room, advance(6));
  assert.equal(later.hours, 18);
  const copied = run(later, 'copyExisting');
  assert.equal(copied.hours, 18);
  assert.match(copied.notice, /复制/);
  const client = run(later, guest, 'join', 'copyExisting');
  assert.equal(client.hours, 18);
  assert.match(client.notice, /复制/);
  const renewed = run(client, host, 'copy');
  assert.equal(renewed.hours, 24);
  assert.equal(renewed.guest, true);
  assert.equal(run(renewed, advance(23.5)).hours, 0.5);
  assertEnded(run(later, advance(18)), 'expired');
  assertEnded(run(later, advance(25)), 'expired');
});

test('客户脱离跟随后可以看自己的版本，再次跟随按设计师当前画面定位', () => {
  const first = presenting();
  assert.equal(first.focus, 'B');
  assert.equal(first.local, 'B');
  assert.equal(first.showed, true);
  unchanged(first, 'follow', ask(400));
  const separate = run(first, guest, 'follow', show('A'));
  assert.equal(separate.left, true);
  assert.equal(separate.following, false);
  assert.equal(separate.local, 'A');
  assert.equal(separate.focus, 'B');
  const overview = run(separate, host, show(null));
  assert.equal(overview.focus, null);
  assert.equal(overview.local, 'A');
  const again = run(overview, guest, 'follow');
  assert.equal(again.back, true);
  assert.equal(again.following, true);
  assert.equal(again.local, null);
  assert.equal(run(again, host, show('B')).local, 'B');
  assert.equal(first.following, true);
  assert.equal(first.focus, 'B');
});

test('演示权申请只由当前演示者处理。拒绝保留当前画面，同意时重置双方大图', () => {
  const invitation = pending();
  assert.deepEqual(invitation.request, { from: 'guest', until: 10500 });
  assert.equal(invitation.presenter, 'host');
  assert.equal(invitation.role, 'host');
  unchanged(invitation, tick(10499), ask(3000));
  const other = run(invitation, guest);
  unchanged(other, answer(true, 620), answer(false, 620), 'release', ask(620));
  const rejected = run(invitation, answer(false, 10499));
  assert.equal(rejected.request, null);
  assert.equal(rejected.presenter, 'host');
  assert.equal(rejected.focus, 'B');
  assert.equal(rejected.local, 'B');
  unchanged(rejected, tick(11000), answer(true, 12000));
  const granted = run(invitation, answer(true, 900));
  assert.equal(granted.presenter, 'guest');
  assert.equal(granted.request, null);
  assert.equal(granted.focus, null);
  assert.equal(granted.local, null);
  unchanged(granted, 'release');
  const back = run(granted, host, ask(1000));
  assert.deepEqual(back.request, { from: 'host', until: 11000 });
  assert.equal(back.role, 'guest');
  assert.equal(run(back, answer(true, 1100)).presenter, 'host');
});

test('申请满 10 秒自动交接，边界时刻的迟到拒绝不覆盖结果。提前交出演示权会撤回待处理申请', () => {
  const room = pending();
  for (const event of [tick(10500), tick(10501), answer(false, 10500), ask(10501)]) {
    const granted = run(room, event);
    assert.equal(granted.presenter, 'guest');
    assert.equal(granted.request, null);
    assert.match(granted.notice, /自动/);
  }
  const stopped = run(room, 'release');
  assert.equal(stopped.stopped, true);
  assert.equal(stopped.request, null);
  assert.equal(stopped.presenter, null);
  assert.equal(stopped.guest, true);
  assert.equal(stopped.link, 'live');
  unchanged(stopped, tick(15000), answer(true, 15000));
  const spoken = run(stopped, guest, comment('A', '停止带看后仍可留言'));
  assert.equal(spoken.thread.comment, '停止带看后仍可留言');
});

test('只贴标签不能代替改稿意见。保留一版原文、换行与回复，拒绝空白、越权或第二次写入', () => {
  const room = run(presenting(), guest, like('A'));
  assert.equal(room.tag, 'A');
  assert.equal(room.thread, null);
  unchanged(room, reply('不能把赞当成回复对象'), comment('B', ' \t\n '));
  unchanged(run(room, host), reply('还没有文字意见'));
  const original = 'B 版保留暖光。\n左侧说明放大一级。';
  const note = run(room, comment('B', '  ' + original + '\n'));
  assert.deepEqual(note.thread, { side: 'B', comment: original, reply: '' });
  assert.equal(note.tag, 'A');
  unchanged(note, reply('自己回复'), comment('A', '换成 A 版'), comment('B', '改写原文'));
  const designer = run(note, host);
  unchanged(designer, comment('B', '试图改动客户原文'), reply('   '));
  Object.freeze(designer.thread);
  Object.freeze(designer);
  const revisions = run(designer, reply('  一禾设计\n正在校样。 '));
  assert.deepEqual(revisions.thread, { side: 'B', comment: original, reply: '一禾设计\n正在校样。' });
  unchanged(revisions, reply('覆盖第一条回复'));
  assert.equal(note.thread.reply, '');
  assert.equal(run(revisions, guest).thread.comment, original);
});

test('长留言及回复最多 80 个字符，末尾的表情符号保持完整', () => {
  const idea = '改'.repeat(79) + '💡';
  const response = '好'.repeat(79) + '🪴';
  const state = run(together(), guest, comment('A', idea + '多余字'), host, reply(response + '结尾'));
  assert.deepEqual(state.thread, { side: 'A', comment: idea, reply: response });
});

test('从整理到收回走完六个步骤。结束带看保留链接，关闭分享保留原意见和答复', () => {
  let s = startRoom();
  const sequence = [progressOf(s)];
  for (const action of [
    ['clean'],
    ['copy', guest, 'join'],
    [host, ask(20), show('A')],
    [guest, comment('A', scenes.A.suggestion)],
    [host, reply(scenes.A.reply), 'release'],
    ['close'],
  ]) {
    s = run(s, ...action);
    sequence.push(progressOf(s));
  }
  assert.equal(milestones.length, 6);
  assert.deepEqual(sequence, [0, 1, 2, 3, 4, 5, 6]);
  assertEnded(s, 'closed');
  assert.deepEqual(s.thread, { side: 'A', comment: scenes.A.suggestion, reply: scenes.A.reply });
});

test('关闭或到期立即停止带看、取消申请。旧计时事件和访客操作不能串入重新开启的会场', () => {
  for (const [event, status] of [
    ['close', 'closed'],
    [advance(24), 'expired'],
  ]) {
    const room = run(answered(), guest, ask(500));
    const ended = run(room, event);
    assertEnded(ended, status);
    assert.equal(progressOf(ended), milestones.length);
    assert.deepEqual(ended.thread, room.thread);
    unchanged(
      ended,
      'join',
      tick(10501),
      answer(true, 10501),
      ask(11000),
      show('A'),
      'copyExisting',
      'close',
    );
    unchanged(run(ended, guest), 'copy', 'join', 'follow', like('A'), comment('A', '已经离开'));
    const reopened = run(ended, 'copy');
    assert.equal(reopened.hours, 24);
    assert.equal(reopened.link, 'live');
    assert.equal(reopened.guest, false);
    assert.equal(reopened.presenter, null);
    assert.equal(reopened.request, null);
    unchanged(reopened, tick(10501), answer(true, 10502));
    const same = run(reopened, guest, 'join');
    assert.deepEqual(same.thread, room.thread);
    assert.equal(same.local, null);
    const another = startRoom();
    assert.equal(another.thread, null);
    assert.equal(another.clean, false);
    assert.equal(another.request, null);
    unchanged(another, tick(10500), answer(true, 10501));
  }
});

test('客户迟到时只有设计师正在演示的大图会同步。无人在演示时，两边各看各的版本', () => {
  const alone = run(shared(), show('B'));
  assert.equal(alone.showed, false);
  const joined = run(alone, guest, 'join');
  assert.equal(joined.local, null);
  assert.equal(joined.showed, false);
  unchanged(joined, 'follow');
  const privateView = run(joined, show('A'), host, show('B'));
  assert.equal(privateView.local, 'A');
  assert.equal(privateView.focus, 'B');
  assert.equal(privateView.showed, false);
  assert.equal(progressOf(privateView), 2);
  const waiting = run(shared(), ask(0), show('B'));
  assert.equal(waiting.focus, 'B');
  assert.equal(waiting.local, null);
  assert.equal(waiting.showed, false);
  const arriving = run(waiting, guest, 'join');
  assert.equal(arriving.showed, true);
  assert.equal(arriving.local, 'B');
  assert.equal(progressOf(arriving), 3);
});

test('客户主讲时，脱离跟随的设计师可以独立查看大图，不能带动客户切图', () => {
  const client = run(together(), guest, ask(0));
  assert.equal(client.presenter, 'guest');
  unchanged(client, 'follow');
  const browsing = run(client, host, 'follow', guest, show('B'));
  assert.equal(browsing.local, 'B');
  assert.equal(browsing.focus, null);
  const designer = run(browsing, host, show('A'));
  assert.equal(designer.focus, 'A');
  assert.equal(designer.local, 'B');
  assert.equal(designer.showed, false);
  unchanged(designer, 'release');
  const zoomOut = run(designer, guest, show(null));
  assert.equal(zoomOut.local, null);
  assert.equal(zoomOut.focus, 'A');
  assert.equal(zoomOut.showed, false);
});

test('演示中续期保留同一会场的申请。关闭或过期后重开，需要重新入场和演示', () => {
  const renew = run(pending(), advance(3), 'copy');
  assert.equal(renew.hours, 24);
  assert.equal(renew.guest, true);
  assert.equal(renew.presenter, 'host');
  assert.deepEqual(renew.request, { from: 'guest', until: 10500 });
  assert.equal(run(renew, tick(10500)).presenter, 'guest');
  const stopped = run(presenting(), guest, 'follow', 'follow', host, 'release');
  const flags = ['showed', 'left', 'back', 'stopped'];
  for (const key of flags) assert.equal(stopped[key], true, key);
  for (const event of ['close', advance(24)]) {
    const restart = run(stopped, event, 'copy');
    assert.equal(restart.hours, 24);
    assert.equal(restart.guest, false);
    assert.equal(progressOf(restart), 1);
    for (const key of flags) assert.equal(restart[key], false, key);
    unchanged(run(restart, guest), 'copyExisting', comment('A', '旧访客不能留言'), like('A'), ask(0));
    const returning = run(restart, guest, 'join');
    assert.equal(returning.following, true);
    assert.equal(returning.local, null);
    assert.equal(progressOf(returning), 2);
    for (const key of flags) assert.equal(returning[key], false, key);
  }
});

const chapter = (role, number, expected) => {
  const state = exampleAt(role, number);
  const name = role + ' ' + number;
  for (const [key, value] of Object.entries(expected)) assert.deepEqual(state[key], value, name + ' ' + key);
  assert.equal(state.request, null, name);
  if (state.guest || state.presenter) assert.equal(state.link, 'live', name);
  if (state.link === 'live') {
    assert.equal(state.clean, true, name);
    assert.ok(state.hours > 0 && state.hours <= 24, name);
  } else {
    assertEnded(state, state.link);
  }
  if (state.thread) {
    assert.equal(state.thread.side, 'B', name);
    assert.equal(state.thread.comment, scenes.B.suggestion, name);
  }
  return state;
};

test('设计师八个单章可独立进入并接着操作。第六章先由客户申请，设计师再作决定', () => {
  const demo = (number, expected) => chapter('host', number, { role: 'host', ...expected });
  const clean = demo(1, { clean: false, link: 'off' });
  assert.equal(run(clean, 'clean').clean, true);
  const open = demo(2, { clean: true, link: 'off' });
  assert.equal(run(open, 'copy').link, 'live');
  const renew = demo(3, { link: 'live', hours: 18, guest: false });
  assert.equal(run(renew, 'copyExisting').hours, 18);
  assert.equal(run(renew, 'copy').hours, 24);
  const start = demo(4, { guest: true, presenter: null });
  assert.equal(run(start, ask(50)).presenter, 'host');
  const present = demo(5, { guest: true, presenter: 'host', focus: null, local: null });
  assert.equal(run(present, show('A')).local, 'A');
  const request = demo(6, { role: 'guest', guest: true, presenter: 'host', focus: 'B', local: 'B' });
  const decide = run(request, ask(100));
  assert.equal(decide.role, 'host');
  assert.deepEqual(decide.request, { from: 'guest', until: 10100 });
  assert.equal(run(decide, answer(true, 110)).presenter, 'guest');
  const stop = demo(7, { guest: true, presenter: 'host' });
  assert.equal(stop.thread.reply, scenes.B.reply);
  assert.equal(run(stop, 'release').stopped, true);
  const close = demo(8, { stopped: true, presenter: null, guest: true });
  assert.equal(close.thread.reply, scenes.B.reply);
  assert.equal(progressOf(run(close, 'close')), 6);
});

test('客户八个单章覆盖进场、独立浏览、回到演示、反馈和关闭后的只读结果', () => {
  const demo = (number, expected) => chapter('guest', number, { role: 'guest', ...expected });
  const arrive = demo(1, { link: 'live', guest: false });
  unchanged(arrive, 'copyExisting', comment('B', '还没入场'));
  assert.equal(run(arrive, 'join').guest, true);
  for (const number of [2, 3]) {
    const viewing = demo(number, { guest: true, presenter: 'host', focus: 'B', local: 'B', following: true });
    assert.equal(run(viewing, 'follow').following, false);
  }
  const separate = demo(4, { guest: true, presenter: 'host', following: false, focus: 'B', local: 'A' });
  assert.equal(run(separate, 'follow').local, 'B');
  const canvas = demo(5, { guest: true, presenter: 'host', focus: 'B', local: null, thread: null });
  assert.equal(run(canvas, like('B')).tag, 'B');
  const leave = demo(6, { guest: true, presenter: 'host', focus: null, local: null, thread: null });
  assert.equal(run(leave, comment('B', '请放大说明')).thread.comment, '请放大说明');
  const waiting = demo(7, { guest: true });
  assert.equal(waiting.thread.reply, '');
  unchanged(waiting, reply('客户不能替设计师作答'));
  assert.equal(run(waiting, host, reply('收到')).thread.reply, '收到');
  const ended = demo(8, { link: 'closed', guest: false });
  assert.equal(ended.thread.reply, scenes.B.reply);
  unchanged(ended, 'join', 'copy', 'copyExisting', ask(1), comment('A', '新意见'));
  assert.equal(progressOf(ended), 6);
  assert.equal(exampleAt('guest', 6).thread, null);
  assert.equal(exampleAt('host', 1).clean, false);
});

test('客户获准演示后可以反过来带设计师看稿。设计师单独浏览后可恢复跟随', () => {
  const granted = run(pending(), answer(true, 600), guest, show('A'));
  assert.equal(granted.focus, 'A');
  assert.equal(granted.local, 'A');
  const individual = run(granted, host, 'follow', show(null), guest, show('B'));
  assert.equal(individual.local, 'B');
  assert.equal(individual.focus, null);
  const back = run(individual, host, 'follow');
  assert.equal(back.focus, 'B');
  assert.equal(back.presenter, 'guest');
  unchanged(back, 'release');
  unchanged(run(back, guest), 'follow', 'close', advance(6));
});

test('客户在设计师之后进入会自动指定主讲。客户先到、设计师后到，需要主动接手', () => {
  const automatic = run(shared(), guest, { type: 'join', hostPresent: true }, host);
  assert.equal(automatic.presenter, 'host');
  assert.equal(run(automatic, show('B')).local, 'B');
  assert.equal(run(automatic, 'release').link, 'live');
  const manual = run(shared(), guest, { type: 'join', hostPresent: false }, host);
  assert.equal(manual.presenter, null);
  assert.equal(run(manual, ask(44)).presenter, 'host');
  assert.equal(run(manual, show('A')).local, null);
});
