import { sheet, noon, gold } from '../reader/cat-poster.ts';
import { catDrill } from '../reader/cat-model.ts';
import { facadeReceipt, facadeDrill, raw } from '../reader/facade-model.ts';
import { citrusDoc, citrusReceipt, citrusDrill, pictures, draft } from '../reader/citrus-model.ts';
import { assets, depthReceipt, depthDrill, depthPoster } from '../reader/depth-model.ts';
// Build the dedicated, standalone practice entrypoint from a trusted sibling checkout.
// This never loads its env file, starts its backend or changes the main app.
import { addSpeakerModel, addSpeakerUI } from './speaker-practice.mjs';
import { resolve } from 'node:path';
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
const root = resolve(process.argv[2] || '../tupu');
const { build } = await import(pathToFileURL(resolve(root, 'node_modules/vite/dist/node/index.js')));
const output = resolve('public/learn/image-editor');
const base = '/learn/image-editor/';
const source = resolve(root, 'src/practice/imageEditor.tsx');
const model = resolve(root, 'src/lib/poster/imagePractice.ts');
const loader = resolve(root, 'src/lib/poster/posterFontLoader.ts');
// Export a narrow rendering entry for the classroom. Both views share the
// editor's actual font metrics, layer stacking, rasterizer and PSD writer.
const composer = resolve(root, 'src/lib/poster/composeOffscreen.ts');
const publicUrl = (file) => 'assets/' + file.split('/').pop();
const renderEntry = resolve('.local/vite-practice/compose-speaker.ts');
const renderer = `
  export {GRADE_PRESETS, defaultGrade, gradeEquals, matchPresetKey, isNeutralGrade, lumaHistogram} from ${JSON.stringify(resolve(root, 'src/lib/media/colorGrade.ts'))}
  export {gradedImage} from ${JSON.stringify(resolve(root, 'src/lib/poster/posterPixels.ts'))}
  export {paintMask} from ${JSON.stringify(resolve(root, 'src/lib/poster/posterBrush.ts'))}
  export {sanitizePosterDoc} from ${JSON.stringify(resolve(root, 'src/lib/poster/posterModel.ts'))}
  import {renderStudio} from ${JSON.stringify(composer)}
  import {sanitizePosterDoc} from ${JSON.stringify(resolve(root, 'src/lib/poster/posterModel.ts'))}
  import {catPoster} from ${JSON.stringify(resolve('reader/cat-poster.ts'))}
  export const renderCat=(spec,light,psd=false)=>compose(catPoster(spec,light),psd)
  import {citrusDoc} from ${JSON.stringify(resolve('reader/citrus-model.ts'))}
  import {project} from ${JSON.stringify(resolve('reader/depth-model.ts'))}
  export const render=(spec,psd=false)=>compose(project(spec),psd)
  export const renderCitrus=(spec,psd=false)=>compose(citrusDoc(spec),psd)
  async function compose(source,psd){
    const doc=sanitizePosterDoc(source)
    if(!doc)throw Error('请重新检查图层')
    return renderStudio(doc, engine => psd
      ? engine.exportPsd({autoGroup:true, includeHidden:true, includeReference:false})
      : engine.exportBlob())
  }
`;
const bridge = `
function recordResult(id: string) {
  if (isCat) return
  const saved = readPractice(id)
  const checks = practiceTasks(saved.doc, saved.receipt)
  try { localStorage.setItem(isFacade ? '${facadeReceipt}' : isCitrus ? '${citrusReceipt}' : isDepth ? '${depthReceipt}' : isSpeaker ? 'tupu.learn.speaker.result' : 'tupu.learn.bloom.result', JSON.stringify(checks)) } catch {}
}
function leavePractice() {
  location.replace(isCat ? '${catDrill}&step=17&editor='+(catDay?'day':'night') : isFacade ? '${facadeDrill}&step=5&editor=1' : isCitrus ? '${citrusDrill}&step=14' : isDepth ? '${depthDrill}&step=13' : isSpeaker ? '/academy/course-basics-multi-ref?drill=1&poster=1' : '/academy/course-whatsnew-image-editor?drill=1')
}
`;
const adapted = new Set();
function adapt(code, key, pattern, value) {
  if (!code.match(pattern)) throw new Error('主站练习入口已改变，请先检查 ' + key);
  adapted.add(key);
  return code.replace(pattern, value);
}
const result = await build({
  root,
  configFile: false,
  envFile: false,
  publicDir: false,
  base,
  cacheDir: resolve('.local/vite-practice'),
  logLevel: 'error',
  resolve: { alias: [{ find: /^ag-psd$/, replacement: resolve('node_modules/ag-psd/dist-es/index.js') }] },
  esbuild: { jsx: 'automatic', drop: ['console', 'debugger'] },
  plugins: [
    {
      name: 'cms-practice',
      enforce: 'pre',
      resolveId(id) {
        if (id === renderEntry) return id;
      },
      load(id) {
        if (id === renderEntry) return renderer;
      },
      transform(code, id) {
        if (id === composer)
          return (
            adapt(
              code,
              '同源图层导出',
              /async function renderPoster</,
              'export async function renderPoster<',
            ) + '\nexport {renderPoster as renderStudio}\n'
          );

        // Use local fallback fonts offline. No OSS font endpoint on the CMS.
        if (id === loader)
          return adapt(code, '字体请求', /posterFontCssUrls\(base\)\.map/, '([] as string[]).map');
        if (id === resolve(root, 'src/lib/poster/posterModel.ts'))
          return adapt(
            code,
            '音箱素材路径',
            /value === '\/learn\/image-editor\/base.png'/,
            '$& || ' +
              [
                assets.room,
                assets.back,
                assets.shadow,
                assets.speaker,
                pictures.water,
                pictures.light,
                raw,
                sheet,
                noon,
                gold,
              ]
                .map((src) => "value === '" + src + "'")
                .join(' || '),
          );
        // '位置' can extend beyond the right edge on phones. Reuse the editor's
        // viewport-aware menu (already used by text effects).
        if (id === resolve(root, 'src/components/poster/PosterContextBar.tsx'))
          return adapt(
            code,
            '层序定位',
            /const floating = !!avoid/,
            "const floating = !!avoid || title === '位置 / 层序 / 透明度'",
          );
        if (id === model) return addSpeakerModel(code, adapt);
        if (id === source) {
          code = addSpeakerUI(code, adapt);
          code = adapt(code, '返回', /function leavePractice\(\) \{[\s\S]*?\n\}/, bridge);
          code = adapt(
            code,
            '存稿',
            /activate\(id\)\s*return nodeId\(id\)/,
            'activate(id)\n      recordResult(id)\n      return nodeId(id)',
          );
          code = adapt(
            code,
            '当前稿',
            /const saved = readPractice\(id\)\s*useCanvasStore/,
            'const saved = readPractice(id)\n  recordResult(id)\n  useCanvasStore',
          );
          code = adapt(
            code,
            '深浅色',
            /applyTheme\(loadThemePref\(\)\)/,
            `let color = window.matchMedia('(prefers-color-scheme: dark)').matches
try { color=JSON.parse(localStorage.getItem('tupu.learn.dark') ?? String(color)) } catch {}
applyTheme({ mode: color ? 'dark' : 'light' })`,
          );
          return code;
        }
      },
    },
  ],
  build: {
    write: false,
    target: 'es2022',
    sourcemap: false,
    rollupOptions: {
      input: [resolve(root, 'learn/image-editor/index.html'), renderEntry],
      preserveEntrySignatures: 'exports-only',
      output: {
        entryFileNames: (chunk) =>
          chunk.facadeModuleId === renderEntry ? 'assets/studio-render.js' : 'assets/[name]-[hash].js',
      },
    },
  },
});
if (adapted.size !== 27) throw Error('部分练习入口未正确接入');
const files = result.output;
const html = files.find((x) => x.fileName === 'learn/image-editor/index.html');
if (
  !files.some(
    (f) =>
      f.fileName === 'assets/studio-render.js' &&
      f.exports?.includes('render') &&
      f.exports?.includes('renderCitrus') &&
      f.exports?.includes('renderCat') &&
      f.exports?.includes('gradedImage') &&
      f.exports?.includes('sanitizePosterDoc'),
  )
)
  throw Error('海报渲染端口未生成');
if (!html) throw Error('未找到练习页面');
await (
  await import('sharp')
)
  .default({ create: { width: 1080, height: 1350, channels: 3, background: '#f5f1e4' } })
  .png({ compressionLevel: 9 })
  .toFile('public' + sheet);
await mkdir(output + '/assets', { recursive: true });
for (const file of files) {
  if (file === html) continue;
  if (!/^assets\/[\w.-]+$/.test(file.fileName)) throw Error('未知静态资源 ' + file.fileName);
  await writeFile(resolve(output, file.fileName), file.type === 'chunk' ? file.code : file.source);
}
for (const name of ['base.png', 'poppy.png'])
  await copyFile(resolve(root, 'public/learn/image-editor/' + name), resolve(output, name));
const csp =
  "default-src 'self'; connect-src 'self' data: blob:; img-src 'self' data: blob:; object-src 'none'; style-src 'self' 'unsafe-inline'; base-uri 'none'; form-action 'none'";
const page = String(html.source)
  .replace('<head>', '<head>\n    <meta http-equiv="Content-Security-Policy" content="' + csp + '">')
  .replace(/<link rel="preload" as="font"[^>]*>/g, '')
  .replace(/<link rel="icon"[^>]*>/, '<link rel="icon" href="/tupu-logo.svg">');
await writeFile(resolve(output, 'index.html'), page);
await writeFile(
  'public/learn/kits/studio-project.json',
  JSON.stringify(depthPoster(publicUrl), null, 2) + '\n',
);
await mkdir('.local', { recursive: true });
await writeFile('.local/practice-assets.json', JSON.stringify(files.map((x) => x.fileName)));
await writeFile(
  'public/learn/kits/citrus-project.json',
  JSON.stringify(citrusDoc(draft(), publicUrl), null, 2) + '\n',
);
console.log('猫咖橱窗、建筑调色、香水、花展、音箱海报与图文穿插练习已构建', files.length, '份资源');
