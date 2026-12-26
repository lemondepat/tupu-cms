// Bundle the drawing surface only. Resolve the virtual entry relative to the sibling
// checkout, without materializing files there or loading its Vite config or env.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build as bundle } from 'esbuild';
const root = resolve(process.argv[2] || '../tupu');
const { build } = await import(pathToFileURL(resolve(root, 'node_modules/vite/dist/node/index.js')));
const base = '/learn/sketch-board/';
const out = resolve('public' + base);
const src = resolve(root, 'src/practice/SketchClass.tsx');
const style = resolve(root, 'src/practice/SketchClass.css');
const board = resolve(root, 'src/components/board/SketchBoard.tsx');
const picker = resolve(root, 'src/components/board/BoardImageSourceMenu.tsx');
const seen = new Set();
function change(code, label, re, replacement) {
  const before = code;
  code = code.replace(re, replacement);
  if (code === before) throw Error('主站画板已变化，请检查 ' + label);
  seen.add(label);
  return code;
}
function offlineBoard(code) {
  const edit = (label, re, value) => {
    code = change(code, label, re, value);
  };
  // Keep upstream tools, drawing, image composition and history intact. No model
  // service, board broadcast, asset picker or remote file path is available here.
  edit('输入', /import \{ uploadOrInline \} from/, 'import { fileToDataUrl } from');
  edit(
    '服务',
    /  const platformReady = useCanvasStore[\s\S]*?const \[image, setImage\]/,
    '  const [image, setImage]',
  );
  edit(
    '模型',
    /  const \[model, setModel\][\s\S]*?const discount = generationDiscount[^\n]+/,
    '  const selectedModel = { transparentPng: true };const [transparent,setTransparent]=useState(false)',
  );
  edit(
    '其他节点',
    /  const pickableNodeCount = useCanvasStore\([\s\S]*?\n  \)/,
    '  const pickableNodeCount = 0',
  );
  edit('个人素材', /      \{picking === 'assets'[\s\S]*?(?=      <div className="board-main">)/, '');
  edit(
    '广播',
    /  const broadcast = useBoardBroadcast\(\{[\s\S]*?\n  \}\)/,
    '  const broadcast = useMemo(() => ({queue:()=>{}, flush:()=>{}}), [])',
  );
  edit('色板读取', /\(\) => loadRecentColors\(\)/, '() => []');
  edit('色板写入', /saveRecentColors\(next\)/, 'void next');
  edit(
    '带入修图说明',
    /const \[description, setDescription\] = useState\(''\)/,
    `const [description,setDescription]=useState(()=>{
      if(nodeId!=='academy-sketch-table'||!location.search.includes('brief=1'))return ''
      try{
        const text=sessionStorage.getItem('tupu.table.transfer')||''
        sessionStorage.removeItem('tupu.table.transfer')
        return text.slice(0,500)
      }catch{return ''}
    })`,
  );
  edit(
    '课堂虚线检查',
    /const handleGenerate = async \(\) => \{/,
    `const handleGenerate = async () => {
      if (nodeId==='academy-sketch-table') {
        if (drawingRef.current?.hasPendingWand()) {
          setExportError('课堂提醒：魔棒还有点选未确认。请按回车或双击，再检查输入。')
          return
        }
        if (drawingRef.current?.previewRefs.polyDraft.current?.length) {
          setExportError('课堂提醒：套索还没收口。至少点三处，再点回起点或按回车。')
          return
        }
      }`,
  );
  edit(
    '本机预检',
    /      const upload = toCaps[\s\S]*?\n      \}\)\n    \} catch/,
    `      const annotated = await fileToDataUrl(await toBlob(clean))
      onSubmit({ annotated, prompt:buildBoardPrompt(description),target,outlet,
        width:imageSize.w,height:imageSize.h,transparent:!!(canUseTransparent && transparent),
        kinds:marks.map(m=>m.kind) })
    } catch`,
  );
  edit('去掉回看副本', /const shown = composite\(true\)/, 'const shown = clean');
  edit('贴图提示', /本地文件 \/ 数字资产 \/ 画布上的节点/, '本地文件');
  edit('操作提示', /已加入画布，可继续画或关闭画板查看/, '已加入本页作品，关闭画板后可下载 PNG');
  edit('标题', /\{blank \? '画板' : '画板 · 在图上画'\}/, "{blank ? '本机画板' : '本机画板 · 在图上画'}");
  edit(
    '范围说明',
    /只改被框出\/圈出的区域，区域外原样保留/,
    '用轮廓标出修改位置，再写明要保留的细节。圈外仍可能变化',
  );
  edit('去向说明', /结果覆盖本节点内容（原图进历史版本可回退）/, '主站会覆盖当前节点内容，学院只检查输入');
  edit('练习主题', /北欧风格实木单椅，柔和自然光/, '拉丝香槟金灯罩，石材底座，温暖柔光');
  edit(
    '触屏提示',
    /'笔画画 · 手指平移缩放 · 画的中途用另一只手按住屏幕即变直线'/,
    "(fingerDraw ? '一根手指画 · 两根手指平移缩放' : '用笔绘画 · 手指平移缩放')",
  );
  edit('模型切换', /              <ModelPicker options=.*\/>/, '');
  edit(
    '不展示报价',
    /              <Dropdown\s+variant="ghost"\s+ariaLabel="输出分辨率"[\s\S]*?(?=              <Button disabled=\{!hasWork)/,
    '',
  );
  edit('预检按钮', /\{submitting \? '生成中…' : '生成'\}/, "{submitting ? '检查中…' : '检查输入'}");
  return code;
}
const result = await build({
  root,
  configFile: false,
  envFile: false,
  publicDir: false,
  base,
  cacheDir: resolve('.local/vite-sketch'),
  logLevel: 'error',
  esbuild: { jsx: 'automatic', drop: ['console', 'debugger'] },
  resolve: {
    alias: [{ find: /^ag-psd$/, replacement: resolve('node_modules/ag-psd/dist-es/index.js') }],
  },
  plugins: [
    {
      name: 'local-sketch',
      enforce: 'pre',
      resolveId(id, from) {
        if (id === src) return src;
        if (from === src && id === './SketchClass.css') return style;
      },
      load(id) {
        if (id === src) return readFile('scripts/board/entry.tsx', 'utf8');
        if (id === style) return readFile('scripts/board/practice.css', 'utf8');
      },
      transform(code, id) {
        if (id === board) return offlineBoard(code);
        if (id === picker)
          return change(
            code,
            '仅用本地文件',
            /        <MenuItem kind="node" onClick=\{\(\) => run\('assets'\)\}[\s\S]*?(?=      <\/Popover>)/,
            '',
          );
        if (id === resolve(root, 'src/styles.css'))
          return code.replace(/@font-face\s*\{[^}]*?\/typeface\/[^}]+\}/g, '');
      },
    },
  ],
  build: { write: false, target: 'es2022', sourcemap: false, rollupOptions: { input: src } },
});
if (!seen.has('仅用本地文件') || !seen.has('本机预检')) throw Error('缺少隔离组件');
const files = result.output;
const app = files.find((f) => f.type === 'chunk' && f.isEntry);
const css = files.filter((f) => f.fileName.endsWith('.css'));
if (!app || !css.length) throw Error('画板构建不完整');
await mkdir(resolve(out, 'assets'), { recursive: true });
for (const file of files) {
  if (!/^assets\/[\w.-]+$/.test(file.fileName)) throw Error(file.fileName);
  await writeFile(resolve(out, file.fileName), file.type === 'chunk' ? file.code : file.source);
}
const policy =
  "default-src 'none'; script-src 'self'; connect-src 'none'; img-src 'self' blob: data:; style-src 'self' 'unsafe-inline'; font-src 'self' data:; base-uri 'none'; form-action 'none'; object-src 'none'";
const page = `<!doctype html>
<html lang="zh-CN" data-skin="liquid">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${policy}">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>画板练习 · 灵感图谱</title>
<link rel="icon" href="/favicon.ico">
${css.map((f) => '<link rel="stylesheet" href="' + base + f.fileName + '">').join('\n')}
<script type="module" src="${base + app.fileName}"></script>
</head><body><div id="root"></div></body></html>`;
await writeFile(resolve(out, 'index.html'), page);
// Expose only the main editor's connected-colour fill for the local mask lesson.
await bundle({
  stdin: {
    contents: "export {floodSelect} from './magicWand.ts'",
    resolveDir: resolve(root, 'src/lib/board'),
  },
  bundle: true,
  minify: true,
  format: 'esm',
  target: 'es2022',
  outfile: resolve(out, 'assets/wand.js'),
});
console.log('已生成学院画板', files.map((f) => f.fileName).join(' '));
