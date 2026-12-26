import { recoveryPath, recoveryTitle, recoveryDrill,recoveryWatch } from './recovery';
import { recoveryRecording } from './recovery-film';
import { assetPath, assetTitle, assetDrill, assetWatch } from './asset-course';
import { assetRecording } from './asset-film';
import { welcomePath, welcomeTitle, welcomeDrill, welcomeFilmUrl } from './welcome';
import { welcomeRecording } from './welcome-film';
import { toolbarId, toolbarDrill, toolbarFilmUrl } from './toolbar-model';
import { toolbarFilm } from './toolbar-film';
import {catId,catDrill,catFilmUrl} from './cat-model';
import {catFilm} from './cat-film';
import {facadeId,facadeDrill,facadeEditor,facadeFilmUrl} from './facade-model';
import {facadeFilm} from './facade-film';
import { tulipId, tulipDrill, tulipBoard, tulipFilmUrl } from './tulip';
import { tulipFilm } from './tulip-film';
import { citrusId, citrusDrill, citrusEditor, citrusFilmUrl } from './citrus-model';
import { citrusFilm } from './citrus-film';
import { depthId, depthDrill, depthWorkspace, depthMaskUrl, depthEditor, depthFilmUrl } from './depth-model';
import { depthFilm } from './depth-film';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Captions, BookOpen, CornerDownLeft, Search, X } from 'lucide-react';
import { bloomEditor, sections, type Portal } from './data';
import { boardHome, sketchRoute } from './sketch';
import { speakerEditor } from './ReferenceDrill';
import { pieces, sceneFor } from './collections';
import { journal } from './Journal';
import { reviewPath, reviewTitle } from './review';
import { reviewFilms, angles, reviewWatch } from './review-films';
import { extraUrl, framesId, framesPractice, stillsUrl } from './frames';
import { handoffFilm } from './frame-film';
import { galleryHref, historyFilm } from './history-film';
import { chaptersFor } from './LessonFilm';
import { paths } from './Paths';
import { releases } from './resources';
import { references, referenceText } from './SupportCatalog';
import './SupportSearch.css';

declare const __NARRATION__: Record<string, [number, string][]>;
const narration = typeof __NARRATION__ === 'undefined' ? {} : __NARRATION__;
const timestamp = (ms: number) =>
  Math.floor(ms / 60000) + ':' + String(Math.floor(ms / 1000) % 60).padStart(2, '0');
type Result = { cue?: boolean; title: string; href: string; category: string; context?: string };
const practice = [
 {title:recoveryTitle,href:recoveryPath,category:'找回设计',keywords:'两版 版本历史 历史副本 恢复到新画布 找回旧稿'},
 {title:'找回整张画布，刷新后核对原稿',href:recoveryDrill+'&case=canvas',category:'动手实操',keywords:'误删 整张不见了 垃圾箱 我的空间 回原目录'},
 {title:'找回图片节点，重新接好白窗参考',href:recoveryDrill+'&case=node',category:'动手实操',keywords:'误删 单个图片 回收站 节点 连线 +参考 放回画布'},
 {title:'给猫咖店主做两版选稿单',href:recoveryDrill+'&case=compare',category:'交付检查',keywords:'下载 案例 推荐理由 两版对照图 排版'},
 {title:assetTitle,href:assetPath,category:'跨画布练习',keywords:'个人数字资产 橘猫 新建文件夹 复用 跨画布 保存素材 星标 收藏节点'},
 {title:'两张都叫橱窗主图，用提示词找回落日版',href:assetDrill+'&find=1',category:'动手实操',keywords:'节点导航 同名节点 搜索提示词 宫格视图 搜索节点 缩略图 收藏节点'},
 {title:'从历史里取回午后橘猫，保留落日主图',href:assetDrill+'&past=1',category:'动手实操',keywords:'历史版本 节点历史 旧图 数字资产'},
 {title:'改店名和取景，下载猫咖周末海报',href:assetDrill+'&poster=1',category:'动手实操',keywords:'3:4 PNG 拱窗 木窗猫咖 海报 配色 排版 竖图 换图 本机照片 改字 放大校对'},
 {title:welcomeTitle,href:welcomePath,category:'新手入门',keywords:'第一次 我的空间 新建画布 起名 双击 添加资源 上传文件 返回 自动保存 木窗猫咖'},
 {title:'从门店文件夹找回晚霞团购封面',href:welcomeDrill+'&folder=1',category:'动手实操',keywords:'关键词 搜索画布 我的空间 找不到画布'},
 {title:'从三张未命名画布里找出爱心拉花定稿',href:welcomeDrill+'&twins=1',category:'动手实操',keywords:'同名画布 重命名 预览 改名后消失'},
 {title:'整理叠在一起的两张橘猫照片并打包',href:welcomeDrill+'&pair=1',category:'动手实操',keywords:'拖入 多图 批量下载 一键整理 ZIP'},
 {title:'把裁剪收进更多，再放回顶栏',href:toolbarDrill+'&step=3',category:'动手实操',keywords:'自定义工具栏 勾选 找回 恢复默认'},
 {title:'从拉花短片裁一张菜单封面',href:toolbarDrill+'&step=7',category:'交付检查',keywords:'方形 取景 提取尾帧 裁剪 下载 咖啡馆'},
 {title:'看普通画布如何从更多里找回裁剪',href:toolbarFilmUrl,category:'工具栏实录',keywords:'自定义 图片工具栏 恢复默认 橘猫 裁剪方图'},

 {title:'第一张图，从短句到木窗橘猫',href:catDrill+'&step=5',category:'动手实操',keywords:'新建节点 文生图 第一次入门 提示词'},
 {title:'换掉上游，下一张会用哪只猫？',href:catDrill+'&step=16',category:'动手实操',keywords:'图生图 白窗木窗 主图 参考 对比 @image1'},
 {title:'给猫咖做一对竖版橱窗图',href:catDrill+'&step=17',category:'交付检查',keywords:'海报 4:5 双张 店名 下载画布 稿件交付'},
 {title:'看普通画布如何选图和换光',href:catFilmUrl,category:'猫咖实录',keywords:'文生图 图生图 参考图 主图 节点历史 断开 猫咖'},

 {title:'用阴天原片把美术馆墙面调暖',href:facadeDrill+'&step=5',category:'动手实操',keywords:'色温 天空 高光 阴影 门洞 局部调色 预设 直方图'},
 {title:'检查 1280 像素的图能印多宽',href:facadeDrill+'&step=7',category:'交付检查',keywords:'高清 印刷 输出 ppi dpi 出血 像素 尺寸 分辨率 PNG 毫米'},
 {title:'用曲线保住亮部和暗部',href:facadeFilmUrl,category:'调色实录',keywords:'曲线 色阶 明暗 反差 高光 阴影 按住对比'},
 {title:'在美术馆门洞里涂两笔',href:facadeEditor,category:'图片编辑',keywords:'建筑调色 局部涂抹 画笔 门洞 编辑器 橡皮 擦除'},
 {title:'在副本里恢复旧调色稿',href:facadeDrill+'&step=11',category:'动手实操',keywords:'节点历史 复制 分支 主图 旧图 版本 画布恢复'},

  {
    title: '为什么把瓶盖和半张桌子选到了一起？',
    href: tulipDrill + '&step=5',
    category: '动手实操',
    keywords: '窗边早餐 局部重绘 魔棒 容差 透明 水瓶 选区 撤销 误选',
  },
  {
    title: '在早餐画板上标水瓶和长影',
    href: tulipBoard,
    category: '动手实操',
    keywords: '画板 选区 套索 矩形 生成 灰色 画笔',
  },
  {
    title: '换掉水瓶后，怎么还有亮斑？',
    href: tulipDrill + '&step=10',
    category: '动手实操',
    keywords: '水瓶 投影 反光 拖影 白花 交接 木桌 郁金香',
  },
  {
    title: '选中区域前的九步操作',
    href: tulipFilmUrl,
    category: '画板实录',
    keywords: '局部重绘 画板 魔棒 生成方式 套索 标注 画笔',
  },
  {
    title: '只移除摆件，露出连续木纹',
    href: tulipDrill + '&step=11',
    category: '动手实操',
    keywords: '水瓶 桌面 移除 图片改图 如何写提示词 局部重绘',
  },
  {
    title: 'AI 排版的本批原稿是哪一版？',
    href: citrusDrill + '&step=12&batch=1',
    category: '动手实操',
    keywords: '切换方案 确认 上一批 撤销 排版历史 本批原稿 调整现有图层 新增排版 锁定 晨光柑橘',
  },
  {
    title: '对照香水样片，找回被挡住的木盖',
    href: citrusDrill + '&step=10',
    category: '动手实操',
    keywords: '柑橘香水 验稿 落款 50ml EDP 亮部 反光',
  },
  {
    title: '把同一套文字排到两张香水图上',
    href: citrusDrill + '&step=11',
    category: '动手实操',
    keywords: '我的模板 套版 另存为新稿 节点历史 横版',
  },
  {
    title: '给晨光柑橘排一版侧栏海报',
    href: citrusDrill + '&step=13',
    category: '动手实操',
    keywords: '香水海报 排版 编辑文字 错字 侧栏 复用 改稿 分层 PSD',
  },
  {
    title: '香水海报，从添加标题到恢复第一版',
    href: citrusFilmUrl,
    category: '白底实录',
    keywords: '主标题 字号 间距 位置 文字 图层 设为主图',
  },
  {
    title: '打开本机香水编辑器校对错稿',
    href: citrusEditor,
    category: '动手实操',
    keywords: '香水 校对 海报 30ml 落款 改字 锁定',
  },
  {
    title: '把客厅音箱换到影棚',
    href: depthDrill,
    category: '动手实操',
    keywords: '客厅主图 一键分层 换背景 图片节点',
  },
  {
    title: '让大字从音箱背后穿过去',
    href: depthWorkspace,
    category: '动手实操',
    keywords: '图文穿插 背景大字 下移一层 位置 层序 影棚音箱 锁定',
  },
  {
    title: '框选银色顶盖和底座',
    href: depthMaskUrl,
    category: '动手实操',
    keywords: '自定义拆分 音箱 区域 影子 投影',
  },
  {
    title: '打开本机音箱编辑器',
    href: depthEditor,
    category: '动手实操',
    keywords: '听见层次 背景大字 主标题 编辑稿 保存 PSD',
  },
  {
    title: '从音箱初稿到分层交付',
    href: depthFilmUrl,
    category: '编辑实录',
    keywords: '听见层次 大字 下移 导出 PSD 另存为新稿',
  },
  {
    title: '让咖啡镜头从广角推到特写',
    href: framesPractice + '&step=6',
    category: '动手实操',
    keywords: '首尾帧 单图 双图 多参考 连线顺序 运镜 镜头运动 Seedance',
  },
  {
    title: '看五帧对照，检查推进幅度',
    href: framesPractice + '&step=12',
    category: '动手实操',
    keywords: '第一帧 杯口标尺 分镜单 验片 审片 滑动对比 黑色咖啡杯',
  },
  {
    title: '打开提帧台，截一张图接下一镜',
    href: stillsUrl,
    category: '动手实操',
    keywords: '首帧 尾帧 手动截帧 自动关键帧 提取帧 视频 PNG JPG 上传',
  },
  {
    title: '打开本机画板，画草图或给台灯加批注',
    href: boardHome,
    category: '动手实操',
    keywords: '白纸起稿 手绘 图层 套索 笔刷 草图练习 参考线 网格 圈选 台灯',
  },
  {
    title: '台灯线稿接出图片，检查画幅',
    href: sketchRoute + '?drill=1&step=6',
    category: '动手实操',
    keywords: '材质 画质与比例 横竖图 自适应 参考图 4:3 2K',
  },
  {
    title: '逐处对照台灯，交付材质提案',
    href: sketchRoute + '?drill=1&step=11',
    category: '动手实操',
    keywords: '线稿叠图 滑动对比 上游对比 灯罩 工业设计 打样说明 交接包',
  },
  {
    title: '试做海报分层，提取独立的花朵',
    href: '/academy/course-whatsnew-layer-split?drill=1',
    category: '动手实操',
    keywords: '一键分层 自动拆分 花朵主体 添加到画布 当前效果 原始素材 只看本层',
  },
  {
    title: '检查透明度，换底色验 PNG 边缘',
    href: '/academy/course-whatsnew-transparent-png?drill=1&inspect=1',
    category: '动手实操',
    keywords: '本机图片 透明背景 棋盘格 假透明 Alpha 通道 白边 黑边 透明底 像素 取样',
  },
  {
    title: '花展邀请卡，动手排版并下载分层 PSD',
    href: '/academy/course-whatsnew-layer-split?drill=1&step=9',
    category: '动手实操',
    keywords: '虞美人 花期 Bloom 花展设计室 横版 竖版 海报交付',
  },
  {
    title: reviewTitle,
    href: reviewPath,
    category: '动手实操',
    keywords:
      '客户演示 带看 设计师 客户小林 反馈 改稿意见 图钉 权限 交接 演示中 收回链接 客户看稿 双人晚餐 协作',
  },
  {
    title: '香水选稿台，按客户要求打包原件',
    href: '/academy/course-basics-prompt-models?drill=1',
    category: '动手实操',
    keywords: '多模型 Seedream 对比 自己的图片 选主图 图片对比 审稿意见 选稿单 PNG SVG GIF 交付 ZIP',
  },
  {
    title: '从历史相册选稿，避免下载错版本',
    href: galleryHref,
    category: '画布实录',
    keywords: '历史选稿 差异叠加 对比 同步浏览 平级对比 上游对比 设为主图',
  },
  {
    title: '核对素材引用和手动确认，练习读懂回执',
    href: '/academy/course-whatsnew-agent-v2?drill=1',
    category: '动手实操',
    keywords: '灵感 Agent @素材 标签 引用没生效 失败 部分完成 受阻 中止 任务重试',
  },
  {
    title: '音箱提案工作台，改文案和布光',
    href: '/academy/course-basics-inspire-agent?drill=1',
    category: '动手实操',
    keywords: '灵感 Agent 一键插件 午后阅读 双人晚餐 预演 导出提案 PNG 画布 ZIP',
  },
  {
    title: '给五秒咖啡广告配音',
    href: '/academy/course-basics-video-edit-audio?drill=1',
    category: '动手实操',
    keywords: '配音台 旁白超时 尾帧停留 有声视频 钢琴 音量 音频 混音 音轨 原声 MP4 WAV',
  },
  {
    title: '拆开台灯，交付两版灯罩配色',
    href: '/academy/course-whatsnew-3d-parts-recolor?drill=1',
    category: '动手实操',
    keywords: '3D 三维 台灯 方案 对比 并排 灯罩改色 GLB 拆件 炸开 配色提案',
  },
  {
    title: '给音箱海报排字，试做「听见日常」',
    href: speakerEditor,
    category: '动手实操',
    keywords: '音箱主视觉 字号 标题 副标题 文字排版 参考图海报',
  },
  {
    title: '第二张参考图变灰了，怎样让两张图都生效？',
    href: '/academy/course-basics-multi-ref?drill=1',
    category: '动手演练',
    keywords: '多图参考 分工 变灰 单图 图片上限 只用到一张 @image1 @image2',
  },
  {
    title: '一张商品图，做一组电商物料',
    href: '/academy/dusk-product-series',
    category: '实战课程',
    keywords: 'DUSK 主图 海报 店铺横幅 电商套图 批量交付 咖啡罐',
  },
  {
    title: '打开图片编辑器，动手修改花展海报',
    href: bloomEditor,
    category: '动手实操',
    keywords: '图片编辑器实操 海报改期 展期 改字 调色 图层 花朵 PSD 拆分 文字',
  },
];

const clean = (text: string) => text.normalize('NFKC').toLowerCase().trim();
function index(portal: Portal) {
  type Candidate = Result & { label: string; topic: string; text: string; key: string };
  const entries: Candidate[] = [];
  function add(item: Result, keywords = '', body = '', key = item.href) {
    const label = clean(item.title);
    const topic = [label, clean(item.category), clean(keywords)].join(' ');
    entries.push({ ...item, key, label, topic, text: topic + ' ' + clean(body) });
  }
  const toolbar = portal.courses.find(course => course.id === toolbarId);
  const toolbarAvailable = toolbar && !toolbar.article?.video;
  const cat=portal.courses.find((course)=>course.id===catId);
  const catAvailable=cat&&!cat.article?.video;
  const facade=portal.courses.find((course)=>course.id===facadeId);
  const facadeAvailable=facade&&!facade.article?.video;
  const tulip = portal.courses.find((course) => course.id === tulipId);
  const tulipAvailable = tulip && !tulip.article?.video;
  const citrus = portal.courses.find((course) => course.id === citrusId);
  const citrusAvailable = citrus && !citrus.article?.video;
  const depth = portal.courses.find((course) => course.id === depthId);
  const depthAvailable = depth && !depth.article?.video;
  const coffee = portal.courses.find((course) => course.id === framesId);
  const framesAvailable = coffee && !coffee.article?.video;
  for (const task of practice) {
    if(task.href.startsWith(toolbarDrill) && !toolbarAvailable) continue;
    if(task.href.startsWith(catDrill)&&!catAvailable)continue;
    if (task.href.startsWith(facadeDrill) && !facadeAvailable) continue;
    if (task.href.startsWith(tulipDrill) && !tulipAvailable) continue;
    if (task.href.startsWith(citrusDrill) && !citrusAvailable) continue;
    if (task.href.startsWith(depthDrill) && !depthAvailable) continue;
    if (task.href.startsWith(framesPractice) && !framesAvailable) continue;
    const published = portal.articles.find((a) => (a.publishedAt || a.reviewDate) && a.href === task.href);
    add({ ...task, title: published?.title || task.title }, task.keywords, published?.bodyText);
  }
  for (const [route, player, label, getFilm] of [
    [welcomePath, welcomeFilmUrl, '第一张画布实录', welcomeRecording],
    [recoveryPath, recoveryWatch, '找回旧稿实录', recoveryRecording],
    [assetPath, assetWatch, '数字资产实录', assetRecording],
  ] as const) {
    const article=portal.articles.find(a => (a.publishedAt || a.reviewDate) && a.href === route);
    if (article?.video) continue;
    const film = getFilm(article);
    for (const ch of film.chapters) {
      add({ title: ch.title, category: '第 '+ch.step+' 章', context:label,
        href: player+'&step='+ch.step }, label+' 我的空间', '', player);
    }
    for (const [ms,text] of narration[film.captions] || []) {
      const ch = film.chapters.filter(c=>c.seconds*1000<=ms).at(-1);
      if (ch) add({title:text,href:player+'&step='+ch.step+'&cue='+ms,category:'字幕 '+timestamp(ms),
        context:label+' · 第 '+ch.step+' 章',cue:true},label+' '+ch.title,'',player);
    }
  }
  for (const role of ['host', 'guest'] as const) {
    if (role === 'host' && portal.articles.some((a) => (a.publishedAt || a.reviewDate) && a.href === reviewPath && a.video))
      continue;
    const film = reviewFilms[role];
    const label = '客户演示 · ' + angles[role] + '视角';
    for (const ch of film.chapters) {
      add(
        {
          title: ch.title,
          category: '第 ' + ch.step + ' 章',
          context: label,
          href: reviewWatch(role, ch.step),
        },
        label + ' 看稿',
        '',
        'review-' + role,
      );
    }
    for (const [ms, text] of narration[film.captions] || []) {
      const ch = film.chapters.filter((c) => c.seconds * 1000 <= ms).at(-1);
      if (ch)
        add(
          {
            title: text,
            href: reviewWatch(role, ch.step) + '&cue=' + ms,
            category: '字幕 ' + timestamp(ms),
            context: label + ' · 第 ' + ch.step + ' 章',
            cue: true,
          },
          label + ' ' + ch.title,
          '',
          'review-' + role,
        );
    }
  }
  for (const [ms, text] of narration[historyFilm.captions] || []) {
    const ch = historyFilm.chapters.filter((c) => c.seconds * 1000 <= ms).at(-1);
    if (!ch) continue;
    add(
      {
        title: text,
        href: galleryHref + '&chapter=' + ch.step + '&cue=' + ms,
        category: '字幕 ' + timestamp(ms),
        context: '历史选稿 · 第 ' + ch.step + ' 章',
        cue: true,
      },
      '选稿 相册 ' + ch.title,
      '',
      galleryHref,
    );
  }
  for (const [ms, text] of (toolbarAvailable && narration[toolbarFilm.captions]) || []) {
    const ch = toolbarFilm.chapters.filter((c) => c.seconds * 1000 <= ms).at(-1);
    if (!ch) continue;
    add(
      {
        title: text,
        href: toolbarFilmUrl + '&chapter=' + ch.step + '&cue=' + ms,
        category: '字幕 ' + timestamp(ms),
        context: '工具栏实录 · 第 ' + ch.step + ' 章',
        cue: true,
      },
      '顶栏 裁剪 ' + ch.title,
      '',
      toolbarFilmUrl,
    );
  }
  for (const [ms, text] of (catAvailable && narration[catFilm.captions]) || []) {
    const ch = catFilm.chapters.filter((c) => c.seconds * 1000 <= ms).at(-1);
    if (!ch) continue;
    add(
      {
        title: text,
        href: catFilmUrl + '&chapter=' + ch.step + '&cue=' + ms,
        category: '字幕 ' + timestamp(ms),
        context: '猫咖实录 · 第 ' + ch.step + ' 章',
        cue: true,
      },
      '橘猫 参考图 ' + ch.title,
      '',
      catFilmUrl,
    );
  }
  for (const [ms, text] of (facadeAvailable && narration[facadeFilm.captions]) || []) {
    const ch = facadeFilm.chapters.filter((c) => c.seconds * 1000 <= ms).at(-1);
    if (!ch) continue;
    add(
      {
        title: text,
        href: facadeFilmUrl + '&chapter=' + ch.step + '&cue=' + ms,
        category: '字幕 ' + timestamp(ms),
        context: '美术馆调色实录 · 第 ' + ch.step + ' 章',
        cue: true,
      },
      '美术馆 调色 ' + ch.title,
      '',
      facadeFilmUrl,
    );
  }
  for (const [ms, text] of (tulipAvailable && narration[tulipFilm.captions]) || []) {
    const ch = tulipFilm.chapters.filter((c) => c.seconds * 1000 <= ms).at(-1);
    if (!ch) continue;
    add(
      {
        title: text,
        href: tulipFilmUrl + '&chapter=' + ch.step + '&cue=' + ms,
        category: '字幕 ' + timestamp(ms),
        context: '早餐画板实录 · 第 ' + ch.step + ' 章',
        cue: true,
      },
      '早餐 画板 ' + ch.title,
      '',
      tulipFilmUrl,
    );
  }
  for (const [ms, text] of (citrusAvailable && narration[citrusFilm.captions]) || []) {
    const ch = citrusFilm.chapters.filter((c) => c.seconds * 1000 <= ms).at(-1);
    if (!ch) continue;
    add(
      {
        title: text,
        href: citrusFilmUrl + '&chapter=' + ch.step + '&cue=' + ms,
        category: '字幕 ' + timestamp(ms),
        context: '香水白底实录 · 第 ' + ch.step + ' 章',
        cue: true,
      },
      '香水 排版 ' + ch.title,
      '',
      citrusFilmUrl,
    );
  }
  for (const [ms, text] of (depthAvailable && narration[depthFilm.captions]) || []) {
    const ch = depthFilm.chapters.filter((c) => c.seconds * 1000 <= ms).at(-1);
    if (!ch) continue;
    add(
      {
        title: text,
        href: depthFilmUrl + '&chapter=' + ch.step + '&cue=' + ms,
        category: '字幕 ' + timestamp(ms),
        context: '音箱编辑实录 · 第 ' + ch.step + ' 章',
        cue: true,
      },
      '音箱 排版 ' + ch.title,
      '',
      depthFilmUrl,
    );
  }
  for (const [ms, text] of (framesAvailable && narration[handoffFilm.captions]) || []) {
    const ch = handoffFilm.chapters.filter((c) => c.seconds * 1000 <= ms).at(-1);
    if (!ch) continue;
    add(
      {
        title: text,
        href: extraUrl + '&chapter=' + ch.step + '&cue=' + ms,
        category: '字幕 ' + timestamp(ms),
        context: '提帧接下一镜 · 第 ' + ch.step + ' 章',
        cue: true,
      },
      '晨光 提取帧 ' + ch.title,
      '',
      extraUrl,
    );
  }
  for (const course of portal.courses) {
    if ((course.article && !course.article.publishedAt && !course.article.reviewDate) || practice.some((task) => task.href === course.href))
      continue;
    const { title, href, lesson } = course;
    const chapters = course.video || course.recording ? chaptersFor(course) : [];
    add(
      { title, href, category: course.group },
      ['教程', sceneFor(course), ...course.tags, lesson?.title, chapters.length ? '视频教学' : ''].join(' '),
      [course.subtitle, course.article?.bodyText, course.article?.prompt].join(' '),
    );
    // Only index the recording bound to this actual page. A CMS upload replaces
    // the built-in film, and may have an entirely different duration and script.
    if(course.article?.readerData?.kind==='lab'){
      for(const [i,ch] of chapters.entries())add(
        {title:ch.title,href:href+'?watch=1&step='+(i+1),category:'场景实训'},
        title, course.article.readerData.steps?.[i]?.body||'');
    }
    const captions = course.recording?.captions;
    if (captions && lesson)
      for (const [ms, text] of narration[captions] || []) {
        const chapter = chapters.filter((ch) => ch.seconds * 1000 <= ms).at(-1);
        if (!chapter?.step || !lesson.steps[chapter.step - 1]) continue;
        add(
          {
            title: text,
            href: href + '?watch=1&step=' + chapter.step + '&cue=' + ms,
            category: '字幕 ' + timestamp(ms),
            context: title + ' · 第 ' + chapter.step + ' 步',
            cue: true,
          },
          title + ' ' + chapter.title,
          '',
          href,
        );
      }
    // 综合搜索只保留每门课最相关的入口，切到「只搜字幕」可逐句定位。
    lesson?.steps.forEach((step, i) => {
      const n = i + 1;
      const chapter = chapters.find((c) => c.step === n);
      const target = href + (chapter ? '?watch=1' : '?practice=1') + '&step=' + n;
      add(
        { title: step.title, category: '第 ' + n + ' 步', context: title, href: target },
        ['第' + n + '步', chapter?.title, chapter ? '第' + (chapters.indexOf(chapter) + 1) + '章' : ''].join(
          ' ',
        ),
        [title, step.body, step.prompt, step.items?.map((x) => x.label + ' ' + x.detail).join(' ')].join(' '),
        href,
      );
    });
  }
  for (const a of portal.articles.filter((a) => (a.publishedAt || a.reviewDate) && ['updates', 'blog'].includes(a.section))) {
    add(
      { title: a.title, href: a.href, category: sections.find((s) => s.key === a.section)?.title || '文章' },
      [a.category, ...(a.tags || [])].join(' '),
      [a.summary, a.bodyText].join(' '),
    );
  }
  for (const p of paths)
    add(
      { title: p.title, category: '学习路径', href: '/paths/' + p.slug },
      p.level,
      [p.summary, p.task, ...p.checks, ...p.lessons.map((l) => l.goal)].join(' '),
    );
  for (const note of journal) {
    if (
      portal.articles.some(
        (a) => (a.publishedAt || a.reviewDate) && a.section === 'blog' && (a.href === note.href || a.title === note.title),
      )
    )
      continue;
    add(
      { title: note.title, category: '学院手记', href: note.href },
      note.topic,
      [note.summary, ...note.sections.map((s) => s.title)].join(' '),
    );
  }
  for (const kind of ['cases', 'prompts'] as const) {
    for (const p of pieces(portal, kind)) {
      if (p.article && !p.article.publishedAt && !p.article.reviewDate) continue;
      add(
        { title: p.title, href: p.href, category: kind === 'cases' ? '创作案例' : '提示词库' },
        [p.scene, p.kind].join(' '),
        [p.prompt, p.summary, p.article?.bodyText].join(' '),
      );
    }
  }
  for (const kind of ['help', 'faq'] as const) {
    for (const e of references(portal.articles, kind))
      add(
        { title: e.title, category: kind === 'help' ? '帮助中心' : '常见问题', href: e.path },
        [e.group, e.keywords].join(' '),
        referenceText(e),
      );
  }
  for (const r of releases)
    add(
      { title: '灵感图谱 ' + r.version, category: '产品动态', href: '/changelog#' + r.version },
      '',
      r.notes.join(' '),
    );
  return entries;
}

function search(entries: ReturnType<typeof index>, query: string, onlyCues: boolean): Result[] {
  const q = clean(query);
  if (!q) {
    if (!onlyCues) return entries.filter((e) => !e.context).slice(0, 5);
    const first = new Map<string, Result>();
    for (const e of entries) if (e.cue && !first.has(e.key)) first.set(e.key, e);
    return [...first.values()];
  }
  const terms = q.split(/\s+/);
  const best = new Map<string, { entry: Result; score: number }>();
  for (const entry of entries) {
    if (onlyCues && !entry.cue) continue;
    if (!terms.every((t) => entry.text.includes(t))) continue;
    if (entry.cue && !terms.some((t) => entry.label.includes(t))) continue;
    const title = terms.filter((t) => entry.label.includes(t)).length;
    const topic = terms.filter((t) => entry.topic.includes(t)).length;
    // 标题优先，其次是分类和常用说法，最后是正文。同分时保留整门课程入口。
    const score = (entry.label === q ? 80 : entry.label.includes(q) ? 30 : 0) + title * 15 + topic * 6;
    const key = onlyCues ? entry.href : entry.key;
    const weight = entry.cue ? Math.max(1, score - 8) : score;
    if (weight > (best.get(key)?.score ?? -1)) best.set(key, { entry, score: weight });
  }
  return Array.from(best.values())
    .sort((a, b) => b.score - a.score)
    .map((x) => x.entry);
}

export function Find({ portal, close }: { portal: Portal; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState('');
  const [onlyCues, filterCues] = useState(false);
  const entries = useMemo(() => index(portal), [portal]);
  const results = useMemo(() => search(entries, query, onlyCues), [entries, query, onlyCues]);
  useEffect(() => {
    dialog.current?.showModal();
    input.current?.focus();
  }, []);
  return (
    <dialog
      className="find"
      ref={dialog}
      onCancel={close}
      aria-label="搜索全站"
      onClick={(e) => {
        if (e.target === dialog.current) close();
      }}
      onKeyDown={(event) => {
        if (event.nativeEvent.isComposing || !['ArrowDown', 'ArrowUp'].includes(event.key)) return;
        const links = Array.from(list.current?.querySelectorAll('a') || []);
        if (!links.length) return;
        event.preventDefault();
        const active = links.indexOf(event.target as HTMLAnchorElement);
        const next = event.key === 'ArrowDown' ? active + 1 : active < 0 ? links.length - 1 : active - 1;
        (links[next] || input.current)?.focus();
      }}
    >
      <div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (results[0]) {
              close();
              location.assign(results[0].href);
            }
          }}
        >
          <Search size={21} />
          <input
            ref={input}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              list.current?.scrollTo(0, 0);
            }}
            placeholder={onlyCues ? '输入视频里说过的话' : '搜索课程、字幕、案例和答疑'}
            aria-label="输入关键词"
          />
          <button className="square" type="button" aria-label="关闭搜索" onClick={close}>
            <X size={19} />
          </button>
        </form>
        <div className="matches" ref={list}>
          <div className="find-options">
            <p role="status">
              {query.trim()
                ? results.length
                  ? '找到 ' + results.length + ' 条结果'
                  : onlyCues
                    ? '没找到这句话，可以试试更短的词。'
                    : '没有找到相关内容，试试「找回画布」「花展 改字」或「演示链接」'
                : onlyCues
                  ? '从开头听一听'
                  : '推荐课程与实操'}
            </p>
            {entries.some((e) => e.cue) && (
              <button
                type="button"
                aria-pressed={onlyCues}
                onClick={() => {
                  filterCues(!onlyCues);
                  input.current?.focus();
                  list.current?.scrollTo(0, 0);
                }}
              >
                <Captions size={16} />
                只搜字幕
              </button>
            )}
          </div>
          {results.map((e) => (
            <a href={e.href} key={e.href} onClick={close}>
              {e.cue ? <Captions size={16} /> : <BookOpen size={16} />}
              <strong>
                {e.title}
                {e.context && <small>{e.context}</small>}
              </strong>
              <span>{e.category}</span>
              <CornerDownLeft size={15} />
            </a>
          ))}
        </div>
      </div>
    </dialog>
  );
}
