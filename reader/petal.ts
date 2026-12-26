// Both routes use the same transparent source. The extracted copy is smaller
// because the poster editor renders at the artwork's current dimensions.
export const splitId = 'whatsnew-layer-split';
export const transparentId = 'whatsnew-transparent-png';
export const isPetal = (id?: string) => id === splitId || id === transparentId;
export const originals = {
  poster: '/learn/media/wn-layer-bloom-poster.jpg',
  paper: '/learn/kits/wn-bloom-bg.png',
  poppy: '/learn/kits/poppy.png',
  current: '/learn/kits/poppy-current.png',
  gray: '/learn/media/bloom-flower.png',
  terrace: '/learn/media/wn1-poppy-terrace.jpg',
  flat: '/learn/media/whatsnew-transparent-png.jpg',
} as const;
export const materials = {
  poppy: { title: '虞美人原件', size: '1122 × 1402', file: '虞美人-原始素材.png' },
  current: { title: '当前效果 · 朱红', size: '554 × 692', file: '虞美人-当前效果.png' },
  gray: { title: '当前效果 · 黑白', size: '554 × 692', file: '虞美人-当前效果-黑白.png' },
} as const;
export type Material = keyof typeof materials;
export type Mode = 'split' | 'clear';
export type Tab = 'source' | 'alpha' | 'scene' | 'card';
export const modeOf = (id: string): Mode => (id === splitId ? 'split' : 'clear');
export const entry = (mode: Mode) => '/academy/course-' + (mode === 'split' ? splitId : transparentId);
export const offset = (mode: Mode) => (mode === 'split' ? 0 : 1);
export function tabFor(mode: Mode, index: number): Tab {
  const i = index - offset(mode);
  if (i >= 8) return 'card';
  return i >= 5 ? 'scene' : 'source';
}
export const tabStep = (mode: Mode, tab: Tab) =>
  tab === 'source' ? 2 : offset(mode) + (tab === 'alpha' ? 4 : tab === 'scene' ? 5 : 8);
export const chooseAsset = (original: boolean, gray: boolean): Material =>
  original ? 'poppy' : gray ? 'gray' : 'current';
export const options = [
  { label: '快速拆分', use: '按主体拆开，合并装饰。规整横排文字可以改，其他文字可能保留为图片。' },
  { label: '自动拆分', use: '由模型判断要拆的元素。适合同时有花朵、标题和日期的海报。' },
  { label: '自定义拆分', use: '在「下一步」中描述或框选目标，再确认。适合只想点名某个元素。' },
] as const;
export type Settings = { format: 'png' | 'jpeg'; alpha: boolean; subject: boolean; location: boolean };
export const clearDefaults = (): Settings => ({ format: 'png', alpha: false, subject: true, location: true });
export const correctSettings = (): Settings => ({
  format: 'png',
  alpha: true,
  subject: true,
  location: false,
});
export function updateFormat(s: Settings, f: Settings['format']): Settings {
  return { ...s, format: f, alpha: f === 'png' && s.alpha };
}
export function prepareTips(s: Settings) {
  const tips: string[] = [];
  if (s.format !== 'png') tips.push('JPG 不保留透明度。先切回 PNG。');
  else if (!s.alpha) tips.push('请打开「透明背景」。仅有 PNG 格式也能得到不透明的图。');
  if (!s.subject) tips.push('请把花朵和完整轮廓写进提示词。');
  if (s.location) tips.push('把桌面和花瓶留到下一步，先移除场景描述。');
  return tips;
}
export const themes = [
  { name: '象牙纸', paper: '#fff7e4', ink: '#1939b7', accent: '#fb5c2e' },
  { name: '深海蓝', paper: '#122544', ink: '#f7efd9', accent: '#c3e670' },
  { name: '春芽绿', paper: '#dbecb6', ink: '#103f32', accent: '#f65831' },
] as const;
export type Invitation = {
  wide: boolean;
  theme: number;
  heading: string;
  dates: string;
  venue: string;
  scale: number;
  shift: number;
  over: boolean;
};
export const invitation = (): Invitation => ({
  wide: false,
  theme: 0,
  heading: '花期',
  dates: '04.16 — 05.24',
  venue: '上海 · 植物艺术展',
  scale: 94,
  shift: 0,
  over: true,
});
export const sizeOf = (wide: boolean) =>
  wide ? { width: 1440, height: 1080 } : { width: 1080, height: 1440 };
export const visibleText = (s: string, limit: number) =>
  Array.from(s.replace(/[\x00-\x1F\u200B\u2060\u202A-\u202E\u2066-\u2069]/g, '').trim())
    .slice(0, limit)
    .join('');
export function cleanCard(s: Invitation): Invitation {
  return {
    ...s,
    theme: Number.isInteger(s.theme) && themes[s.theme] ? s.theme : 0,
    heading: visibleText(s.heading, 6),
    dates: visibleText(s.dates, 22),
    venue: visibleText(s.venue, 20),
    scale: Math.min(110, Math.max(73, Number.isFinite(s.scale) ? s.scale : 94)),
    shift: Math.min(90, Math.max(-90, Number.isFinite(s.shift) ? s.shift : 0)),
  };
}
export function sheetNames(over: boolean) {
  return [
    '色纸',
    '装饰线与序号',
    ...(over ? ['展览英文标题', '虞美人'] : ['虞美人', '展览英文标题']),
    '中文标题与展期',
    '展览地点与落款',
  ];
}
