import JSZip from 'jszip';
import { assets, compactTitle, depthKey, project, safePlan, type Plan } from './depth-model';

type Engine = { render: (p: Plan, psd: boolean) => Promise<Blob> };
// The image-editor build emits this local entry with the same Fabric renderer
// that handles the full editor. Keep it out of initial lesson navigation.
const modulePath = '/learn/image-editor/assets/studio-render.js';
export async function drawPoster(p: Plan, psd = false) {
  const engine: Engine = await import(modulePath);
  return engine.render(safePlan(p), psd);
}
export function saveFile(blob: Blob, path: string) {
  const link = document.createElement('a');
  link.download = path;
  link.href = URL.createObjectURL(blob);
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
}
export function makeCopy(p: Plan) {
  const key = depthKey + '.';
  let stamp = Date.now();
  while (localStorage.getItem(key + stamp) !== null) stamp++;
  const id = String(stamp);
  const value = JSON.stringify({ doc: project(p), receipt: '' });
  localStorage.setItem(key + id, value);
  localStorage.setItem(key + 'active', id);
}
export async function packPoster(plan: Plan, png: Blob) {
  const z = new JSZip();
  const path = (src: string) => 'assets/' + src.split('/').at(-1);
  const name = compactTitle(plan.title) || '影棚音箱';
  const doc = project(plan, path);
  const preview = 'assets/studio-preview.png';
  const manifest = {
    version: 1,
    title: name + ' · 音箱主视觉',
    workflow: {
      nodes: [
        {
          id: 'studio',
          type: 'image',
          position: { x: 60, y: 60 },
          data: {
            name: '图文穿插 · ' + name,
            content: preview,
            origin: 'uploaded',
            status: 'idle',
            prompt: '',
            posterDoc: doc,
          },
        },
      ],
      edges: [],
    },
  };
  z.file('canvas.json', JSON.stringify(manifest, null, 2));
  z.file(preview, await png.arrayBuffer());
  const images = [assets.back, assets.shadow, assets.speaker];
  await Promise.all(
    images.map(async (file) => {
      const res = await fetch(file, { mode: 'same-origin', redirect: 'error' });
      if (!res.ok) throw Error('素材加载失败');
      const bytes = new Uint8Array(await res.arrayBuffer());
      if (!bytes.length || bytes[0] !== 137 || bytes[1] !== 80) throw Error('不是 PNG 素材');
      z.file(path(file), bytes);
    }),
  );
  const layout = plan.behind ? '大字在音箱身后' : '大字在音箱前面，可能遮住产品';
  const shadow = plan.shadow ? '显示投影' : '投影当前已隐藏，源图仍保留在包内';
  z.file(
    'README.txt',
    [
      '灵感图谱 · ' + name,
      '1280 × 960  /  ' + layout + '  /  ' + shadow,
      '用作排版练习。音箱为手工抠图，展台遮挡处和投影根据影棚样片估算。',
      'assets/studio-preview.png 是整张预览。另三张 PNG 依次为 depth-studio 展台、depth-shadow 投影和 depth-speaker 音箱。',
      '把这三张原尺寸图片叠到同一个 1280 × 960 文件里，左上角对齐。标题和系列字可自行重排。',
      '管理员可以导入整个画布 ZIP，在电脑端可编辑的画布中双击图片继续排版。请保留原包，缺少素材会丢失图层。导入不会自动生成。使用系统字体，换设备要检查字距和换行。',
      '要给 Photoshop 用户留可修改文字，请另下载课堂的分层 PSD，打开核对文字和层序。',
    ].join('\r\n'),
  );
  const bytes = await z.generateAsync({ type: 'uint8array' });
  return new Blob([Uint8Array.from(bytes)], { type: 'application/zip' });
}
