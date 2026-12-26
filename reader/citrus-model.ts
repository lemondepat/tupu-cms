// Imported by the classroom and the isolated main-app editor bundle. Renderer sizes are
// source-image pixels. No URL, font or document from a form is passed through to the renderer.
export const citrusId = 'design-poster-layout';
export const citrusRoute = '/academy/course-' + citrusId;
export const citrusDrill = citrusRoute + '?drill=1';
export const citrusFilmUrl = citrusDrill + '&typefilm=1';
export const citrusEditor = '/learn/image-editor/?project=citrus';
export const citrusKey = 'tupu.citrus.exercises.v1';
export const citrusReceipt = 'tupu.learn.citrus.result';
export const pictures = {
  water: '/learn/media/lesson02-style-v2.jpg',
  light: '/learn/media/lesson02-style-v1.jpg',
  sample: '/learn/media/lesson11-poster.jpg',
  paper: '/learn/kits/citrus-paper.png',
  dusk: '/learn/kits/citrus-dusk.png',
  applied: '/learn/kits/citrus-light.png',
} as const;
export const brief = {
  hero: '晨光柑橘',
  english: 'CITRUS DAWN',
  scent: '冷压佛手柑与白雪松的自然呼吸',
  amount: '50ml EDP',
};
export const labels = { hero: '主标题', english: '英文副标', scent: '香调说明', amount: '容量与浓度' };
export type Copy = keyof typeof brief;
export const fields = Object.keys(brief) as Copy[];
export type Stock = 'water' | 'light';
export type Panel = 'paper' | 'dusk' | 'jade';
export const inks = {
  paper: ['暖纸', '#f5f0e3', '#36271b'],
  dusk: ['深棕', '#392716', '#faf0de'],
  jade: ['松绿', '#233a33', '#faf2d8'],
} as const;
export type Design = typeof brief & {
  stock: Stock;
  right: boolean;
  panel: Panel;
  size: number;
  locked: boolean;
};
export const citrusTasks = [
  [
    '把主标题改成「晨光柑橘」。',
    '双击画面上的「晨光橙香」，改为「晨光」和「柑橘」两行。手机可以选中主标题层再编辑文字。',
  ],
  ['把落款改成「50ml EDP」。', '双击落款，把 30 改为 50，数字后保留小写的 ml、空格和大写的 EDP。'],
  ['锁定改好的落款。', '退出文字输入。在图层列表里找到「容量与浓度」旁的锁，点击锁定。'],
];
export const draft = (done = true): Design => ({
  ...brief,
  stock: 'water',
  right: false,
  panel: 'paper',
  size: 137,
  locked: done,
  ...(done ? {} : { hero: '晨光橙香', amount: '30ml EDP' }),
});
export const dusk = (): Design => ({ ...draft(), panel: 'dusk', right: true });
export const limits = { hero: 4, english: 15, scent: 18, amount: 12 };
function plain(value: string) {
  return value
    .normalize('NFC')
    .replace(/[\x00-\x1f\x7f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/gu, '')
    .trim();
}
export function safeDesign(raw?: Partial<Design> | null): Design {
  const doc = draft();
  if (!raw) return doc;
  for (const k of fields) {
    const s = raw[k];
    if (typeof s === 'string') doc[k] = Array.from(plain(s)).slice(0, limits[k]).join('');
  }
  return {
    ...doc,
    stock: raw.stock === 'light' ? 'light' : 'water',
    panel: raw.panel === 'dusk' || raw.panel === 'jade' ? raw.panel : 'paper',
    size:
      typeof raw.size === 'number' && Number.isFinite(raw.size)
        ? Math.round(Math.max(84, Math.min(raw.size, 144)))
        : 137,
    right: raw.right === true,
    locked: raw.locked === true,
  };
}
export function differences(d: Design) {
  return fields.filter((k) => d[k] !== brief[k]);
}
export function sameDesign(a: Design, b: Design) {
  return (
    fields.every((k) => a[k] === b[k]) &&
    a.locked === b.locked &&
    a.size === b.size &&
    a.right === b.right &&
    a.panel === b.panel &&
    a.stock === b.stock
  );
}
export function layoutKey(plan: Design) {
  return [plan.panel, plan.right ? 1 : 0, plan.size].join('-');
}
function breakAt(s: string, n: number) {
  const chars = Array.from(s);
  if (chars.length <= n) return s;
  return chars.slice(0, n).join('') + '\n' + chars.slice(n).join('');
}
// Conservative width estimate for custom labels. The editor still measures the
// actual glyphs, including fallback fonts, when painting and exporting PSD.
function fit(text: string, size: number, tracking = 0) {
  const units = Array.from(text).reduce(
    (n, ch) =>
      n + (ch === ' ' ? 0.33 : /[A-Z]/.test(ch) ? 0.79 : /[a-z0-9]/.test(ch) ? 0.61 : 1.04) + tracking / 1000,
    0,
  );
  return Math.max(14, Math.min(size, Math.floor(309 / Math.max(units, 1))));
}
export function citrusDoc(raw: Design, path: (src: string) => string = (src) => src) {
  const plan = safeDesign(raw),
    src = path(pictures[plan.stock]);
  const [, paper, fill] = inks[plan.panel],
    x = plan.right ? 916 : 64;
  const rectangle = { kind: 'rect', angle: 0, radius: 0, opacity: 1 };
  const text = (id: Copy, y: number, size: number, tracking = 0, content?: string, weight = 500) => {
    const title = content ?? plan[id];
    const lineHeight = id === 'hero' ? 1.03 : 1.2;
    return {
      id,
      name: labels[id],
      kind: 'text',
      text: title || ' ',
      font: 'noto-sans',
      align: 'left',
      x,
      y,
      w: 317,
      h: size * 1.13 * (1 + lineHeight * (title.split('\n').length - 1)),
      weight,
      angle: 0,
      size,
      fill,
      lineHeight,
      letterSpacing: tracking,
      opacity: 1,
    };
  };
  return {
    version: 1,
    base: { src, w: 1280, h: 960 },
    layers: [
      {
        ...rectangle,
        id: 'column',
        name: '侧栏底色',
        x: plan.right ? 851 : 0,
        y: 0,
        w: 429,
        h: 960,
        opacity: 0.96,
        fill: paper,
      },
      text('english', 104, plan.english === brief.english ? 26 : fit(plan.english, 26, 165), 165),
      { ...rectangle, id: 'separator', name: '分隔线', x, y: 173, w: 301, h: 2, fill },
      text('hero', 235, plan.size, 0, breakAt(plan.hero, 2)),
      text('scent', 624, 27, 0, breakAt(plan.scent, 10), 400),
      { ...text('amount', 831, fit(plan.amount, 31, 60), 60), ...(plan.locked ? { locked: true } : {}) },
    ],
    sources: [{ base: true, url: src, label: plan.stock === 'water' ? '水影底图' : '浅色底图', ids: [] }],
  };
}
type Item = { kind: string; id: string; hidden?: boolean; locked?: boolean; text?: string; opacity: number };
// Also embedded as a standalone function in the isolated editor.
export function citrusChecks(doc: { layers: Item[] }): [boolean, boolean, boolean] {
  const layer = (id: string) =>
    doc.layers.find((l) => l.id === id && l.kind === 'text' && !l.hidden && l.opacity > 0);
  const amount = layer('amount');
  return [
    layer('hero')?.text?.trim().replace(/\r?\n/g, '') === '晨光柑橘',
    amount?.text?.trim() === '50ml EDP',
    !!amount?.locked,
  ];
}
export const archivePath = (url: string) => 'assets/' + url.split('/').at(-1);
export function guidePlan(input: string) {
  return (
    '保留原片中央的木盖、瓶身和倒影。' +
    input.trim() +
    '\n主标题「' +
    brief.hero +
    '」，英文副标「' +
    brief.english +
    '」，香调说明「' +
    brief.scent +
    '」，落款「' +
    brief.amount +
    '」。'
  );
}
export const sideBrief = '在画面左侧三分之一内排一列深棕色文字，加浅色底，落款避开水面反光。';
