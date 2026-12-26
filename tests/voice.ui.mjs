import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { MP4, Input, BufferSource } from 'mediabunny';
import { wavBytes, hz } from '../reader/voice-audio.ts';

const host = 'http://127.0.0.1:1337';
const lesson = '/academy/course-basics-video-edit-audio';
const drill = lesson + '?drill=1';
let browser;
before(async () => {
  browser = await chromium.launch({ channel: 'chrome' });
});
after(async () => {
  await browser?.close();
});
const button = (root, name) => root.getByRole('button', { name, exact: true });
const click = (p, name) => button(p, name).click();
const slider = (p, name) => p.getByRole('slider', { name, exact: true });
const download = async (page, name) => {
  const [item] = await Promise.all([page.waitForEvent('download'), click(page, name)]);
  return readFile(await item.path());
};
async function open(t, phone = false) {
  const page = await browser.newPage({
    baseURL: host,
    serviceWorkers: 'block',
    locale: 'zh-CN',
    viewport: phone ? { width: 320, height: 812 } : { width: 1440, height: 975 },
    isMobile: phone,
    hasTouch: phone,
    acceptDownloads: true,
    colorScheme: phone ? 'dark' : 'light',
  });
  page.setDefaultTimeout(12000);
  const errors = [];
  page.on('pageerror', err => errors.push(err.message));
  await page.route('**/*', r => {
    if (
      r.request().method() === 'GET' &&
      r
        .request()
        .url()
        .startsWith(host + '/')
    )
      return r.continue();
    errors.push(r.request().method() + ' ' + r.request().url());
    return r.abort();
  });
  t.after(async () => {
    await page.context().close();
    assert.deepEqual(errors, []);
  });
  return page;
}
test('配音台切换短句、挪动入点、导出有声视频和单独音轨、封面、同步字幕', async t => {
  const p = await open(t);
  const modules = [];
  p.on('request', r => {
    if (r.url().includes('/chunks/voice-output-')) modules.push(r.url());
  });
  await p.goto(drill);
  await p.getByText(/尾帧约停留 0.21 秒/).waitFor();
  await click(p, '去掉开场');
  for (let i = 0; i < 10; i++) await slider(p, '旁白入点').press('ArrowRight');
  for (let i = 0; i < 8; i++) await slider(p, '钢琴音量').press('ArrowRight');
  await p.getByText('旁白后留白 0.96 秒').waitFor();
  await slider(p, '混音试听进度').press('End');
  await click(p, '试听混音');
  await p.locator('.voice-subtitle').getByText('一杯手冲咖啡的温度').waitFor();
  await p.getByText(/已从头试听/).waitFor();
  const wav = await download(p, '混音 WAV');
  assert.equal(wav.toString('ascii', 0, 4), 'RIFF');
  assert.equal(wav.readUInt32LE(40), 5.042 * hz * 4);
  assert.ok(wav.subarray(100, 15000).some(v => v !== 0));
  const srt = await download(p, '下载同步字幕 SRT');
  assert.match(srt.toString(), /00:00:00,650/);
  assert.doesNotMatch(srt.toString(), /雨夜推门/);
  await slider(p, '混音试听进度').press('Home');
  await p.waitForFunction(() => {
    const v = document.querySelector('.voice video');
    return !v.seeking && v.readyState >= 2 && v.currentTime < 0.1;
  });
  const png = await download(p, '截取封面');
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1280, 720]);
  assert.equal(modules.length, 0);
  const movie = await download(p, '导出 MP4');
  assert.ok(modules.length);
  const input = new Input({ formats: [MP4], source: new BufferSource(movie) });
  try {
    assert.equal((await input.getTracks()).length, 2);
    const picture = await input.getPrimaryVideoTrack();
    const sound = await input.getPrimaryAudioTrack();
    assert.equal(await picture.getCodec(), 'avc');
    assert.equal(await sound.getCodec(), 'aac');
    assert.equal(await sound.getSampleRate(), 48000);
    assert.equal(await picture.getDisplayWidth(), 1280);
    assert.ok(Math.abs((await input.computeDuration()) - 5.042) < 0.1);
  } finally {
    input.dispose();
  }
  await p.reload();
  assert.equal(await slider(p, '钢琴音量').inputValue(), '40');
  assert.equal(await slider(p, '旁白入点').inputValue(), '0.5');
  await click(p, '恢复配音示例');
  assert.equal(await slider(p, '钢琴音量').inputValue(), '0');
});
test('讲解字幕可以搜到具体一句，点击定位、切换步骤并回到配音台', async t => {
  const p = await open(t);
  await p.goto(drill);
  await click(p, '黄昏拉花');
  await click(p, '去掉开场');
  await click(p, '试听混音');
  await click(p, '看第 15 步合成演示');
  await p.waitForFunction(() => {
    const v = document.querySelector('.walkthrough video');
    return v && v.readyState >= 2 && Math.abs(v.currentTime - 214.04) < 0.12;
  });
  assert.equal(await p.locator('.film-index button').count(), 16);
  assert.equal(await p.locator('.voice video').evaluate(v => v.paused), true);
  await p.locator('.transcript summary').click();
  const search = p.getByRole('searchbox', { name: '搜索讲解字幕' });
  await search.fill('找不到的整句');
  await p.getByText(/没有找到这句话/).waitFor();
  await search.fill('下载成片');
  await p.locator('.cue-list button').last().click();
  await p.waitForFunction(() => {
    const v = document.querySelector('.walkthrough video');
    return v.currentTime > 234.25 && v.paused && v.textTracks[0].activeCues.length === 1;
  });
  assert.equal(await p.locator('.progress-row button').nth(15).getAttribute('aria-current'), 'step');
  await p.locator('.cue-list button[aria-current=true]').waitFor();
  await click(p, '动手演练');
  assert.equal(await button(p, '黄昏拉花').getAttribute('aria-pressed'), 'true');
  assert.equal(await button(p, '去掉开场').getAttribute('aria-pressed'), 'true');
});
test('本机旁白不上传、不写入浏览器存储，损坏文件与超长文件不替换当前版本', async t => {
  const p = await open(t, true);
  await p.goto(drill);
  const field = p.locator('.voice input[type=file]');
  const local = async buffer =>
    field.setInputFiles({ name: 'private-coffee.wav', mimeType: 'audio/wav', buffer });
  const tone = seconds => {
    const track = Float32Array.from(
      { length: hz * seconds },
      (_, i) => Math.sin((2 * Math.PI * 330 * i) / hz) * 0.25,
    );
    return Buffer.from(wavBytes({ left: track, right: track }));
  };
  await local(tone(1));
  await p.locator('.voice-text').getByText('1.00 秒').waitFor();
  assert.equal(await button(p, '下载同步字幕 SRT').count(), 0);
  assert.equal(await p.evaluate(() => JSON.stringify(localStorage).includes('private-coffee')), false);
  for (const invalid of [Buffer.alloc(192), tone(15.3), Buffer.alloc(3200000)]) {
    await local(invalid);
    await p.locator('.voice [role=alert]').waitFor();
    await p.locator('.voice-text').getByText('1.00 秒').waitFor();
  }
  await slider(p, '人声音量').press('Home');
  assert.equal(await button(p, '导出 MP4').isDisabled(), true);
  await click(p, '看第 15 步合成演示');
  await p.waitForFunction(() => {
    const list = document.querySelector('.film-index');
    const current = list?.querySelector('button[aria-current=true]');
    return !!current && current.getBoundingClientRect().bottom <= list.getBoundingClientRect().bottom + 1;
  });
  await click(p, '动手演练');
  await p.locator('.voice-text').getByText('1.00 秒').waitFor();
  assert.equal(await p.evaluate(() => document.documentElement.scrollWidth), 320);
  await p.reload();
  await button(p, '本机旁白').waitFor();
  await click(p, '恢复配音示例');
  assert.equal(await button(p, '下载同步字幕 SRT').isEnabled(), true);
});
test('声轨加载失败可重试，不支持 AAC 编码时仍然可以交付 WAV', async t => {
  const p = await open(t);
  await p.addInitScript(() => Object.defineProperty(window, 'AudioEncoder', { value: undefined }));
  await p.route('**/kits/lesson05-narration.mp3', r => r.fulfill({ status: 503, body: '' }), { times: 1 });
  await p.goto(drill);
  await click(p, '重新加载声音');
  await click(p, '导出 MP4');
  await p
    .locator('.voice [role=alert]')
    .getByText(/无法合成 MP4/)
    .waitFor();
  const wav = await download(p, '混音 WAV');
  assert.equal(wav.toString('ascii', 0, 4), 'RIFF');
});
test('手机从雨夜广告看有声版、切换无声版，再进动手演练', async t => {
  const p = await open(t, true);
  await p.goto('/cases/sample-basics-video-edit-audio');
  const player = p.locator('.case-visual .player video');
  await p.waitForFunction(
    () => document.querySelector('.case-visual video')?.textTracks[0]?.cues?.length === 2,
  );
  assert.equal(await player.getAttribute('src'), '/learn/kits/coffee-ad.mp4');
  await click(p, '改后效果');
  assert.equal(await player.getAttribute('src'), '/learn/media/lesson05-video-edit.mp4');
  await click(p, '有声成片');
  assert.equal(await p.evaluate(() => document.documentElement.scrollWidth), 320);
  await p.getByRole('link', { name: '给短片配音' }).click();
  await p.waitForURL(host + drill);
  await p.locator('.voice-wave').waitFor();
});

test('按章跟练在结尾暂停并保留对应步骤，可继续下一章、手动跳章或切到实操', async t => {
  const p = await open(t);
  await p.goto(lesson + '?watch=1&step=14');
  const v = p.locator('.walkthrough video');
  const step = p.locator('.progress-row [aria-current=step]');
  await p.waitForFunction(() => document.querySelector('.walkthrough video')?.readyState >= 2);
  await p.getByRole('checkbox', { name: '每章结束时暂停' }).check();
  await v.evaluate(async v => {
    v.muted = true;
    v.currentTime = 213.55;
    await v.play();
  });
  await p.getByText(/第 14 章已播完/).waitFor();
  assert.ok(await v.evaluate(v => v.paused && v.currentTime < 214.04 && v.currentTime > 213.8));
  assert.match(await step.getAttribute('aria-label'), /第 14 步/);
  await click(p, '播放下一章');
  await p.waitForFunction(() => {
    const v = document.querySelector('.walkthrough video');
    return v && !v.paused && v.currentTime > 214.12 && v.currentTime < 220;
  });
  assert.match(await step.getAttribute('aria-label'), /第 15 步/);
  await v.evaluate(v => {
    v.currentTime = 233.5;
  });
  await p.getByText(/第 15 章已播完/).waitFor();
  await v.evaluate(v => v.play());
  await p.waitForFunction(() => {
    const v = document.querySelector('.walkthrough video');
    return v && !v.paused && v.currentTime > 234.15;
  });
  assert.match(await step.getAttribute('aria-label'), /第 16 步/);
  await p.locator('.film-index button').nth(6).click();
  await p.waitForFunction(() => {
    const v = document.querySelector('.walkthrough video');
    return v.currentTime > 92 && v.currentTime < 94 && !v.paused;
  });
  assert.match(await step.getAttribute('aria-label'), /第 7 步/);
  await v.evaluate(v => {
    v.currentTime = 173;
  });
  await p.locator('.film-index button[aria-current=true]').filter({ hasText: '给广告写一句旁白' }).waitFor();
  await click(p, '重播本章');
  await p.waitForFunction(() => {
    const v = document.querySelector('.walkthrough video');
    return v.currentTime >= 172.83 && v.currentTime < 174;
  });
  await click(p, '试做短片配音');
  await p.locator('.voice-wave').waitFor();
  assert.equal(await v.count(), 0);
});
