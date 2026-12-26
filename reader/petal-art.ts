import { originals, sizeOf, cleanCard, themes, sheetNames, type Invitation } from './petal';
import { loadPhoto } from './pitch-slide';
import poster from '../public/learn/kits/bloom.json';

const sans = '"Helvetica Neue",Arial,"PingFang SC",sans-serif';
const serif = 'Georgia,"Times New Roman",serif';
type Pen = CanvasRenderingContext2D;
const brush = (c: HTMLCanvasElement) => {
  const pen = c.getContext('2d');
  if (!pen) throw Error('无法使用画布');
  return pen;
};
function type(
  p: Pen,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  px: number,
  weight: number,
  font = sans,
  align: CanvasTextAlign = 'left'
) {
  p.textAlign = align;
  p.textBaseline = 'alphabetic';
  p.font = weight + ' ' + px + 'px ' + font;
  const w = p.measureText(text).width;
  if (w > maxWidth) p.font = weight + ' ' + Math.floor((px * maxWidth) / w) + 'px ' + font;
  p.fillText(text, x, y, maxWidth);
}
function line(p: Pen, x: number, y: number, x1: number, y1: number) {
  p.beginPath();
  p.moveTo(x, y);
  p.lineTo(x1, y1);
  p.stroke();
}
export const layerList = [...poster.layers]
  .reverse()
  .map((l) => ({ id: l.id, name: l.name, kind: l.kind }))
  .concat([{ id: 'paper', name: '底图', kind: 'image' }]);
export async function layerView(hidden: string[], selected: string, gray: boolean, solo: boolean) {
  const c = document.createElement('canvas');
  c.width = poster.base.w;
  c.height = poster.base.h;
  const p = brush(c);
  const [paper, flower] = await Promise.all([
    loadPhoto(originals.paper),
    loadPhoto(gray ? originals.gray : originals.current),
  ]);
  const visible = (id: string) => !hidden.includes(id) && (!solo || selected === id);
  if (visible('paper')) p.drawImage(paper, 0, 0, 720, 880);
  for (const l of poster.layers) {
    if (!visible(l.id)) continue;
    if (l.kind === 'image') p.drawImage(flower, l.x, l.y, l.w, l.h);
    else {
      p.fillStyle = l.fill || '#1b39bb';
      type(p, l.text || '', l.x, l.y + (l.size || 20) * 0.99, l.w, l.size || 20, l.weight || 600);
    }
  }
  const box = poster.layers.find((l) => l.id === selected);
  if (box && visible(selected)) {
    p.save();
    p.lineWidth = 2.5;
    p.strokeStyle = '#376bfc';
    p.strokeRect(box.x, box.y, box.w, box.h);
    for (const x of [box.x, box.x + box.w])
      for (const y of [box.y, box.y + box.h]) {
        p.fillStyle = '#fff';
        p.fillRect(x - 6, y - 6, 12, 12);
        p.strokeRect(x - 6, y - 6, 12, 12);
      }
    p.restore();
  }
  return c;
}
type Layer = { name: string; canvas: HTMLCanvasElement };
export function cardArt(photo: HTMLImageElement, s: Invitation, layers?: Layer[]) {
  const card = cleanCard(s);
  const { wide, scale, shift, heading, dates, venue, over } = card;
  const { width: w, height: h } = sizeOf(wide);
  const { ink, paper, accent } = themes[card.theme];
  function surface() {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }
  const result = surface();
  const draw: Record<string, (p: Pen) => void> = {
    色纸(p) {
      p.fillStyle = paper;
      p.fillRect(0, 0, w, h);
    },
    装饰线与序号(p) {
      p.lineWidth = 2;
      line(p, 55, 105, w - 55, 105);
      if (wide) line(p, 57, 768, 637, 768);
      p.fillStyle = accent;
      p.beginPath();
      p.arc(72, 66, 15, 0, Math.PI * 2);
      p.fill();
      p.fillStyle = ink;
      type(p, 'BOTANICAL EXHIBITION', 103, 77, 520, 31, 620);
      type(p, 'BLOOM     /     Nº 01', w - 55, 77, 360, 29, 550, sans, 'right');
    },
    展览英文标题(p) {
      // Keep the type at one measure across the available width, regardless of installed serif.
      p.save();
      p.font = 'normal 359px ' + serif;
      const word = p.measureText('Bloom').width;
      p.translate(wide ? 45 : 38, wide ? 398 : 397);
      p.scale((wide ? 760 : 994) / word, 1);
      p.fillText('Bloom', 0, 0);
      p.restore();
    },
    虞美人(p) {
      const size = ((wide ? 688 : 830) * scale) / 100;
      const height = (size * photo.naturalHeight) / photo.naturalWidth;
      const center = Math.min(w - size / 2, Math.max(size / 2, (wide ? 972 : 540) + shift));
      const y = Math.max(126, (wide ? 224 : 349) + (wide ? 9 : 7) * (94 - scale));
      // The stem should leave the visible card through the lower edge; no stretched petals.
      const bottom = y + height;
      if (bottom < h) {
        p.drawImage(
          photo,
          0,
          photo.naturalHeight - 6,
          photo.naturalWidth,
          5,
          center - size / 2,
          bottom - 2,
          size,
          h - bottom + 3
        );
      }
      p.drawImage(photo, center - size / 2, y, size, height);
    },
    中文标题与展期(p) {
      if (wide) {
        type(p, heading, 55, 656, 440, 134, 610);
        type(p, dates, 55, 898, 570, 67, 560);
      } else {
        type(p, heading, 50, 1238, 369, 117, 630);
        type(p, dates, w - 55, 1234, 385, 50, 610, sans, 'right');
      }
    },
    展览地点与落款(p) {
      type(p, venue, 56, h - 72, wide ? 566 : 398, wide ? 37 : 31, 550);
      type(p, 'INVITATION', w - 56, h - 72, 278, 29, 560, sans, 'right');
    },
  };
  for (const name of sheetNames(over)) {
    // Render the same composite as PNG. Recombining transparent canvases can round colors twice.
    function paint(c: HTMLCanvasElement) {
      const p = brush(c);
      p.save();
      p.fillStyle = ink;
      p.strokeStyle = ink;
      p.textAlign = 'left';
      p.textBaseline = 'alphabetic';
      draw[name](p);
      p.restore();
    }
    paint(result);
    if (layers) {
      const canvas = surface();
      paint(canvas);
      layers.push({ name, canvas });
    }
  }
  return result;
}
export async function layeredFile(photo: HTMLImageElement, settings: Invitation) {
  const { writePsd } = await import('./psd-writer');
  const children: Layer[] = [];
  const canvas = cardArt(photo, settings, children);
  const psd = writePsd(
    { width: canvas.width, height: canvas.height, canvas, children },
    { trimImageData: true }
  );
  return new Blob([psd], { type: 'image/vnd.adobe.photoshop' });
}
