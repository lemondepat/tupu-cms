import { orders, primary, type Proof } from './proof';
import { loadPhoto } from './pitch-slide';
export const proofPhotos = () => Promise.all(primary.map(item => loadPhoto(item.src)));
export function drawProof(c: HTMLCanvasElement, photos: HTMLImageElement[], p: Proof) {
  const ctx = c.getContext('2d');
  if (!ctx) throw Error('画布不可用');
  c.width = 1920;
  c.height = 1200;
  const ink = '#29251f',
    muted = '#625b50',
    green = '#305f46';
  const type = (size: number, weight: number = 450) => {
    ctx.font = weight + ' ' + size + 'px "PingFang SC","Microsoft YaHei",sans-serif';
  };
  const print = (s: string, x: number, y: number, color: string = ink) => {
    ctx.fillStyle = color;
    ctx.fillText(s, x, y);
  };
  const rule = (y: number) => {
    ctx.fillStyle = '#cec6b8';
    ctx.fillRect(76, y, 1768, 2);
  };
  ctx.fillStyle = '#f8f5ee';
  ctx.fillRect(0, 0, c.width, c.height);
  type(26, 600);
  print('T u p u     /     S T U D I O     0 2', 76, 75, green);
  ctx.textAlign = 'right';
  type(25);
  print('内部选稿     /     ' + orders[p.order].name, 1844, 75, muted);
  ctx.textAlign = 'left';
  rule(101);
  type(60, 620);
  print('朝雾柑橘', 75, 189);
  type(32, 530);
  print('CITRUS   01', 375, 184, muted);
  ctx.textAlign = 'right';
  type(28);
  print('香水主视觉    ·    同一提示词，两个模型', 1844, 181, muted);
  ctx.textAlign = 'left';
  primary.forEach((a, i) => {
    const x = i === 0 ? 76 : 976;
    ctx.drawImage(photos[i], x, 236, 868, 651);
    type(34, 615);
    print(a.id + '     ' + a.name, x, 951);
    type(23);
    print(a.format + '     /     ' + a.size, x, 994, muted);
    if (i === p.winner) {
      ctx.fillStyle = green;
      ctx.beginPath();
      ctx.roundRect(x + 716, 910, 152, 60, 30);
      ctx.fill();
      type(24, 550);
      print('选为主图', x + 744, 949, '#fff');
    }
  });
  rule(1030);
  type(26, 535);
  print('审稿意见', 76, 1093, green);
  const note = p.note.trim() || orders[p.order].brief;
  const lines: string[] = [];
  let row = '';
  type(27);
  for (const ch of note.replace(/[\u0000-\u001f]+/g, ' ')) {
    if (row && ctx.measureText(row + ch).width > 1520 && !/[，。！？、]/.test(ch)) {
      lines.push(row);
      row = '';
    }
    row += ch;
  }
  lines.push(row);
  lines.slice(0, 2).forEach((s, i) => print(s, 295, 1093 + 44 * i));
}
