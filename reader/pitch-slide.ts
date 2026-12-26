import { clean, type Pitch, type Scene } from './agent-model';
export function loadPhoto(url: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = url;
  });
}
// Lay out the same 16:9 slide for the browser, the in-page presentation and the PNG.
export function drawSlide(
  canvas: HTMLCanvasElement,
  scene: Scene,
  p: Pitch,
  hero: HTMLImageElement,
  product: HTMLImageElement,
) {
  canvas.width = 1920;
  canvas.height = 1080;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw Error('canvas');
  const day = scene === 'reading',
    ink = day ? '#243729' : '#ffdfae',
    body = day ? '#435449' : '#e5d5c4';
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.fillStyle = day ? '#ecefe6' : '#251f1b';
  ctx.fillRect(0, 0, 1920, 1080);
  const width = 1180,
    ratio = (width / 1080) * hero.height;
  ctx.drawImage(hero, (hero.width - ratio) / 2, 0, ratio, hero.height, 740, 0, width, 1080);
  const type = (
    size: number,
    weight = 450,
    family = '-apple-system, "PingFang SC", "Microsoft YaHei", sans-serif',
  ) => {
    ctx.font = weight + ' ' + size + 'px ' + family;
  };
  ctx.fillStyle = ink;
  for (const [i, h] of [10, 22, 42, 28, 15, 29, 8].entries()) {
    ctx.beginPath();
    ctx.roundRect(77 + i * 9, 91 - h / 2, 5, h, 3);
    ctx.fill();
  }
  type(25, 620);
  ctx.fillText('S A G E', 155, 101);
  type(22, 500);
  ctx.textAlign = 'right';
  ctx.fillText(day ? '01    /    午后阅读' : '02    /    双人晚餐', 661, 101);
  ctx.textAlign = 'left';
  const rule = (y: number) => {
    ctx.fillStyle = ink + '4d';
    ctx.fillRect(77, y, 584, 1.5);
    ctx.fillStyle = ink;
  };
  rule(149);
  const title = clean(p.title);
  type(82, 600);
  const first = [...title];
  if (first.length > 7) {
    const comma = first.findIndex((v, i) => i >= 2 && i <= 5 && '，、！：'.includes(v));
    const cut = comma < 0 ? Math.ceil(first.length / 2) : comma + 1;
    ctx.fillText(first.slice(0, cut).join(''), 74, 296, 588);
    ctx.fillText(first.slice(cut).join(''), 74, 404, 588);
  } else ctx.fillText(title, 74, 364, 588);
  type(32, 420);
  ctx.fillStyle = body;
  const rows: string[] = [];
  let text = '';
  for (const ch of clean(p.body)) {
    if (text && ctx.measureText(text + ch).width > 553 && !'，。；！？、）》”'.includes(ch)) {
      rows.push(text);
      text = '';
    }
    text += ch;
  }
  rows.push(text);
  rows.slice(0, 5).forEach((line, i) => ctx.fillText(line, 79, 504 + i * 55, 584));
  rule(792);
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(77, 839, 170, 170, 22);
  ctx.clip();
  ctx.drawImage(product, 77, 839, 170, 170);
  ctx.restore();
  type(31, 580);
  ctx.fillText('鼠尾草绿音箱', 281, 893);
  type(24, 450);
  ctx.fillStyle = body;
  ctx.fillText('银色旋钮  /  细密声孔', 281, 944);
  for (const [i, color] of ['#89937c', '#bcb6ab', day ? '#c48245' : '#ba7141'].entries()) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(294 + i * 38, 988, 12, 0, Math.PI * 2);
    ctx.fill();
  }
}
export function photoBlob(canvas: HTMLCanvasElement) {
  return new Promise<Blob>((ok, bad) =>
    canvas.toBlob(blob => (blob ? ok(blob) : bad(Error('png'))), 'image/png'),
  );
}
