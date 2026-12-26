import { WORDMARK_D_GOLD, WORDMARK_D_INK, WORDMARK_W } from './logoWordmark';
import { loadPhoto } from './pitch-slide';

type Review = {
  side: 'A' | 'B';
  author: string;
  comment: string;
  reply: string;
  closed: boolean;
};

let photos: Promise<HTMLImageElement[]> | undefined;
const revisions = new WeakMap<HTMLCanvasElement, symbol>();

function slides() {
  return (photos ??= Promise.all([
    loadPhoto('/learn/media/speaker-reading.jpg'),
    loadPhoto('/learn/media/speaker-dinner.jpg'),
  ]).catch(error => {
    photos = undefined;
    throw error;
  }));
}

const typeface = '-apple-system, "PingFang SC", "Microsoft YaHei", sans-serif';
const ink = '#202322';
const muted = '#636865';
const accent = '#235b49';
const silver = '#c7ccc8';

function clean(text: string) {
  return text
    .replace(/\r\n?/g, '\n')
    .replace(/[\u0000-\u0009\u000b-\u001f\u2028\u2029]+/g, ' ')
    .trim();
}

// Keep intentional line breaks where possible. If someone pasted a list of
// very short lines, reflow the whole note instead of dropping its last lines.
function note(ctx: CanvasRenderingContext2D, value: string, x: number, empty: string) {
  const raw = clean(value);
  const source = [...raw].slice(0, 80).join('') || empty;
  const character = new Intl.Segmenter('zh-CN', { granularity: 'grapheme' });
  function wrap(s: string) {
    const lines: string[] = [];
    let line = '';
    for (const { segment } of character.segment(s)) {
      const punctuation = /^[，。！？、；：”’）」』】.,!?;:]/.test(segment);
      if (segment === '\n' || (line && ctx.measureText(line + segment).width > (punctuation ? 848 : 815))) {
        lines.push(line.trim());
        line = '';
      }
      if (segment !== '\n') line += segment;
    }
    if (line) lines.push(line.trim());
    return lines;
  }
  ctx.font = '400 33px ' + typeface;
  let lines = wrap(source);
  if (lines.length === 2 && !source.includes('\n')) {
    // Balance short comments at a natural pause without adding a third line.
    let best = Infinity;
    for (const stop of source.matchAll(/[。！？；，,.!?;]|\s+/gu)) {
      const cut = stop.index! + stop[0].length;
      const pair = [source.slice(0, cut).trim(), source.slice(cut).trim()];
      const [a, b] = pair.map(t => ctx.measureText(t).width);
      const score = Math.abs(a - b);
      if (a && b && Math.max(a, b) <= 848 && score < best) {
        lines = pair;
        best = score;
      }
    }
  }
  if (lines.length > 4) {
    const flat = source.replace(/\s*\n+\s*/g, ' ');
    for (let size = 33; lines.length > 4 && size >= 21; size -= 2) {
      ctx.font = '400 ' + size + 'px ' + typeface;
      lines = wrap(flat);
    }
    // Even a fallback font with unusually wide glyphs must fit above the footer.
    if (lines.length > 4) {
      const glyphs = Array.from(character.segment(flat), s => s.segment);
      lines = [0, 20, 40, 60].map(i => glyphs.slice(i, i + 20).join(''));
    }
  }
  ctx.fillStyle = raw ? ink : muted;
  lines.forEach((line, i) => ctx.fillText(line, x, 1029 + 46 * i, 848));
}

/** Draw an internal record of a local exercise. Never send it or create a share link. */
export async function reviewSheet(c: HTMLCanvasElement, input: Review): Promise<void> {
  const revision = Symbol();
  revisions.set(c, revision);
  const { side, author, comment, reply, closed } = input;
  const images = await slides();
  if (revisions.get(c) !== revision) return;

  const ctx = c.getContext('2d');
  if (!ctx) throw Error('画布不可用');
  c.width = 1920;
  c.height = 1350;
  ctx.imageSmoothingQuality = 'high';
  ctx.fillStyle = '#f7f7f3';
  ctx.fillRect(0, 0, c.width, c.height);
  const label = (
    text: string,
    x: number,
    y: number,
    size: number,
    weight: number,
    color = ink,
    max = 1760,
  ) => {
    ctx.font = weight + ' ' + size + 'px ' + typeface;
    ctx.fillStyle = color;
    ctx.fillText(text, x, y, max);
  };
  const rule = (y: number) => {
    ctx.fillStyle = silver;
    ctx.fillRect(80, y, 1760, 2);
  };
  const pill = (x: number, y: number, w: number, h: number, color: string) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, h / 2);
    ctx.fill();
  };
  ctx.save();
  ctx.translate(80, 56);
  ctx.scale(131 / WORDMARK_W, 131 / WORDMARK_W);
  ctx.fillStyle = ink;
  ctx.fill(new Path2D(WORDMARK_D_INK));
  ctx.fillStyle = '#9fa7a4';
  ctx.fill(new Path2D(WORDMARK_D_GOLD));
  ctx.restore();
  ctx.fillStyle = silver;
  ctx.fillRect(243, 59, 2, 35);
  label('内部改稿单', 278, 87, 30, 550);
  pill(1664, 46, 176, 60, '#e3e8e3');
  label('本地演练', 1700, 86, 26, 560, accent);
  rule(134);

  label('听见日常 · 两版选稿', 77, 226, 66, 630);
  // Repeat the target outside the image so it is unambiguous when printed.
  ctx.textAlign = 'right';
  label('本次反馈针对 ' + side + ' 版', 1840, 222, 32, 540, accent);
  ctx.textAlign = 'left';

  images.forEach((img, i) => {
    const x = i === 0 ? 80 : 976;
    const id = i === 0 ? 'A' : 'B';
    const selected = side === id;
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x, 267, 864, 486, 18);
    ctx.clip();
    ctx.drawImage(img, x, 267, 864, 486);
    ctx.restore();
    pill(x, 783, 62, 62, selected ? accent : '#e3e6e2');
    ctx.textAlign = 'center';
    label(id, x + 31, 826, 32, 620, selected ? 'white' : ink);
    ctx.textAlign = 'left';
    label(i === 0 ? '午后阅读' : '双人晚餐', x + 83, 828, 35, 580);
    if (selected) {
      ctx.beginPath();
      ctx.moveTo(x + 687, 798);
      ctx.lineTo(x + 712, 798);
      ctx.arcTo(x + 718, 798, x + 718, 804, 6);
      ctx.lineTo(x + 718, 816);
      ctx.arcTo(x + 718, 822, x + 712, 822, 6);
      ctx.lineTo(x + 699, 822);
      ctx.lineTo(x + 687, 830);
      ctx.closePath();
      ctx.fillStyle = accent;
      ctx.fill();
      label('客户留言', x + 740, 825, 29, 540, accent);
    }
  });
  rule(879);
  label('01', 80, 955, 25, 600, accent);
  label('留言人', 132, 956, 26, 510, muted);
  const name = clean(author).replace(/\s+/g, ' ') || '客户小林';
  ctx.font = '600 35px ' + typeface;
  if (ctx.measureText(name).width <= 695) {
    label(name, 237, 958, 35, 600);
  } else {
    const parts = Array.from(new Intl.Segmenter('zh-CN').segment(name), s => s.segment);
    const mid = Math.ceil(parts.length / 2);
    label(parts.slice(0, mid).join(''), 237, 939, 27, 560, ink, 695);
    label(parts.slice(mid).join(''), 237, 973, 27, 560, ink, 695);
  }
  label('02', 976, 955, 25, 600, accent);
  label('回复人', 1028, 956, 26, 510, muted);
  label('一禾设计', 1133, 958, 35, 600);
  note(ctx, comment, 80, '尚未留言');
  note(ctx, reply, 976, '尚未回复');
  rule(1225);
  const status = closed ? accent : '#924815';
  pill(80, 1276, 18, 18, status);
  label(
    closed ? '演练中的演示链接已关闭' : '未手动关闭演示链接，请核对访问状态',
    118,
    1295,
    28,
    520,
    status,
  );
  ctx.textAlign = 'right';
  label('仅供内部复盘，未实际分享', 1840, 1295, 27, 470, muted);
  ctx.textAlign = 'left';
}
