// Narrate an isolated product walkthrough with two sentences per chapter.
// No microphone, remote audio or pre-recorded pointer paths.
import { resolve } from 'node:path';
import { existsSync } from 'node:fs';
import { writeFile, mkdir } from 'node:fs/promises';
import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';

export async function narrator({ page, talk, dir, output, posterAt, check = false }) {
  const staging = dir + 'cut-' + process.pid,
    frameRate = 24;
  await mkdir(dir, { recursive: true });
  const installed = resolve('.local/capture/node_modules/@ffmpeg-installer/darwin-arm64/ffmpeg');
  const ffmpeg = process.env.FFMPEG || (existsSync(installed) ? installed : 'ffmpeg');
  if (!check && spawnSync(ffmpeg, ['-version']).status !== 0) {
    throw Error('请在 FFMPEG 环境变量中指定带 libx264 的 ffmpeg。');
  }
  const chapters = [],
    subtitleLines = [],
    speech = [];
  const wait = t =>
    new Promise(res => setTimeout(res, check ? Math.max(0, Math.min(180, t)) : Math.max(0, t)));
  let clock,
    encoder,
    ready,
    timer,
    frame = 0,
    latest;
  const now = () => performance.now();
  const exec = (name, args, opts = {}) => {
    const r = spawnSync(name, args, { maxBuffer: 64000000, ...opts });
    if (r.status !== 0) throw Error(name + ' ' + r.stderr?.toString().slice(-240));
    return r.stdout;
  };
  function stamp(sec) {
    return new Date(Math.round(sec * 1000)).toISOString().slice(11, 23);
  }
  async function record() {
    const cdp = await page.context().newCDPSession(page);
    encoder = spawn(
      ffmpeg,
      [
        '-hide_banner',
        '-loglevel',
        'error',
        '-y',
        '-f',
        'image2pipe',
        '-framerate',
        String(frameRate),
        '-c:v',
        'mjpeg',
        '-i',
        'pipe:0',
        '-an',
        '-c:v',
        'libx264',
        '-pix_fmt',
        'yuv420p',
        '-crf',
        '17',
        '-threads',
        '5',
        '-preset',
        'veryfast',
        staging + '.mp4',
      ],
      { stdio: ['pipe', 'inherit', 'inherit'] },
    );
    ready = once(encoder, 'close');
    encoder.stdin.on('error', e => console.error(e.message));
    cdp.on('Page.screencastFrame', ({ data, sessionId }) => {
      latest = Buffer.from(data, 'base64');
      cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
    });
    await cdp.send('Page.startScreencast', {
      format: 'jpeg',
      quality: 96,
      maxWidth: 1920,
      maxHeight: 1080,
      everyNthFrame: 1,
    });
    latest = latest || (await page.screenshot({ type: 'jpeg', quality: 96 }));
    clock = now();
    timer = setInterval(() => {
      while (frame <= ((now() - clock) * frameRate) / 1000) {
        encoder.stdin.write(latest);
        frame++;
      }
    }, 18);
  }
  async function line(index, part, action) {
    const began = now(),
      offset = check ? 0 : (began - clock) / 1000;
    const track = speech[2 * index + part - 1];
    if (part === 1) {
      chapters.push({
        seconds: index ? Number(offset.toFixed(2)) : 0,
        title: talk[index][0],
        step: index + 1,
      });
      await page
        .locator('#lesson-info')
        .evaluate(
          (el, title) => (el.textContent = title),
          String(index + 1).padStart(2, '0') + '   ' + talk[index][0],
        );
    }
    if (track) {
      track.start = offset + 0.22;
      subtitleLines.push(
        stamp(track.start) +
          ' --> ' +
          stamp(track.start + track.pcm.length / 96000) +
          '\n' +
          talk[index][part],
      );
    }
    if (action) await action();
    await wait((track ? track.pcm.length / 96 : 0) + 600 - (now() - began));
  }
  async function point(loc, click = true) {
    await loc.waitFor();
    const { x, y, width, height } = await loc.boundingBox();
    await page.mouse.move(x + width / 2, y + height / 2, { steps: check ? 2 : 14 });
    await wait(240);
    if (click) await loc.click();
  }
  async function finish() {
    clearInterval(timer);
    encoder.stdin.end();
    if ((await ready)[0]) throw Error('录制失败');
    const pcm = Buffer.alloc(Math.ceil((frame / frameRate) * 48000) * 2);
    for (const clip of speech) clip.pcm.copy(pcm, Math.round(clip.start * 48000) * 2);
    const args = ['-hide_banner', '-loglevel', 'error', '-y'];
    const prefix = output;
    exec(
      ffmpeg,
      [
        ...args,
        '-i',
        staging + '.mp4',
        '-f',
        's16le',
        '-ar',
        '48000',
        '-ac',
        '1',
        '-i',
        'pipe:0',
        '-c:v',
        'copy',
        '-c:a',
        'aac',
        '-b:a',
        '112k',
        '-movflags',
        '+faststart',
        prefix + '.mp4',
      ],
      { input: pcm },
    );
    exec(ffmpeg, [
      ...args,
      '-ss',
      String(posterAt(chapters)),
      '-i',
      prefix + '.mp4',
      '-frames:v',
      '1',
      '-q:v',
      '2',
      prefix + '.jpg',
    ]);
    await writeFile(prefix + '.zh-CN.vtt', 'WEBVTT\n\n' + subtitleLines.join('\n\n') + '\n');
    await writeFile(prefix + '.json', JSON.stringify(chapters, null, 2) + '\n');
    console.log(prefix, frame / frameRate, chapters);
  }
  if (!check)
    for (const [i, t] of talk.flatMap(row => row.slice(1)).entries()) {
      const file = dir + 'phrase-' + i + '.aiff';
      exec('say', ['-v', 'Tingting', '-r', '200', '-o', file, t]);
      const pcm = exec(ffmpeg, [
        '-v',
        'error',
        '-i',
        file,
        '-af',
        'volume=1.6,alimiter=limit=0.95:level=0',
        '-ar',
        '48000',
        '-ac',
        '1',
        '-f',
        's16le',
        'pipe:1',
      ]);
      speech.push({ pcm, start: 0 });
    }
  async function start({ labelStyle = '' } = {}) {
    await page.addStyleTag({
      content: `
 .canvas-topbar-status,.presence-bar,.user-menu,.user-trigger,.format-total,.tutorial-voice-mute-btn,.tutorial-voice-rate-btn,.tutorial-replay-btn{visibility:hidden!important}
 #lesson-info{position:fixed;top:10px;left:50%;transform:translateX(-50%);z-index:2147483644;pointer-events:none;padding:8px 18px;border:1px solid #fff4;border-radius:14px;background:#101217ee;color:#fff;font:550 18px "PingFang SC",sans-serif;}
 #tutorial-point{position:fixed;width:32px;height:32px;background:#fed36033;border:2px solid #ffda70;border-radius:50%;pointer-events:none;z-index:2147483640;transform:translate(-50%,-50%);transition:background .15s}
 #tutorial-point.on{background:#fcc740a8}
 ${labelStyle}
 `,
    });
    await page.evaluate(() => {
      const dot = document.createElement('div'),
        caption = document.createElement('div');
      dot.id = 'tutorial-point';
      caption.id = 'lesson-info';
      document.body.append(caption, dot);
      addEventListener('pointermove', e => {
        dot.style.left = e.clientX + 'px';
        dot.style.top = e.clientY + 'px';
      });
      addEventListener('pointerdown', () => {
        dot.classList.add('on');
        setTimeout(() => dot.classList.remove('on'), 330);
      });
    });
    await page.mouse.move(697, 435);
    await page.waitForTimeout(650);
    if (!check) await record();
  }
  function close() {
    clearInterval(timer);
    if (encoder && !encoder.stdin.writableEnded) encoder.stdin.end();
  }
  return { start, finish, close, line, point, wait };
}
