import JSZip from 'jszip';

export const proofId = 'basics-prompt-models';
export const primary = [
  {
    id: 'A',
    name: 'Seedream 5.0 Flash',
    src: '/learn/media/lesson02-style-v1.jpg',
    file: '01-citrus-front.jpg',
    size: '1280 × 960',
    format: 'JPG',
    note: '正面平视，磨砂瓶肩的高光很柔，木纹清楚。浅背景里要留意瓶底边界。',
  },
  {
    id: 'B',
    name: 'Seedream 5.5',
    src: '/learn/kits/lesson02-seedream-55.png',
    file: '01-citrus-side.png',
    size: '1280 × 960',
    format: 'PNG',
    note: '瓶子微转，右侧厚度和吸管清楚，长影投向左边。留意暗处与标题的对比。',
  },
] as const;
export const artwork = [
  {
    id: 'C',
    name: '透明贴图',
    src: '/learn/media/lesson02-perfume.png',
    file: '02-citrus-cutout.png',
    size: '512 × 512',
    format: 'PNG',
    step: 6,
    brief: '叠在不同底色上',
    tip: '把底色换成深灰，再看瓶盖和瓶身边缘。普通画布先用单个支持透明背景的模型，再确认开关已打开。',
  },
  {
    id: 'D',
    name: '矢量图标',
    src: '/learn/kits/lesson02-perfume.svg',
    file: '03-citrus-icon.svg',
    size: '512 × 512',
    format: 'SVG',
    step: 7,
    brief: '放大做橱窗图标',
    tip: '放大后检查橙片与叶片的线条。示例由矢量路径组成。在主站切到 SVG 后再检查透明背景选项。',
  },
  {
    id: 'E',
    name: '循环动效',
    src: '/learn/kits/lesson02-perfume.gif',
    file: '04-citrus-light.gif',
    size: '512 × 512',
    format: 'GIF',
    step: 8,
    brief: '让高光扫过瓶身',
    tip: '9 帧，每帧 200 毫秒，一轮 1.8 秒。注意瓶盖位置是否跳动。发给同事时下载 GIF 原件，复制粘贴可能只有一帧。',
  },
] as const;
export const shelf = [...primary, artwork[0]] as const;
export const orders = [
  {
    name: '商品页上新',
    want: 0,
    brief: '正面展示磨砂质感和木纹。另交透明贴图与橱窗矢量图标。',
    formats: [0, 1],
  },
  {
    name: '侧光广告',
    want: 1,
    brief: '要看见瓶身侧面和斜长投影。另交矢量图标与循环高光动效。',
    formats: [1, 2],
  },
] as const;
export type Proof = {
  tab: number;
  order: number;
  winner: number;
  formats: number[];
  note: string;
  format: number;
};
export const newProof = (): Proof => ({ tab: 0, order: 0, winner: -1, formats: [], note: '', format: 0 });
export function restoreProof(value: unknown) {
  const p = value as Partial<Proof> | null;
  const out = newProof();
  if (!p || typeof p !== 'object') return out;
  if (p.order === 1) out.order = 1;
  if (p.tab === 1 || p.tab === 2) out.tab = p.tab;
  if (p.format === 1 || p.format === 2) out.format = p.format;
  if (p.winner === 0 || p.winner === 1) out.winner = p.winner;
  if (typeof p.note === 'string') out.note = [...p.note].slice(0, 72).join('');
  out.formats = artwork.map((_, i) => i).filter(i => Array.isArray(p.formats) && p.formats.includes(i));
  return out;
}
export const proofStep = (p: Proof) => (p.tab === 0 ? 4 : p.tab === 1 ? artwork[p.format].step : 9);
export const toggleIndex = (list: number[], i: number) =>
  list.includes(i) ? list.filter(x => x !== i) : [...list, i].sort((a, b) => a - b);
export function auditProof(p: Proof) {
  const order = orders[p.order];
  const issues: string[] = [];
  if (!primary[p.winner]) issues.push('先从两张棚拍里选一张主图。');
  else if (p.winner !== order.want)
    issues.push(
      p.order === 0
        ? 'B 版露出了瓶子侧面，客户要的是正面。试试 A 版。'
        : 'A 版看不到侧面。再找找有斜长投影的一版。',
    );
  const want: number[] = [...order.formats];
  const missing = want.filter(i => !p.formats.includes(i));
  const extra = p.formats.filter(i => !want.includes(i));
  if (missing.length) issues.push('还缺' + missing.map(i => artwork[i].name).join('和') + '。');
  if (extra.length)
    issues.push('这次用不到' + extra.map(i => artwork[i].format).join('、') + '，请移出交付包。');
  return issues;
}
export function deliveryFiles(p: Proof) {
  const issues = auditProof(p);
  if (issues.length) throw Error(issues.join(''));
  return [primary[p.winner], ...orders[p.order].formats.map(i => artwork[i])];
}
export async function deliveryZip(
  p: Proof,
  load: (src: string) => Promise<Uint8Array> = async src => {
    const r = await fetch(src);
    if (!r.ok) throw Error('素材读取失败');
    return new Uint8Array(await r.arrayBuffer());
  },
) {
  const files = deliveryFiles(p);
  const zip = new JSZip();
  const lines = ['朝雾柑橘   /   ' + orders[p.order].name, '', orders[p.order].brief, '', '交付文件'];
  for (const f of files) {
    const bytes = await load(f.src);
    if (!(await isSample(bytes, f.src))) throw Error('请重新读取 ' + f.file);
    zip.file(f.file, bytes);
    lines.push([f.file, f.size, f.format, bytes.byteLength + ' 字节'].join('    '));
  }
  lines.push('', '主图为棚拍样片。其他文件为配套插画，不是同一张照片的格式转换。');
  if (p.formats.includes(2)) lines.push('GIF 共 9 帧，每帧 200 毫秒，循环周期 1.8 秒。');
  lines.push('SVG 标注的是初始画布宽高。请用支持矢量图的软件打开原件。');
  zip.file('交付清单.txt', lines.join('\r\n'));
  return zip.generateAsync({ type: 'blob' });
}

// Only for these five fixed lesson originals. Check the entire file to catch
// truncated downloads and same-format mixups before producing a client ZIP.
const originals: Record<string, [number, string]> = {
  '/learn/media/lesson02-style-v1.jpg': [
    89992,
    '34ea04e37bf06b858d0ad3a3dd40d72b9b68b858f7f29b7bc163da52c89ead68',
  ],
  '/learn/kits/lesson02-seedream-55.png': [
    1391913,
    '4e929a60ed47de72cd0007081daebe78f1d4f3ddb64aac89bf2a886f2bcbe1e9',
  ],
  '/learn/media/lesson02-perfume.png': [
    53025,
    '3cbef9e870821947d99e3fadf243434cc709b23f38f0b5eeed70ddd602196cfb',
  ],
  '/learn/kits/lesson02-perfume.svg': [
    7988,
    'decfd5872f3213707999ec41178457e7d670e6dfe08613d24b91ad6f359fcffe',
  ],
  '/learn/kits/lesson02-perfume.gif': [
    126827,
    '55ba0ae5f496504ef2381c607564e22c49353a359a7451a0eed028d0502dd9e1',
  ],
};
async function isSample(bytes: Uint8Array, src: string) {
  const [size, expected] = originals[src];
  if (bytes.length !== size) return false;
  const hash = await crypto.subtle.digest('SHA-256', new Uint8Array(bytes));
  return Array.from(new Uint8Array(hash), b => b.toString(16).padStart(2, '0')).join('') === expected;
}
