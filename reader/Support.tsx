import { recoveryLinks,recoveryPath } from './recovery';
import { recoveryTopics } from './recovery-topics';
import { assetTopics } from './asset-topics';
import { assetTopicLinks,assetPath } from './asset-course';
import { welcomeLinks } from './welcome-topics';
import { welcomeActions, welcomePath } from './welcome';
import { toolbarFilmUrl, toolbarId } from './toolbar-model';
import { toolbarFilm } from './toolbar-film';
import { toolbarLinks } from './toolbar-topics';
import {catFilmUrl,catId} from './cat-model';
import {catFilm} from './cat-film';
import {catLinks} from './cat-topics';
import {facadeFilmUrl,facadeId,facadeEditor} from './facade-model';
import {facadeFilm} from './facade-film';
import {facadeLinks} from './facade-topics';
import { tulipId, tulipBoard, tulipFilmUrl } from './tulip';
import { tulipFilm } from './tulip-film';
import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Box,
  Check,
  ChevronDown,
  CircleHelp,
  Film,
  FolderOpen,
  Grid2X2,
  History,
  Image,
  Layers,
  Link,
  MonitorPlay,
  Plus,
  Puzzle,
  Search,
  SearchX,
  X,
} from 'lucide-react';
import { hasChapterDrill, type Article, type Course } from './data';
import { chaptersFor } from './LessonFilm';
import { splitId, transparentId } from './petal';
import { boardHome, sheets, sketchId } from './sketch';
import { extraUrl, framesId } from './frames';
import { depthEditor, depthId } from './depth-model';
import { citrusEditor, citrusId } from './citrus-model';
import { reviewWatch, angles } from './review-films';
import { galleryHref } from './history-film';
import { references, referenceText, type Entry } from './SupportCatalog';

const groupIcons = new Map([
  ['画布入门', Layers],
  ['图片创作', Image],
  ['视频与音频', Film],
  ['三维设计', Box],
  ['演示与协作', MonitorPlay],
  ['空间与素材', FolderOpen],
  ['插件与技能', Puzzle],
]);

// 同一个问题下按观察到的现象分流，避免要求访客先知道功能名称。
const tasks = [
  {
    name: '找回设计',
    icon: History,
    ask: '你想找回哪一部分？',
    choices: [
      ['只起了名字，列表里找不到', 'welcome-empty'],
      ['文件夹里找不到画布', 'welcome-search'],
      ['几张都叫未命名画布', 'welcome-twins'],
      ['重连时能不能离开', 'welcome-offline'],
      ['整张画布被误删', 'restore-canvas'],
      ['画布还在，删了一个节点', 'recover-node'],
      ['想保留新稿，再看旧版布局', 'keep-revision'],
      ['菜单里找不到自定义工具栏', 'toolbar-missing'],
      ['按钮全收起来，找不到恢复默认', 'toolbar-window'],
      ['换电脑后顶栏变了', 'toolbar-browser'],
      ['旧图回来了，生成设置还没变', 'cat-version'],
      ['同一节点上一次生成的图片', 'previous-image'],
      ['取回海报旧版再改字', 'citrus-version'],
      ['在画布上找到本机草稿', 'citrus-local'],
      ['并排对照改稿前后的两版图片', 'compare-images'],
      ['对比后下载到了别的版本', 'compare-download'],
      ['关掉画板后想接着画', 'board-resume'],
      ['加入画布后找不到草图', 'board-missing'],
      ['提示素材已拆好，打不开分层编辑稿', 'depth-recover'],
      ['把接反的首尾帧换回来', 'frame-order'],
      ['只记得一段提示词', 'find-node'],
      ['同名图片分不清', 'node-twins'],
      ['收藏节点后列表却是空的', 'node-star-filter'],
      ['记得文案，搜不到文本节点', 'node-text'],
    ],
  },
  {
    name: '客户看稿',
    icon: MonitorPlay,
    ask: '客户现在遇到了什么情况？',
    choices: [
      ['第一次发给客户看', 'client-preview'],
      ['客户已经进来，我想带看', 'lead-review'],
      ['对方画面不同步', 'follow-review'],
      ['想让客户在具体位置留意见', 'review-comments'],
      ['有人申请演示权', 'review-turn'],
      ['链接打不开', 'expired-preview'],
      ['讲完了，想收回链接', 'stop-access'],
    ],
  },
  {
    name: '空间与素材',
    icon: FolderOpen,
    ask: '你在找什么？',
    choices: [
      ['之前的团队画布', 'switch-workspace'],
      ['另一张画布里的素材', 'reuse-assets'],
      ['切换公司后不见的素材', 'missing-assets'],
      ['明明收藏过，为什么找不到', 'asset-star'],
      ['把旧图带过去，不换主图', 'asset-revisions'],
      ['数字资产点击后没放进来', 'asset-drag'],
      ['筛选后没有结果', 'asset-search-empty'],
      ['照片有了，提示词没跟过来', 'asset-prompt'],
      ['可以自己改的公开画布', 'find-templates'],
      ['画布广场入口', 'missing-square'],
      ['把画板草图下载成 PNG', 'board-snapshot'],
      ['在图片上圈出要改的地方', 'board-region'],
      ['上传图片后没有指令栏', 'toolbar-prompt'],
      ['方图下载成了横图', 'toolbar-export'],
      ['想沿用同一只猫，只换光', 'cat-first'],
      ['文字里还有 @，图片却没接上', 'cat-tag'],
      ['上游对比和提交时的图对不上', 'cat-compare'],
      ['生成时改写的词进了历史', 'cat-running'],
      ['建筑照片太灰，调亮又丢了云层', 'facade-grade'],
      ['只给门洞提亮', 'facade-mask'],
      ['在副本里接着改旧调色稿', 'facade-version'],
      ['印刷需要多少像素', 'facade-pixels'],
      ['魔棒把旁边也选进去了', 'tulip-wand'],
      ['换掉水瓶，也要换投影', 'tulip-shadow'],
      ['提交前检查圈选和说明', 'tulip-check'],
      ['从海报里单独取出一朵花', 'poster-element'],
      ['框出整台音箱单独拆分', 'depth-isolate'],
      ['把海报大字放在产品身后', 'depth-title'],
      ['换张产品图，沿用同一套海报版式', 'citrus-template'],
      ['改掉图片里印好的一行字', 'citrus-retype'],
      ['检查图片的方格和白边', 'transparent-check'],
      ['交付 PSD 前去掉隐藏图层', 'hidden-psd'],
      ['从视频结尾取一帧接着拍', 'last-frame'],
    ],
  },
  {
    name: '插件与技能',
    icon: Puzzle,
    ask: '你想怎么用？',
    choices: [
      ['重复使用一段提示词', 'reuse-plugin'],
      ['把商品提案做成多步剧本', 'agent-skill'],
      ['输入 / 却找不到插件', 'which-command'],
      ['查明插件为何多建了节点', 'plugin-source'],
      ['先审方案，手动决定是否生成', 'manual-agent'],
      ['了解手动确认与消耗', 'agent-cost'],
    ],
  },
];

type Props = { section: string; articles: Article[]; courses: Course[] };

function ShareAnswer({ entry }: { entry: Entry }) {
  const [result, setResult] = useState<'ready' | 'copied' | 'manual'>('ready');
  const url = new URL(entry.path, location.origin).href;
  const box = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (result === 'manual') box.current?.select();
    if (result !== 'copied') return;
    const timer = window.setTimeout(() => setResult('ready'), 2000);
    return () => window.clearTimeout(timer);
  }, [result]);
  return (
    <>
      <button
        className="answer-share"
        type="button"
        aria-label={'复制链接 · ' + entry.title}
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(url);
            setResult('copied');
          } catch {
            setResult('manual');
          }
        }}
      >
        {result === 'copied' ? <Check size={15} /> : <Link size={15} />}
        <span aria-live="polite">{result === 'copied' ? '链接已复制' : '复制链接'}</span>
      </button>
      {result === 'manual' && (
        <label className="share-fallback">
          请手动复制下方链接
          <input ref={box} readOnly value={url} onFocus={(e) => e.target.select()} />
        </label>
      )}
    </>
  );
}

function Triage({ entries }: { entries: Entry[] }) {
  const [task, choose] = useState<(typeof tasks)[number]>();
  const available = new Set(entries.map(e => e.id));
  const visibleTasks = tasks.filter(t => t.choices.some(([, id]) => available.has(id)));
  if (!visibleTasks.length) return null;
  return (
    <section className="support-triage" aria-label="按需要查找帮助">
      <div className="support-intents">
        {visibleTasks.map((item) => (
          <button
            key={item.name}
            aria-expanded={task === item}
            type="button"
            onClick={() => choose(task === item ? undefined : item)}
          >
            <item.icon size={20} />
            <span>{item.name}</span>
            <ChevronDown size={16} />
          </button>
        ))}
      </div>
      {task && (
        <div className="support-options" role="group" aria-label={task.ask}>
          <h2>{task.ask}</h2>
          {task.choices.map(([label, id]) => {
            const found = entries.find((e) => e.id === id);
            return (
              found && (
                <a key={id} href={found.path}>
                  {label}
                  <ArrowRight size={15} />
                </a>
              )
            );
          })}
        </div>
      )}
    </section>
  );
}

// 录屏和练习的目标有时不同。分层课第 9 步能试做邀请卡，录屏中看图层要回到第 4 章。
type Drill = number | 'inspect' | 'board' | keyof typeof sheets;
type PracticeAction = [lesson: string, watch: number | null, drill: Drill, label: string];
const practiceActions = new Map<string, PracticeAction>([
  ['poster-element', [splitId, 3, 5, '练习提取花朵']],
  ['extract-versions', [splitId, 5, 5, '对比调色版和原图']],
  ['layer-edges', [splitId, 4, 5, '单独查看花瓣边缘']],
  ['preview-layer', [splitId, 5, 5, '试试只看本层与隐藏']],
  ['hidden-psd', [splitId, 4, 9, '试做邀请卡并导出 PSD']],
  ['transparent-check', [transparentId, 7, 'inspect', '换底色，检查透明度']],
  ['transparent-background', [transparentId, 4, 4, '练习删掉场景描述']],
  ['transparent-switch', [transparentId, 5, 5, '试切换 JPG 和 PNG']],
  ['board-snapshot', [sketchId, 3, 'blank', '从白纸起稿，下载草图']],
  ['board-resume', [sketchId, 14, 14, '练习关掉画板再续画']],
  ['board-missing', [sketchId, 14, 'board', '练习把草图加入本页作品']],
  ['board-hidden', [sketchId, 14, 'trace', '试试隐藏和显示笔迹']],
  ['board-paper', [sketchId, 13, 'blank', '检查白纸导出的 PNG']],
  ['board-region', [sketchId, null, 'trace', '在台灯线稿上圈选灯罩']],
  ['board-disabled', [sketchId, null, 'trace', '练习闭合套索和检查输入']],
  ['board-outside', [sketchId, null, 'trace', '核对圈线和保留项']],
  ['depth-recompose', [depthId, 6, 6, '从客厅图接出一张新图']],
  ['depth-isolate', [depthId, 11, 11, '练习框住整台音箱']],
  ['depth-title', [depthId, 9, 9, '试着把大字移到音箱身后']],
  ['depth-sample', [depthId, 5, 6, '从客厅音箱开始换背景']],
  ['depth-drift', [depthId, 12, 8, '对照两张图的产品比例']],
  ['depth-limit', [depthId, 11, 11, '练习设置拆分范围']],
  ['depth-region', [depthId, 11, 11, '练习框选和填写描述']],
  ['depth-recover', [depthId, null, 11, '在学院预演框选']],
  ['depth-order', [depthId, 10, 10, '试试隐藏和显示投影']],
  ['depth-copy', [depthId, null, 13, '练习交付音箱海报']],
  ...toolbarLinks.map(([id,step,,label]):[string,PracticeAction] => [id,[toolbarId,step,step,label]]),
  ...catLinks.map(([id,step,,label]):[string,PracticeAction]=>[id,[catId,step,step,label]]),
  ...facadeLinks.map(([id,step,,label]):[string,PracticeAction]=>[id,[facadeId,step,step,label]]),
  ['tulip-wand', [tulipId, 5, 5, '同一点试两档容差']],
  ['tulip-shadow', [tulipId, 10, 10, '试一次只圈瓶身']],
  ['tulip-check', [tulipId, 10, 8, '写一份带红蓝标记的说明']],
  ['tulip-pending', [tulipId, 5, 5, '重新试点瓶盖']],
  ['tulip-eraser', [tulipId, 10, 10, '在课堂范围上擦除一小块']],
  ['tulip-erase', [tulipId, 11, 11, '试写只移除水瓶的说明']],
  ['tulip-node', [tulipId, null, 4, '查看原片和红蓝标注']],
  ['tulip-retry', [tulipId, null, 8, '复核要提交的说明']],
  ['tulip-history', [tulipId, 12, 4, '对照水瓶和白花两张照片']],
  ['tulip-light', [tulipId, 13, 12, '比较两张图的拉花']],
  ['citrus-template', [citrusId, 6, 11, '换张香水底图试套版']],
  ['citrus-version', [citrusId, null, 12, '在学院回看改稿']],
  ['citrus-retype', [citrusId, 11, 13, '试改海报上的文字层']],
  ['citrus-disabled', [citrusId, 11, 11, '在本机试用香水版式']],
  ['citrus-double', [citrusId, 6, 11, '在干净的底图上试套版']],
  ['citrus-fit', [citrusId, 14, 11, '换底图检查标题位置']],
  ['citrus-batch', [citrusId, null, 12, '在学院对照两版排字']],
  ['citrus-adjust', [citrusId, 14, 13, '试着把标题移到瓶身旁边']],
  ['citrus-patch', [citrusId, 13, 13, '试改独立文字层']],
  ['citrus-local', [citrusId, 15, 12, '在学院查看保留的版式']],
  ['citrus-proofread', [citrusId, 3, 14, '校对海报并检查交付']],
  ['frame-movement', [framesId, 6, 6, '练习连接首尾两张图']],
  ['frame-order', [framesId, 7, 6, '试着调换首尾帧']],
  ['frame-inputs', [framesId, 4, 6, '比较首尾帧与多参考']],
  ['frame-extra', [framesId, 4, 6, '试试多接一张图']],
  ['frame-silent', [framesId, 10, 6, '试着断开参考音频']],
  ['frame-params', [framesId, 10, 10, '设置五秒无声短片']],
  ['frame-duration', [framesId, 10, 10, '核对画幅、时长和声音']],
  ['video-shape', [framesId, 12, 12, '对照开头、半程和片尾']],
  ['last-frame', [framesId, null, 15, '取出尾帧，准备下一镜']],
  ['extract-frame', [framesId, null, 15, '选一张封面存到本机']],
  ['key-frames', [framesId, null, 15, '练习手动截帧']],
]);
const extractionTopics = new Set(['last-frame', 'extract-frame', 'key-frames']);
const studioTopics = new Map<string, [number, string]>([
  ['depth-title', [3, '下移背景大字']],
  ['depth-recover', [1, '打开已有编辑稿']],
  ['depth-copy', [8, '另存为新稿']],
]);
const toolbarTopics = new Map(toolbarLinks.map(([id,,chapter]) => [id, chapter]));
const catTopics = new Map(catLinks.map(([id,,chapter])=>[id,chapter]));
const gradeTopics = new Map(facadeLinks.map(([id,,chapter])=>[id,chapter]));
const boardTopics = new Map<string, number>([
  ['tulip-wand', 4],
  ['tulip-shadow', 7],
  ['tulip-check', 8],
  ['tulip-pending', 5],
  ['tulip-eraser', 6],
  ['tulip-node', 8],
  ['tulip-retry', 8],
]);
const typeTopics = new Map<string, [number, string]>([
  ['citrus-version', [8, '从节点历史取回旧稿']],
  ['citrus-batch', [8, '核对节点上的两版海报']],
  ['citrus-local', [6, '从底图保存为新稿']],
  ['citrus-retype', [7, '在编辑稿上改字']],
]);

function practiceHref(course: Course, drill: Drill) {
  if (typeof drill === 'number') return course.href + '?drill=1&step=' + drill;
  if (drill === 'inspect') return course.href + '?drill=1&inspect=1';
  return drill === 'board' ? boardHome : sheets[drill];
}

function PracticeActions({ id, course }: { id: string; course: Course }) {
  const actions = practiceActions.get(id);
  if (!actions || course.lesson?.id !== actions[0]) return null;
  if ([framesId, depthId, citrusId, tulipId,facadeId,catId,toolbarId].includes(actions[0]) && course.article?.video) return null;
  const [, watch, drill, label] = actions;
  const studio = studioTopics.get(id);
  const typeFilm = typeTopics.get(id);
  const toolbarChapter = toolbarTopics.get(id);
  const catChapter=catTopics.get(id);
  const gradeChapter=gradeTopics.get(id);
  const boardChapter = boardTopics.get(id);
  const chapters = course.video || course.recording ? chaptersFor(course) : [];
  const chapter = chapters.find((item) => item.step === watch);
  return (
    <>
      {chapter && (
        <a className="library-action" href={course.href + '?watch=1&step=' + watch}>
          <Film size={16} />
          看第 {chapters.indexOf(chapter) + 1} 章 · {chapter.title}
        </a>
      )}
      {extractionTopics.has(id) && (
        <a className="library-action" href={extraUrl}>
          <Film size={16} />
          看普通画布截帧演示
        </a>
      )}
      {studio && (
        <a className="library-action" href={course.href + '?drill=1&studio=1&chapter=' + studio[0]}>
          <Film size={16} />
          看普通画布实录 · {studio[1]}
        </a>
      )}
      {toolbarChapter && (
        <a className="library-action" href={toolbarFilmUrl + '&chapter=' + toolbarChapter}>
          <Film size={16}/> 工具栏实录 · {toolbarFilm.chapters[toolbarChapter-1].title}
        </a>
      )}
      {catChapter && (
        <a className="library-action" href={catFilmUrl+'&chapter='+catChapter}>
          <Film size={16}/> 猫咖实录 · {catFilm.chapters[catChapter-1].title}
        </a>
      )}
      {gradeChapter && (
        <a className="library-action" href={facadeFilmUrl+'&chapter='+gradeChapter}>
        <Film size={16}/> 调色实录 · {facadeFilm.chapters[gradeChapter-1].title}
        </a>
      )}
      {['facade-grade','facade-mask','facade-brush','facade-reset'].includes(id)&&<a className="library-action" href={facadeEditor}><Image size={16}/>打开美术馆图片编辑器</a>}
      {boardChapter && (
        <>
          <a className="library-action" href={tulipFilmUrl + '&chapter=' + boardChapter}>
            <Film size={16} />
            画板实录 · {tulipFilm.chapters[boardChapter - 1].title}
          </a>
          <a className="library-action" href={tulipBoard} target="_blank" rel="noreferrer">
            <Layers size={16} />
            打开早餐画板
          </a>
        </>
      )}
      {typeFilm && (
        <a className="library-action" href={course.href + '?drill=1&typefilm=1&chapter=' + typeFilm[0]}>
          <Film size={16} />
          看普通画布实录 · {typeFilm[1]}
        </a>
      )}
      <a className="library-action" href={practiceHref(course, drill)}>
        <Layers size={16} />
        {label}
      </a>
      {(id === 'citrus-batch' || id === 'citrus-adjust') && (
        <a className="library-action" href={course.href + '?drill=1&step=12&batch=1'}>
          <Layers size={16} />
          演练 AI 排版历史
        </a>
      )}
      {(id === 'depth-title' || id === 'depth-sample' || id === 'depth-order') && (
        <a className="library-action" href={depthEditor}>
          <Image size={16} /> 在图片编辑器打开音箱练习稿
        </a>
      )}
      {(id === 'citrus-retype' || id === 'citrus-patch' || id === 'citrus-proofread') && (
        <a className="library-action" href={citrusEditor}>
          <Image size={16} /> 在图片编辑器校对香水练习稿
        </a>
      )}
    </>
  );
}

function Answer({
  entry,
  course,
  questions,
  other,
  customWelcome,
  customAssets,
  customRecovery,
}: {
  customRecovery: boolean;
  customAssets: boolean;
  customWelcome: boolean;
  entry: Entry;
  course?: Course;
  questions: boolean;
  other?: Entry;
}) {
  const { body, steps, tip, article, lessonStep } = entry;
  const assetTopic = !article || (!article.practicePath && article.slug === entry.id) ? assetTopics.get(entry.id) : undefined;
  const recoveryTopic = !article || (!article.practicePath && article.slug===entry.id) ? recoveryTopics.get(entry.id) : undefined;
  const shortcuts = recoveryTopic ? recoveryLinks(recoveryTopic.chapter, recoveryTopic.task, customRecovery,
    article ? article.bodyHtml || '' : undefined) : assetTopic ? assetTopicLinks(assetTopic.chapter, assetTopic.task, customAssets,
    article ? article.bodyHtml || '' : undefined) : welcomeActions(
    !article || (!article.practicePath && entry.id === article.slug) ? welcomeLinks.get(entry.id) : undefined,
    customWelcome,
    article ? article.bodyHtml || '' : undefined,
  );
  const galleryStep = new Map([
    ['compare-download', 5],
    ['compare-count', 2],
    ['compare-images', 1],
    ['history-cover', 6],
    ['candidate-switch', 6],
  ]).get(entry.id);
  const review = new Map<string, ['host' | 'guest', number]>([
    ['client-preview', ['host', 2]],
    ['lead-review', ['host', 4]],
    ['stop-access', ['host', 8]],
    ['follow-review', ['guest', 4]],
    ['expired-preview', ['guest', 8]],
    ['review-comments', ['guest', 6]],
    ['review-turn', ['host', 6]],
    ['review-scope', ['host', 1]],
    ['review-renew', ['host', 3]],
    ['review-thread', ['guest', 7]],
    ['stop-presenting-or-close-review', ['host', 7]],
  ]).get(entry.id);
  const hasStep = lessonStep && course?.lesson?.steps[lessonStep - 1];
  const usePracticeActions = !entry.practiceChanged && practiceActions.has(entry.id);
  // Use only Markdown rendered by the reader API. Its step IDs belong to a
  // standalone page and would otherwise repeat across the list of answers.
  const html = article?.bodyHtml?.replace(/<h2 id="step-\d+">/g, '<h2>');
  const showSummary = !html || !!(article?.summary && !article.bodyText?.trimStart().startsWith(article.summary.trim()));
  return (
    <div className="library-answer">
      {showSummary && <p>{body}</p>}
      {html && <div className="prose" dangerouslySetInnerHTML={{ __html: html }} />}
      {steps && (
        <ol className="support-steps">
          {steps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      )}
      {tip && <p className="support-note">{tip}</p>}
      <div className="answer-actions">
        {article && (
          <a className="library-action" href={article.href}>
            阅读全文 <ArrowRight size={16} />
          </a>
        )}
        {shortcuts.map(({ href, label, video }) => (
          <a className="library-action" href={href} key={href}>
            {video ? <Film size={16} /> : <BookOpen size={16} />} {label}
          </a>
        ))}
        {entry.linkedPractice?.actions.map(({ href, label }) => (
          <a className="library-action" key={href} href={href}>
            <BookOpen size={16} /> {label}
          </a>
        ))}
        {course && (
          <a
            className="library-action"
            href={course.href + (hasStep ? '?practice=1&step=' + lessonStep : '')}
          >
            <BookOpen size={16} /> {course.title}
            {hasStep && ' · 第 ' + lessonStep + ' 步'} <ArrowUpRight size={16} />
          </a>
        )}
        {course && usePracticeActions && <PracticeActions id={entry.id} course={course} />}
        {course && hasStep && !usePracticeActions && hasChapterDrill(course) && (
          <a className="library-action" href={course.href + '?drill=1&step=' + lessonStep}>
            <BookOpen size={16} /> 试做第 {lessonStep} 步
          </a>
        )}
        {course?.lesson?.id === 'whatsnew-3d-parts-recolor' && (
          <a className="library-action" href={course.href + '?drill=1'}>
            <Box size={16} />
            试做台灯配色
          </a>
        )}
        {!entry.practiceChanged && galleryStep && (
          <a className="library-action" href={galleryHref + '&chapter=' + galleryStep}>
            <Film size={16} />
            看选稿实录 · 第 {galleryStep} 章
          </a>
        )}
        {!entry.practiceChanged && (entry.id === 'collect-finals' || entry.id === 'zip-missing' || entry.id === 'copy-motion') && (
          <a className="library-action" href="/academy/course-basics-prompt-models?drill=1">
            <Box size={16} />
            练习选稿和交付
          </a>
        )}
        {!entry.practiceChanged && review && (
          <a className="library-action" href={reviewWatch(...review)}>
            <Film size={16} />看{angles[review[0]]}实录 · 第 {review[1]} 章
          </a>
        )}
        <ShareAnswer entry={entry} />
      </div>
      {other && (
        <a
          className="library-crosslink"
          href={
            other.article || entry.relatedId
              ? other.path
              : (questions ? '/help' : '/faq') + '?q=' + encodeURIComponent(other.title)
          }
        >
          <span>{questions ? '操作指南' : '常见问题'}</span> {other.title} <ArrowRight size={15} />
        </a>
      )}
    </div>
  );
}

function match(entry: Entry, terms: string[]) {
  const text = referenceText(entry).toLowerCase();
  return terms.every((term) => text.includes(term));
}

export function Reference({ section, articles, courses }: Props) {
  const questions = section === 'faq';
  const label = questions ? '常见问题' : '帮助中心';
  const [query, setQuery] = useState(() => new URLSearchParams(location.search).get('q') || '');
  const [topic, setTopic] = useState(() => new URLSearchParams(location.search).get('topic') || '');
  const [group, setGroup] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const groupList = useRef<HTMLElement>(null);
  const entries = references(articles, questions ? 'faq' : 'help');
  const alternatives = references(articles, questions ? 'help' : 'faq');
  const focused = entries.find((item) => item.id === topic || item.article?.slug === topic);
  const currentGroup = focused?.group || group;
  useEffect(() => {
    // 手机上分类支持横向滚动。通过深链进来时定位当前分类，保留页面纵向位置。
    const nav = groupList.current;
    const active = nav?.querySelector<HTMLButtonElement>('button[aria-pressed=true]');
    if (!nav || !active || nav.scrollWidth <= nav.clientWidth) return;
    const rect = nav.getBoundingClientRect();
    const selected = active.getBoundingClientRect();
    if (selected.left < rect.left || selected.right > rect.right)
      nav.scrollLeft += selected.left - rect.left - (rect.width - selected.width) / 2;
  }, [currentGroup]);
  const categories = ['', ...new Set(entries.map((e) => e.group))];
  const terms = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  const matches = entries.filter((entry) => match(entry, terms));
  // A direct question should open before a side note that happens to mention
  // the same terms. Keep the existing editorial order for equally good hits.
  if (terms.length) {
    const inTitle = (entry: Entry) => terms.filter((term) => entry.title.toLowerCase().includes(term)).length;
    matches.sort((a, b) => inTitle(b) - inTitle(a));
  }
  const visible = focused ? [focused] : matches.filter((entry) => !group || group === entry.group);
  const otherCount = terms.length ? alternatives.filter((entry) => match(entry, terms)).length : 0;
  const altPath = (questions ? '/help' : '/faq') + '?q=' + encodeURIComponent(query.trim());
  const altLabel = questions ? '操作指南' : '常见问题';

  function search(value: string, category = '') {
    setTopic('');
    setQuery(value);
    setGroup(category);
    const url = new URL(location.href);
    url.searchParams.delete('topic');
    if (value.trim()) url.searchParams.set('q', value.trim());
    else url.searchParams.delete('q');
    history.replaceState(history.state, '', url);
  }

  return (
    <>
      <header className="library-heading library-query">
        <h1>{label}</h1>
        <div className="library-search" role="search">
          <Search size={19} aria-hidden="true" />
          <input
            ref={input}
            type="text"
            inputMode="search"
            aria-label={'搜索' + label}
            value={query}
            placeholder={questions ? '搜索问题或答案' : '搜索功能或操作步骤'}
            onChange={(event) => search(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Escape') search('');
            }}
          />
          {query && (
            <button
              type="button"
              aria-label="清空搜索"
              onClick={() => {
                search('');
                input.current?.focus();
              }}
            >
              <X size={17} aria-hidden="true" />
            </button>
          )}
        </div>
      </header>
      <nav className="library-tabs" aria-label="帮助内容">
        <a href="/help" aria-current={!questions ? 'page' : undefined}>
          <BookOpen size={17} /> 操作指南
        </a>
        <a href="/faq" aria-current={questions ? 'page' : undefined}>
          <CircleHelp size={17} /> 常见问题
        </a>
      </nav>
      {!topic && !terms.length && <Triage entries={[...entries, ...alternatives]} />}
      <div className="library-reference">
        <nav className="library-groups" aria-label={label + '分类'} ref={groupList}>
          {categories.map((name) => {
            const Icon = name ? groupIcons.get(name) || BookOpen : Grid2X2;
            const count = name ? matches.filter((entry) => entry.group === name).length : matches.length;
            return (
              <button key={name} aria-pressed={currentGroup === name} onClick={() => search(query, name)}>
                <Icon size={17} />
                <span>{name || (questions ? '全部问题' : '全部指南')}</span>
                <small>{count}</small>
              </button>
            );
          })}
        </nav>
        <div className="library-results">
          {topic && (
            <div className="support-topic">
              <span>{focused?.group || '原条目已变更，请重新查找'}</span>
              <a href={'/' + section}>
                查看全部{questions ? '问题' : '指南'} <ArrowRight size={15} />
              </a>
            </div>
          )}
          {terms.length > 0 && (
            <div className="support-topic" role="status">
              <span>找到 {visible.length} 条结果</span>
              {!!otherCount && (
                <a href={altPath}>
                  {altLabel}中有 {otherCount} 条 <ArrowRight size={15} />
                </a>
              )}
            </div>
          )}
          {!visible.length && (
            <div className="library-empty">
              <SearchX size={28} />
              <p>{group ? '这个分类下没有匹配的内容' : '暂时没有匹配的内容'}</p>
              <button className="library-action" onClick={() => search(group ? query : '')}>
                {group ? '查看全部分类' : '查看全部'}
              </button>
            </div>
          )}
          {visible.map((entry, index) => {
            const course = entry.lessonId
              ? courses.find(c => c.id === entry.lessonId || c.lesson?.id === entry.lessonId)
              : courses.find(c => entry.article?.practicePath && c.lesson?.path === entry.article.practicePath);
            const other = entry.relatedId
              ? alternatives.find(a => a.id === entry.relatedId || a.article?.slug === entry.relatedId)
              : course && alternatives.find((a) => a.lessonId === course.id && a.group === entry.group);
            return (
              <details key={entry.path} open={index === 0}>
                <summary>
                  {entry.title} <Plus size={20} aria-hidden="true" />
                </summary>
                <Answer
                  entry={entry.linkedPractice && !courses.some(c => c.id === entry.linkedPractice?.lessonId && hasChapterDrill(c))
                    ? { ...entry, linkedPractice: undefined }
                    : entry}
                  course={course}
                  customRecovery={courses.some(c => c.href === recoveryPath && !!c.article?.video)}
                  customAssets={courses.some(c => c.href === assetPath && !!c.article?.video)}
                  customWelcome={courses.some(c => c.href === welcomePath && !!c.article?.video)}
                  questions={questions}
                  other={other}
                />
              </details>
            );
          })}
        </div>
      </div>
    </>
  );
}
