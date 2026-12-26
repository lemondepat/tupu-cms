import JSZip from 'jszip';
import {
  brief,
  fields,
  labels,
  inks,
  pictures,
  citrusDoc,
  safeDesign,
  archivePath,
  citrusKey,
  differences,
  type Design,
} from './citrus-model';

const modulePath = '/learn/image-editor/assets/studio-render.js';
type Engine = { renderCitrus: (plan: Design, psd: boolean) => Promise<Blob> };
export async function compose(plan: Design, psd = false) {
  const engine: Engine = await import(modulePath);
  return engine.renderCitrus(safeDesign(plan), psd);
}
export function copyForEditor(plan: Design) {
  const key = citrusKey + '.';
  let stamp = Date.now();
  while (localStorage.getItem(key + stamp) !== null) stamp++;
  const id = String(stamp);
  localStorage.setItem(key + id, JSON.stringify({ doc: citrusDoc(plan), receipt: '' }));
  localStorage.setItem(key + 'active', id);
}

export function proofSheet(d: Design) {
  const errors = differences(d);
  return [
    '灵感图谱 · 晨光柑橘 / 交稿校对',
    '底图为' +
      (d.stock === 'water' ? '逆光水影' : '浅色静物') +
      '，' +
      inks[d.panel][0] +
      (d.right ? '右栏' : '左栏') +
      '，主标题字号 ' +
      d.size +
      '。',
    '以下数据为教学示例。真实交付请用客户核准的产品信息、容量、浓度和授权字体。',
    '',
    ...fields.flatMap((k) => [
      labels[k] + '  ' + d[k],
      d[k] === brief[k] ? '与课堂清单一致' : '与课堂清单有差异，请核对「' + brief[k] + '」',
      '',
    ]),
    errors.length ? '共 ' + errors.length + ' 处差异，请逐项复核。' : '四处文字与课堂清单一致。',
    d.locked ? '落款已锁定。' : '尚未锁定落款。',
    '交给同事前，请检查木盖、瓶身两侧、足底倒影和字距。打开分层稿，核对字体和换行。PSD 可能未保留落款的锁定状态，交付前请复查。',
    '画板尺寸 1280 × 960。整张 PNG 可直接看稿，画布文档保留四个文字层和两个形状层。',
    '管理员可导入完整 ZIP，导入不会触发生成。在电脑可编辑画布上双击图片继续排版。解压后不要单独导入 JSON。',
    '需要交给 Photoshop 用户时，请在课堂另下载分层 PSD。',
  ].join('\r\n');
}
export async function packCitrus(raw: Design, png: Blob) {
  const plan = safeDesign(raw);
  const src = pictures[plan.stock];
  const res = await fetch(src, { mode: 'same-origin', redirect: 'error' });
  if (!res.ok) throw Error('请检查底图');
  const bytes = new Uint8Array(await res.arrayBuffer());
  if (bytes.length < 4 || bytes[0] !== 255 || bytes[1] !== 216 || bytes[2] !== 255)
    throw Error('没有加载到底图');
  const zip = new JSZip();
  const doc = citrusDoc(plan, archivePath);
  const manifest = {
    version: 1,
    title: '香水海报 · ' + plan.hero,
    workflow: {
      nodes: [
        {
          id: 'citrus',
          type: 'image',
          position: { x: 60, y: 60 },
          data: {
            name: '排版稿 · ' + plan.hero,
            origin: 'uploaded',
            status: 'idle',
            content: 'assets/citrus-layout.png',
            prompt: '',
            posterDoc: doc,
          },
        },
      ],
      edges: [],
    },
  };
  zip.file('canvas.json', JSON.stringify(manifest, null, 2));
  zip.file(archivePath(src), bytes);
  zip.file('assets/citrus-layout.png', await png.arrayBuffer());
  zip.file('README.txt', proofSheet(plan));
  const data = await zip.generateAsync({ type: 'uint8array' });
  return new Blob([Uint8Array.from(data)], { type: 'application/zip' });
}
