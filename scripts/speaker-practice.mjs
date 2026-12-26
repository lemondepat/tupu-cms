import { catChecks, catKey, catPoster, defaultOrder, catTasks } from '../reader/cat-poster.ts';
import { facadeChecks, facadeDoc, facadeKey, facadeTasks } from '../reader/facade-model.ts';
import { citrusChecks, citrusKey, citrusDoc, citrusTasks, draft } from '../reader/citrus-model.ts';
import { assets, depthChecks, depthKey, depthPoster, depthTasks } from '../reader/depth-model.ts';
// Added to the isolated practice bundle only. Never interpolate URL values into image paths or storage keys.
const sample = '/learn/media/lesson03-result.jpg';
const text = { kind: 'text', fill: '#26382A', align: 'center', x: 260, w: 760, opacity: 1, angle: 0 };
const speaker = {
  version: 1,
  base: { src: sample, w: 1280, h: 960 },
  layers: [
    {
      ...text,
      id: 'tagline',
      name: '副标题',
      y: 304,
      h: 46,
      text: '全新配色  /  鼠尾草绿',
      size: 29,
      weight: 500,
    },
    { ...text, id: 'title', name: '主标题', y: 172, h: 133, text: '无线蓝牙音箱', size: 84, weight: 800 },
  ],
  sources: [{ base: true, url: sample, label: '客厅主图', ids: [] }],
};
const guide = [
  [
    '将「主标题」改成「听见日常」。',
    '双击画面中的「无线蓝牙音箱」，全选后替换。手机上可以选中图层后点「编辑文字」。',
  ],
  [
    '选中整个主标题，把字号调到 100。',
    '先退出文字输入，点选整层。可在字号输入框里填 100，也可用加号逐次调整。',
  ],
  ['在图层中隐藏「副标题」。', '点副标题旁的眼睛图标。保留源图层，下次要用时可以恢复。'],
];
export const modelIntro = `
import { paintMask as facadeMask } from './posterBrush'
function hitDoor(doc){
  const strokes=doc.localGrade?.strokes
  if(!strokes?.length)return false
  const canvas=document.createElement('canvas')
  canvas.width=82;canvas.height=48
  const ctx=canvas.getContext('2d',{willReadFrequently:true})
  if(!ctx)return false
  ctx.translate(-458,-610)
  facadeMask(ctx,strokes,1280,960)
  const pixels=ctx.getImageData(0,0,82,48).data
  let n=0
  for(let i=3;i<pixels.length;i+=4)if(pixels[i]>127 && ++n>=50)return true
  return false
}

const lessonProject = new URLSearchParams(location.search).get('project')
export const isCat = lessonProject==='cat'
export const catDay = new URLSearchParams(location.search).get('time')!=='night'
export const catGuide = ${JSON.stringify(catTasks)}
const catSample=catDay?${JSON.stringify(catPoster(defaultOrder, 'day'))}:${JSON.stringify(catPoster(defaultOrder, 'night'))}
${catChecks.toString()}
export const isFacade = lessonProject==='facade'
export const facadeGuide = ${JSON.stringify(facadeTasks)}
const gallerySample = ${JSON.stringify(facadeDoc())}
${facadeChecks.toString()}
export const isCitrus = lessonProject==='citrus'
export const citrusGuide = ${JSON.stringify(citrusTasks)}
const citrusSample = ${JSON.stringify(citrusDoc(draft(false)))}
const lightSample = ${JSON.stringify(citrusDoc({ ...draft(false), stock: 'light' }))}
${citrusChecks.toString()}
export const isDepth = lessonProject==='depth'
export const isSpeaker = lessonProject==='speaker'
export const depthGuide = ${JSON.stringify(depthTasks)}
const depthSample = ${JSON.stringify(depthPoster())}
const depthSources = ${JSON.stringify([assets.speaker, assets.shadow])}
${depthChecks.toString()}
export const practiceTitle = isCat ? (catDay ? '午后小憩' : '日落之前') : isFacade ? '美术馆外景' : isCitrus ? '晨光柑橘' : isDepth ? '听见层次' : isSpeaker ? '音箱主视觉' : '花展延期'
export const speakerGuide = ${JSON.stringify(guide)}
export const speakerSample = ${JSON.stringify(speaker)}
`;
export const speakerChecks = `
  if (isCat) return catChecks(doc)
  if (isFacade) return facadeChecks(doc,hitDoor(doc))
  if (isCitrus) return citrusChecks(doc)
  if (isDepth) return depthChecks(doc)
  if (isSpeaker) {
    const title = doc.layers.find(l=>l.id==='title')
    const subtitle = doc.layers.find(l=>l.id==='tagline')
    const shows = title?.kind==='text' && !title.hidden && title.opacity>0
    return [!!shows && title.text.trim()==='听见日常', !!shows && Math.round(title.size)===100, !!subtitle?.hidden]
  }
`;
export function addSpeakerModel(code, adapt) {
  for (const [part, original, replacement] of [
    [
      '项目命名空间',
      /const KEY = /,
      "const KEY = isCat ? '" +
        catKey +
        "'+(catDay?'day':'night') : isFacade ? '" +
        facadeKey +
        "' : isCitrus ? '" +
        citrusKey +
        "' : isDepth ? '" +
        depthKey +
        "' : isSpeaker ? 'tupu.speaker.exercises.v1' : ",
    ],
    [
      '旧版存档',
      /const old = !id &&/,
      'const old = !isCat && !isFacade && !isCitrus && !isDepth && !isSpeaker && !id &&',
    ],
    [
      '音箱样稿',
      /export function createPracticeDoc\(\): PosterDoc \{/,
      '$&\n  if(isCat) return sanitizePosterDoc(catSample)!\n  if(isFacade) return sanitizePosterDoc(gallerySample)!\n  if(isCitrus) return sanitizePosterDoc(citrusSample)!\n  if(isDepth) return sanitizePosterDoc(depthSample)!\n  if(isSpeaker) return sanitizePosterDoc(speakerSample)!',
    ],
    [
      '香水底图',
      /!sameSplit\(doc, createPracticeDoc\(\)\)/,
      '($& && !(isCitrus && sameSplit(doc, lightSample)))',
    ],
    ['音箱判定', /export function practiceTasks\(.*\)\: .*\{/, '$&' + speakerChecks],
    [
      '本地底图',
      /l\.src !== FLOWER && l\.src !== BASE/,
      'l.src !== doc.base.src && (isCat ? l.src !== catSample.sources[1].url : isDepth ? !depthSources.includes(l.src) : (isFacade || isCitrus || isSpeaker || l.src !== FLOWER))',
    ],
  ])
    code = adapt(code, part, original, replacement);
  return modelIntro + code;
}
export function addSpeakerUI(code, adapt) {
  for (const [part, original, replacement] of [
    [
      '样稿导入',
      /cleanPracticeDoc, createPracticeDoc,/,
      'isCat, catDay, catGuide, isFacade, facadeGuide, isCitrus, citrusGuide, isDepth, depthGuide, isSpeaker, practiceTitle, speakerGuide, $&',
    ],
    [
      '节点隔离',
      /'practice-flower-' \+ /,
      "(isCat ? (catDay ? 'practice-noon-' : 'practice-dusk-') : isFacade ? 'practice-facade-' : isCitrus ? 'practice-citrus-' : isDepth ? 'practice-depth-' : isSpeaker ? 'practice-speaker-' : 'practice-flower-') + ",
    ],
    [
      '练习提示',
      /const tips = \[/,
      'const tips = isCat ? catGuide.map(g=>g[1]) : isFacade ? facadeGuide.map(g=>g[1]) : isCitrus ? citrusGuide.map(g=>g[1]) : isDepth ? depthGuide.map(g=>g[1]) : isSpeaker ? speakerGuide.map(g=>g[1]) : [',
    ],
    [
      '练习任务',
      /const tasks = \[/,
      'const tasks = isCat ? catGuide.map(g=>g[0]) : isFacade ? facadeGuide.map(g=>g[0]) : isCitrus ? citrusGuide.map(g=>g[0]) : isDepth ? depthGuide.map(g=>g[0]) : isSpeaker ? speakerGuide.map(g=>g[0]) : [',
    ],
    [
      '任务简介',
      /<p>展览延长到[^<]+<\/p>/,
      '{isCat ? <p>试着校对猫咖新店名，锁定照片并隐藏期号。其他改动请在这里先下载。保存修改后可把店名、锁定和期号同步到课堂两张图。</p> : isFacade ? <p>美术馆的官网要留住阴天的光。用局部提亮门洞，注意别在门框上留白边。任务只粗查参数和落点，画面需要自己核对。</p> : isCitrus ? <p>按课堂文案校对这张练习稿。把标题改成晨光柑橘，落款用 50ml EDP，最后锁定落款。</p> : isDepth ? <p>这是手工准备的影棚练习稿。将 ECHO 放在音箱后面，保留顶盖和网孔。编辑后保存修改，再返回学院。</p> : isSpeaker ? <p>客户希望画面更简洁，把产品名换成短标题，保留客厅的留白。</p> : $&}',
    ],
    ['建筑调色入口', /editingExisting layersPanel/, "$& initialTool={isFacade?'grade':'layout'}"],
    [
      '建筑调色完成',
      /'练习完成，点「下载」保存完整海报。'/,
      "(isCat ? '先下载这张，再保存修改回课堂。' : isFacade ? '已试过三项。保存修改后回课堂检查门洞。' : $&)",
    ],
    ['图层显示名', /name: '花展延期'/, 'name: practiceTitle'],
    ['指引', /title="花展延期 · 查看练习步骤"/, "title={practiceTitle+' · 查看练习步骤'}"],
    ['步骤标题', /title="花展延期"/, 'title={practiceTitle}'],
    ['封面说明', /alt="花展海报预览"/, "alt={practiceTitle+'预览'}"],
    ['活动标题', />花展延期</g, '>{practiceTitle}<'],
    [
      '标签页标题',
      /const initial = createPracticeDoc\(\)/,
      "document.title=practiceTitle+' · 图片编辑实操｜灵感图谱'\n$&",
    ],
  ])
    code = adapt(code, part, original, replacement);
  return code;
}
