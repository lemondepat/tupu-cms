# 灵感图谱内容管理

本地运行的 Strapi 5.67.0 社区版，使用 Node 24、npm 和 PostgreSQL。服务只监听本机 127.0.0.1 的 1337 端口。数据库、管理员凭据、密钥和后台上传的媒体文件不进 Git。

## 先看本地待审内容

在本机双击 [打开本地审稿.html](.local/migration/打开本地审稿.html)，从「场景实训」进入 12 门带中文讲解和操作示范的新课。想体验设计师的日常工作，可先选「换一款咖啡罐，只重跑海报这条线」。在页内做练习不会发起真实生成或交易。进入画布等外部链接会离开本地环境。

同一标签页可浏览其他栏目中的草稿。退出预览后恢复公开视图。入口文件含本机限时凭证，请勿分享。过期后在项目根目录执行 `node scripts/migration/open-review.mjs` 即可重新生成。查看[旧站任务与稿件对应表](.local/migration/迁移核对.md)和[编辑及复核方法](scripts/migration/README.md)。

## 体验用户前台

在这台电脑上打开[教程学院](http://127.0.0.1:1337/academy)，无需登录。第一次用画布，建议先[练习建画布、放图再找回](http://127.0.0.1:1337/academy/first-canvas)，再从[猫咖第一课](http://127.0.0.1:1337/academy/course-basics-image-i2i)开始。体验视频编辑可以从[咖啡拉花案例](http://127.0.0.1:1337/cases/sample-whatsnew-seedance-video-edit)开始。

1. 在「拖动对比」里播放原片和改后效果。原片和成片用灵感图谱的 Seedance 2.5 实际生成，均为 6 秒、720p。也可以看用 Tupu Image 2.5 Flare 生成的 [DUSK 咖啡商品图](http://127.0.0.1:1337/cases/dusk-coffee)。
2. 打开[完整教学](http://127.0.0.1:1337/academy/seedance-change-background?watch=1)。本机主站演练环境的操作录屏约 1 分 41 秒，含 9 个章节与中文语音。播放时右侧步骤随之切换，选择章节或步骤也会定位视频。案例页可以从选中章节进入对应跟练步骤。
3. 在[动手演练](http://127.0.0.1:1337/academy/seedance-change-background?drill=1)连接下游视频节点、编写提示词、对照结果。指令用关键词检查，展示预先生成的示例结果，演练本身不会请求生成或消耗金币。可在[分步跟练](http://127.0.0.1:1337/academy/seedance-change-background?practice=1)听讲解、做随堂题。
4. 通过「进入画布跟练」打开 tupu.design 的电脑端互动课程，使用主站账号和权限。普通用户可逐项下载练习素材并拖入画布，主站导入整份画布 ZIP 需要管理员权限。私人创作画布没有对读者开放。实际创作按主站界面计费，主站独立记录练习进度。

[学习路径](http://127.0.0.1:1337/paths)按作品目标安排 18 节课、216 个步骤。读完课程、完成作品自检后可保存个人纪念卡。前台的跟读进度、收藏、改写的提示词与练习副本仅保留在当前浏览器。其他入口包括[创作案例](http://127.0.0.1:1337/cases)、[提示词库](http://127.0.0.1:1337/prompts)、[产品动态](http://127.0.0.1:1337/changelog)、[官方博客](http://127.0.0.1:1337/blog)、[帮助中心](http://127.0.0.1:1337/help)和[常见问题](http://127.0.0.1:1337/faq)。

### 试做一份设计交付

| 任务 | 体验方式 | 可以检查的结果 |
| --- | --- | --- |
| 从两张同名图片选定稿 | [打开节点导航](http://127.0.0.1:1337/academy/asset-library?drill=1&find=1) · [收藏里搜不到](http://127.0.0.1:1337/faq?topic=node-star-filter) | 搜「橱窗主图」，用宫格比较两张照片，确认落日图后把它带进跨画布练习。 |
| 保留现稿，找回上周的排版 | [练习另存旧稿](http://127.0.0.1:1337/academy/canvas-recovery) · [给店主看两版](http://127.0.0.1:1337/academy/canvas-recovery?drill=1&case=compare) | 对照原画布与历史副本，标出推荐稿并下载 1680 × 1260 PNG。 |
| 把定稿带到下一张画布 | [试着入库再取图](http://127.0.0.1:1337/academy/asset-library) · [做周末海报](http://127.0.0.1:1337/academy/asset-library?drill=1&poster=1) | 新节点里的照片和原版相同，提示词为空。试换本机门店照、校对小字，下载 1080 × 1440 PNG。 |
| 给拉花短片裁一张菜单封面 | [整理顶栏](http://127.0.0.1:1337/academy/course-whatsnew-toolbar-custom?drill=1&step=3) · [提取尾帧](http://127.0.0.1:1337/academy/course-whatsnew-toolbar-custom?drill=1&step=7) | 隐藏裁剪，在另一张图的更多菜单里找回它。给杯柄留出空间，下载横图和方图。 |
| 请客户一起看两款音箱广告 | 打开[客户看稿练习](http://127.0.0.1:1337/academy/client-review)，或从[客户留言原句](http://127.0.0.1:1337/academy/client-review?watch=guest&step=6&cue=60544)试做第 6 章 | 移出报价便签，模拟产生邀请，换到客户视角进场，轮流带看。给 B 版钉一条改稿意见，设计师回复后关闭分享，下载内部改稿单。 |
| 给香水广告选稿 | 先看[两款模型的样片](http://127.0.0.1:1337/cases/sample-basics-prompt-models)，进入[香水选稿台](http://127.0.0.1:1337/academy/course-basics-prompt-models?drill=1) | 用分隔线检查瓶肩和侧光，选主图，再选两份配套插画。下载内部选稿单与交付 ZIP，解压检查两份文件的差别。 |
| 检查灵感 Agent 的素材引用 | 先看[文字与引用的区别](http://127.0.0.1:1337/academy/course-whatsnew-agent-v2?watch=1&step=7&cue=54150)，打开[花展延展任务](http://127.0.0.1:1337/academy/course-whatsnew-agent-v2?drill=1) | 先检查草稿，切换手动确认，重新选择海报，下载发送前检查单。再判断失败、部分完成和已中止三种回执。 |
| 改一页音箱提案 | 从[音箱案例](http://127.0.0.1:1337/cases/sample-basics-inspire-agent)进入[提案工作台](http://127.0.0.1:1337/academy/course-basics-inspire-agent?drill=1) | 对比午后阅读和双人晚餐。改标题和布光，预演时按左右键换稿。导出所选版本的 1920 × 1080 PNG 和画布 ZIP。 |
| 用两张图拍一条咖啡开场 | [做首尾帧练习](http://127.0.0.1:1337/academy/course-basics-video-frames?drill=1)，再[验片与接下一镜](http://127.0.0.1:1337/academy/course-basics-video-frames?drill=1&step=12) | 比较杯口宽度，给后期一份五帧分镜单，从实际片尾导出下一镜练习包。 |
| 给广告配音 | 从[有声版案例](http://127.0.0.1:1337/cases/sample-basics-video-edit-audio)进入[短片配音台](http://127.0.0.1:1337/academy/course-basics-video-edit-audio?drill=1) | 去掉开场，人声入点 0.50 秒，钢琴音量 40%。试听收尾后导出 MP4、混音 WAV、示例字幕 SRT 和所选帧的 PNG。 |
| 给猫咖做一对橱窗海报 | [对齐前爪和窗闩](http://127.0.0.1:1337/cases/sample-basics-image-i2i) · [接图换光](http://127.0.0.1:1337/academy/course-basics-image-i2i?drill=1&step=14) · [交付两张竖图](http://127.0.0.1:1337/academy/course-basics-image-i2i?drill=1&step=17) | 切换主图、断开再接、复制参考，在编辑副本里统一改店名，下载 PNG、PSD 或可编辑画布 |
| 美术馆外景调色和印刷验收 | [两份需求](http://127.0.0.1:1337/cases/sample-design-color-hd) · [亲手调色](http://127.0.0.1:1337/academy/course-design-color-hd?drill=1&step=5) | 对照天空和门洞，带副本进编辑器，验印刷宽度和交付参数 |
| 给咖啡馆换掉早餐照里的水瓶 | 从[窗边早餐案例](http://127.0.0.1:1337/cases/sample-design-inpaint-refine)进入[魔棒练习](http://127.0.0.1:1337/academy/course-design-inpaint-refine?drill=1&step=5) | 分开圈瓶身和投影，在画板上标注，交付带检查记录的修图说明 |
| 给香水主图加可改的标题 | 从[晨光柑橘案例](http://127.0.0.1:1337/cases/sample-design-poster-layout)进入[排字和校对](http://127.0.0.1:1337/academy/course-design-poster-layout?drill=1&step=13) | 对照木盖和落款，校对错稿，套版到另一张产品照，交付可编辑的海报 |
| 让海报大字从音箱后面露出来 | 从[影棚音箱案例](http://127.0.0.1:1337/cases/sample-design-image-layers)进入[图文穿插练习](http://127.0.0.1:1337/academy/course-design-image-layers?drill=1&step=9) | 检查产品，移动大字，单独开关投影，试排后交 PNG、分层 PSD 或画布 ZIP |
| 从海报取出花朵 | 从[提取窗口录屏](http://127.0.0.1:1337/academy/course-whatsnew-layer-split?watch=1&step=5&cue=48867)进入[分层练习](http://127.0.0.1:1337/academy/course-whatsnew-layer-split?drill=1) | 选花朵、调成黑白，分别下载当前效果和原始素材。比较广告图和原稿，再做横竖两版邀请卡。 |
| 判断素材能否换底 | 对照[方格图和透明图](http://127.0.0.1:1337/cases/sample-whatsnew-transparent-png)，进[透明度检查](http://127.0.0.1:1337/academy/course-whatsnew-transparent-png?drill=1&inspect=1) | 试切换深浅底、点选像素看 Alpha，放大找白边。可以选择本机 PNG，检查图只留在当前页面。 |
| 花展海报延期 | 从[操作录屏](http://127.0.0.1:1337/academy/course-whatsnew-image-editor?watch=1&step=1)进[图片编辑练习](http://127.0.0.1:1337/learn/image-editor/) | 标题保持蓝色、花朵去色、展期改为 05.31。可以下载透明 PNG 和可编辑 PSD。 |
| 电商一图多用 | 在[DUSK 套图](http://127.0.0.1:1337/academy/dusk-product-series)里为方图、竖图和横幅分别取景 | 调一次文案，导出三份不同尺寸的成品和交付清单。可换本机图片，图片不会上传。 |
| 用草图沟通材质 | 看[台灯线稿与样片](http://127.0.0.1:1337/cases/sample-design-sketch-board)，从[第六章的参考缩略图](http://127.0.0.1:1337/academy/course-design-sketch-board?watch=1&step=6&cue=72758)进入练习 | 接出图片，手选 4:3，查看固定样片。逐处叠图检查，给下一版选材，再配上自己的画板批注，下载一页提案和交接包。 |
| 3D 台灯配色 | 从[主站演练录屏](http://127.0.0.1:1337/academy/course-whatsnew-3d-parts-recolor?watch=1&step=4)进入[双方案练习](http://127.0.0.1:1337/academy/course-whatsnew-3d-parts-recolor?drill=1) | 旋转台灯，展开五个零件，单独给两版外灯罩换色。合拢对比后下载 PNG 与两个可继续编辑的 GLB。 |
| 把音箱放进客厅 | 打开[多图分工练习](http://127.0.0.1:1337/academy/course-basics-multi-ref?drill=1) | 观察输入上限，调换顺序后重新选择主体和场景，再查看配套样片。接着用[音箱海报排版](http://127.0.0.1:1337/learn/image-editor/?project=speaker)改标题、调字号、隐藏副标题，导出 1280 × 960 成品。 |

这些练习只在本地处理。图片编辑练习使用主站编辑器的独立构建与系统字体，画布回传由本地任务记录模拟。录屏展示完整画布，独立练习的图层和字体有所简化。套图使用本地排版，多图练习使用预制样片。两者均不请求生成服务。

[编辑工作台](http://127.0.0.1:1337/admin/editorial?ideas=1)提供选题、课程缺口与稿件检查。公开模板配置反映内容供给。收藏汇总仅代表采样时的公开计数，不能推算实际使用量或去重人数。编辑新教程时选择关联课程，如果已有配套录屏且章节为空，可以「带入视频章节」，再逐章复核时间和互动步骤。在预览中点击章节可暂停并跳到对应画面，超过视频时长的章节会禁用并提示调整。上传自己的影片后请重新校对章节。

### 从一句讲解回到练习

首页点「搜索」或按 ⌘ K，输入「重新输入艾特符号」。开启「只搜字幕」可以查看每次出现的位置，也可以试试「音箱 保存到本标签页」。点击一句话会暂停在句首，并展开字幕、高亮跟练步骤。目前 18 门课的录屏有 216 章、673 句字幕。加上历史选稿、设计师看稿、客户看稿、截帧接镜、音箱排版、香水白底排版、早餐画板、美术馆调色、猫咖交付、工具栏裁图、第一张画布、数字资产和旧稿找回十三段实录，合计 316 章、873 句可搜索。跟练面板里的「看本步示范」只播放选中的一章。需要继续看时点「播放下一章」。

全站字幕检索使用构建时从学院本地 WebVTT 生成的索引，不读取 CMS 草稿。替换课程影片后原字幕不会跟到新片。重录后需重新构建。补做早期四节课程的字幕时可用 `node scripts/caption-lessons.mjs` 先核对实际音频，审阅后用 `--write` 生成正式文件。

### 第一次进设计空间

[一分钟实录](http://127.0.0.1:1337/academy/first-canvas?watch=1)从电脑端「我的空间」开始。点「试做这一章」能在本页模拟操作。也可以直接[新建第一张画布](http://127.0.0.1:1337/academy/first-canvas)，把随课橘猫图放好，再返回列表搜名字，点预览图重开。主练习只把画布名和当前步骤记在本机浏览器，能从「学习记录」接着做。跳到其他章节的副本和下列加练不覆盖主进度。

- [离开前看状态](http://127.0.0.1:1337/academy/first-canvas?drill=1&step=5)。点「模拟断线」看两个可能同时出现的状态。主站新画布只有名称、没有节点时也可能显示已保存。离开前先放内容，等同步完成，检查是否仍在重连、离线或提示失败。练习会拦住过早返回，主站未必提示。
- [文件夹里找不到画布](http://127.0.0.1:1337/academy/first-canvas?drill=1&folder=1)。从「门店」进入文件夹后，清空原来的搜索词，再找「晚霞」。
- [三张同名稿](http://127.0.0.1:1337/academy/first-canvas?drill=1&twins=1)。打开缩略图，找到拉花已经完成的版本。回列表改名，再搜「爱心拉花」。
- [一次拖入两张](http://127.0.0.1:1337/academy/first-canvas?drill=1&pair=1)。整理错开的两张图，全选后下载 ZIP。压缩包里有两张 JPG，布局和连线仍在画布。

录屏使用本机主站界面、虚构账号和模拟服务。课堂用随课图代替系统选文件，连接、保存、查找均在本页演示，不能据此验证真实云端持久化。录制需要相邻主站项目、Chrome、Node 24、macOS 中文系统语音和 FFmpeg。用 `node scripts/record-welcome.mjs --check` 复测，不加参数暂存视频，审阅后加 `--install` 安装。构建前台后可运行 `node --test tests/welcome.test.mjs tests/welcome.ui.mjs`，浏览器测试依赖本机服务。

后台在教程学院使用标识 `first-canvas`。主站课程路径和章节跟练编号留空。六章实录使用本机视频，时间一致时可自定义章节标题。上传新片会使用新视频和文章章节，原字幕和分章跟练入口会隐藏。帮助或 FAQ 正文可用课堂链接，发布后仅保留正文中实际链接的练习和实录。

### 把定稿带到下一张画布

[先找出落日版](http://127.0.0.1:1337/academy/asset-library?drill=1&find=1)。两张都叫「橱窗主图」。在节点导航的列表里读提示词，切宫格看木窗和树叶。打开「收藏」筛选并输入「暖光」，试试为什么明明收藏过却没有结果。保留搜索词，切回「全部」后选中落日版。刚才的星标只是这张画布上的标记，主站协作者也可能看到。接下来可以看入库实录，或用课堂副本继续取图。收藏和找图状态只在当前页面保留。

[记得提示词](http://127.0.0.1:1337/faq?topic=find-node)时，搜连续的几个字。列表按节点名或预览文字匹配。文本节点有提示词时先显示提示词，留空时才用正文。可以对照[同名定稿](http://127.0.0.1:1337/help?topic=node-twins)和[找不到文本](http://127.0.0.1:1337/faq?topic=node-text)。练习用六个虚构节点，手机上也可模拟电脑端宫格。实际电脑端跳转后会在当前缩放级别居中并选中节点。

[看 55 秒实录](http://127.0.0.1:1337/academy/asset-library?watch=1)时点「试做这一章」进入对应操作，也可以直接[从定稿画布开始](http://127.0.0.1:1337/academy/asset-library)。右键点落日版橘猫，选「加入数字资产」，核对个人库，新建「木窗定稿」文件夹。确认同步后从设计空间进入海报画布，在左侧数字资产里找到同一目录。拖到文案旁边，或展开大面板，点图片上的加号。主练习的步骤和文件夹名由本机浏览器记住，从学院「学习记录」继续。章节副本只在本页有效。

- [分清三个收藏入口](http://127.0.0.1:1337/faq?topic=asset-star)。收藏节点用于定位。照片星标对应「收藏」文件夹。自己选目录要用「加入数字资产」。取回的图片节点需要重新检查提示词、模型、历史与连线。
- [保留主图，拿走旧稿](http://127.0.0.1:1337/academy/asset-library?drill=1&past=1)。右键选「历史版本」，直接在午后缩略图上右键入库，再取到新画布。也可以对照[历史素材和数字资产](http://127.0.0.1:1337/faq?topic=asset-history)或[检查名称和筛选条件](http://127.0.0.1:1337/help?topic=asset-search)。
- [排一张海报](http://127.0.0.1:1337/academy/asset-library?drill=1&poster=1)。换纸色、改店名和邀请短句，调拱窗取景。可以选自己的静态 JPG 或 PNG，横向或纵向调整构图，点「放大校对」检查取景和文字。只在本页排版，不上传。单张上限 16 MiB、长边 8192 像素、总计 1600 万像素。刷新会重置本机照片、文字与排版，离开前请下载 PNG。

录屏用本机主站普通电脑界面、虚构的个人库和随课照片。账号与读写服务均在本机模拟。海报排版是学院里的附加练习。实际团队资产权限、持久化与媒体可用性需要在相应环境另行确认。

在编辑器里用教程学院的 `asset-library` 稿件。主站课程、视频和外链留空可带入本机六章和字幕，章节里的跟练步骤留空。替换视频请同时更新章节，新视频不沿用本机字幕或分章动作。用 `node scripts/record-library-studio.mjs --check` 核验操作，不带参数暂存录屏，复核后加 `--install` 安装。依赖相邻主站项目、Chrome、Node 24、macOS 中文语音和 FFmpeg。构建前台、运行本地 CMS 后，执行 `node --test tests/asset-library.*mjs` 检查取图、检索、章节、换图和导出。

### 保留现稿，找回上周的排版

猫咖店主要看上周的午后稿，但现在的落日稿也得留着。[看 59 秒实录](http://127.0.0.1:1337/academy/canvas-recovery?watch=1)或[从画布开始](http://127.0.0.1:1337/academy/canvas-recovery)。点「版本历史」，依次展开「2 天前」与「12/12 15:30」。找 3 个节点和 1 条连线的布局。**「恢复此版本」会覆盖当前画布**。要保留两套设计，选「恢复到新画布」，核对历史副本的标题、文案和主图。回到「我的空间」，再打开落日封面的原稿检查一次。

- [两行记录切换太快](http://127.0.0.1:1337/academy/canvas-recovery?drill=1&case=late)。在本机延迟详情响应时，前一行的数字可能出现在后一行。收起再单独展开目标时间点，等数量稳定。详情空白或一直变化时先停下。
- [遇到协作提示](http://127.0.0.1:1337/academy/canvas-recovery?drill=1&case=busy)。先和协作者核对。只为比较设计时，另存一张画布即可。
- [只少了一个节点](http://127.0.0.1:1337/academy/canvas-recovery?drill=1&case=node)。从「历史素材 → 回收站」预览两版，下载午后 JPG。放回节点时，主图仍是落日版。用「+参考 → 在画布上选择」补接白窗参考，检查连线和输入框。
- [整张画布都不见了](http://127.0.0.1:1337/academy/canvas-recovery?drill=1&case=canvas)。在电脑端进入原工作区，点「全部画布 → 垃圾箱」，按缩略图和名称确认。恢复后从「垃圾箱」返回画布。列表没更新时，刷新并检查文件夹与原来的搜索词。
- [做一张两版对照图](http://127.0.0.1:1337/academy/canvas-recovery?drill=1&case=compare)。可并排看稿，也可以标出推荐稿、改一句理由，再下载 1680 × 1260 PNG。主练习进度保存在本机浏览器，章节试做、找回演练与对照图文字不写入主进度。

历史保留的时间点有限，关键节点还要另存。录屏使用本机主站电脑界面和虚构设计，账号、画布、协作响应与写入都在本机模拟。对照图是课堂附加练习。没有验证真实多人协作、服务器保留期限或跨设备恢复。

编辑「教程学院」的 `canvas-recovery` 稿件时，主站课程、视频和外链留空，采用本机六章和字幕。每章只填标题与秒数，替换视频需同步修改章节，新视频不沿用本机字幕和分章练习。后台会提示复核两种恢复按钮、历史留存和连线恢复的说法。运行 `node scripts/record-recovery-studio.mjs --check` 验证本机操作，不带参数暂存录屏，审阅后加 `--install` 安装并复核章名与时间。依赖同上。

### 精简图片工具栏，给咖啡馆裁一张封面

[看七章主课](http://127.0.0.1:1337/academy/course-whatsnew-toolbar-custom?watch=1&step=3)练习认图、调整按钮与恢复默认。[看普通画布实录](http://127.0.0.1:1337/academy/course-whatsnew-toolbar-custom?drill=1&barfilm=1&chapter=4)看猫咖为什么从编辑器下载到方图、从原节点拿到横图。两段都用隔离的本机画布和预置素材。主课以录屏笔记替换了原练习里关于账号同步的旧说法。

1. 在[台灯图上精简顶栏](http://127.0.0.1:1337/academy/course-whatsnew-toolbar-custom?drill=1&step=3)，点三个点，选「自定义工具栏」。只保留「图片编辑」，回到更多菜单，检查裁剪去了哪里。点「换张图」确认落日照片沿用了同一套工具。也可以[按三种岗位搭配](http://127.0.0.1:1337/academy/course-whatsnew-toolbar-custom?drill=1&step=5)。
2. 点[接图片](http://127.0.0.1:1337/academy/course-whatsnew-toolbar-custom?drill=1&step=6)，从上传照片右侧加号接出新图片。看参考缩略图，试着写一句指令。本页不会发送指令，也不执行高清、分层等生成操作。
3. 打开[菜单封面练习](http://127.0.0.1:1337/academy/course-whatsnew-toolbar-custom?drill=1&step=7)，点「提取帧 → 提取到画布」。浏览器用主站的提取逻辑读取本机短片，解码失败可选预存尾帧。找回「裁剪」，横向拖动方框或按方向键。左边距调到 410 像素即可让杯口居中。下载横图 1280 × 720、方图 720 × 720，再回到自定义面板恢复默认。
4. [找不到工具](http://127.0.0.1:1337/faq?topic=toolbar-missing)时先看当前节点。普通画布只有带内容的图片才有这组勾选项。小窗口中若[看不全菜单](http://127.0.0.1:1337/faq?topic=toolbar-window)，按 Esc 收起，加高窗口再试。换浏览器、换设备或[存储受限](http://127.0.0.1:1337/faq?topic=toolbar-storage)时要重新核对。课堂状态只在当前页面，主站偏好需在电脑画布里设置。

后台「发布前检查」和 `npm run review:content` 会提示编辑复核两类已知旧说法，涉及顶栏跨设备同步和在非图片节点自定义。检查只覆盖可见标题、摘要、正文中部分常见措辞，不阻止保存，也不能代替人工复核。

- 复测可运行 `node scripts/record-toolbar.mjs --check`、`node scripts/record-toolbar-studio.mjs --check`，依赖相邻主站项目、Chrome 及本机录制工具。重录主课先用 `--stage`，普通画布实录先不带参数，审阅后分别用 `--install` 安装。
- `npm run sync:lessons` 保留工具栏课已勘误的七段本机配音。文案改动后，用 `node scripts/narrate-petal.mjs --toolbar --install` 生成配音并重新同步课程。构建后用 `node --test tests/toolbar.test.mjs tests/toolbar.ui.mjs` 检查字幕、练习、成品和练习包，UI 测试需本机服务在运行。

### 第一张图，从午后橘猫到落日橱窗

猫咖要两张店内宣传图。两次都用文字起稿，姿势可能完全不同。店主一旦选中了木窗午后那张，就把它接到新节点。普通画布实测用本机模拟任务，主课用固定样片。这里可以实际改写、接图演练、排版、编辑、下载。

1. 从[猫咖第一课](http://127.0.0.1:1337/academy/course-basics-image-i2i)开始，拖分隔线，检查前爪、窗闩和毯边。点「从第一张图开始」，建立图片节点，写短句，补写机位和光线。到[第 12 步](http://127.0.0.1:1337/academy/course-basics-image-i2i?drill=1&step=12)把两份试稿叠起来。展开「等图时先写下一稿」，分别试等图时改、出图后改，核对提交与历史。
2. 先看[普通画布实录第 5 章](http://127.0.0.1:1337/academy/course-basics-image-i2i?drill=1&catfilm=1&chapter=5)，关掉实录，点「接出图片」。插入 @image1 再点「断开此输入」。字还在，图没了。点「+参考」再连回木窗。两张参考图断开重连的顺序练习在下面。
3. [回放落日](http://127.0.0.1:1337/academy/course-basics-image-i2i?drill=1&step=15)。换上游主图，观察「上次用图」和「下次输入」。试「复制木窗并改接副本」，再把原节点换成白窗。查看[第 16 章](http://127.0.0.1:1337/academy/course-basics-image-i2i?watch=1&step=16)演示的上游对比。需要保留历史依据时请另存当时的参考和指令。
4. [排两张橱窗图](http://127.0.0.1:1337/academy/course-basics-image-i2i?drill=1&step=17)。用「放大局部」找出被裁掉的窗闩，改回「完整照片」。选一个时段编辑副本，改店名为木窗猫咖，锁定照片，隐藏期号。点「保存修改」，回课堂后取回同一时段的校对。两张会同步这三项。字体、位置和调色等自由改动请先在编辑器单独下载。
5. 交成图用「当前 PNG」。PSD 保留六个文字层，照片只有取景范围内的部分，形状转成像素，打开后需重新锁定照片。保留完整底片、取景、照片锁定和两张排版稿用「双稿画布 ZIP」。页面底部另有从头练习的起步包。双稿包不含改写的指令，店名会写入画布。

「创作入门」的卡片可以直接练习或看教学。「学习记录」可以回到上次看的录屏章节。按章节配套的课堂另有「练习这一步」。这两个入口按步骤定位，不代表会保存所有未交稿的修改。

- 运行 `npm run sync:practice` 同步主站编辑器和海报渲染。用 `node scripts/record-cat.mjs --check` 核对主课，加 `--alternate` 核对改成白狗和雪夜后仍回放橘猫。普通画布用 `node scripts/record-cat-studio.mjs --check` 核对接图和批量下载。
- 主课把 `--check` 换成 `--stage`，普通画布去掉 `--check`，分别留片在 `.local/cat-walk`、`.local/cat-film`。审阅后可用 `--install` 重录安装。分步配音用 `node scripts/narrate-petal.mjs --cat --install`。录制需相邻主站检出、Node 24、Chrome、macOS 中文语音和 FFmpeg。
- 运行 `npm run build` 并重启本地 CMS。`node --test tests/cat*.mjs` 验证章节与搜索、课堂、两种尺寸的图片编辑和文件回读。`node scripts/capture-cat.mjs` 在 `.local/cat/` 留下浏览器截图、双稿包和下载样本。

### 给美术馆交一张官网照片和一张邀请函

1. [对照三张照片](http://127.0.0.1:1337/cases/sample-design-color-hd)。官网要保留阴天的质感，邀请函可以换成夕阳。三张都是 1280 × 960。看[第五章](http://127.0.0.1:1337/academy/course-design-color-hd?watch=1&step=5)，再看[普通编辑器的曲线演示](http://127.0.0.1:1337/academy/course-design-color-hd?drill=1&gradefilm=1&chapter=4)。随课换光和高清演练使用固定素材。
2. [亲手调色](http://127.0.0.1:1337/academy/course-design-color-hd?drill=1&step=5)。试「通透」，看天和门洞丢了多少层次。选「第一稿」再点「记住这稿」，换「第二稿」，拖动对比线看门框外的光晕。导出的对照图仅供看稿。
3. 选「第二稿」再点「带这稿去编辑」。进「局部涂抹」，显示涂抹范围，亮度从 9 改到 7。点「完成」后下载一份 PNG，再点「保存修改」。回课堂点「取回编辑稿」和「检查交付」。取回支持整张调色和局部笔迹，请保留原尺寸和单张底图。
4. [检查旧版](http://127.0.0.1:1337/academy/course-design-color-hd?drill=1&step=11)。在主站本机版本 4bd4c6c0，从历史缩略图直接复制或分支，封面和重新进入编辑时的色温可能不同。先复制整个节点，在副本上将旧版设为主图，再打开调色核对。
5. [验印刷尺寸](http://127.0.0.1:1337/academy/course-design-color-hd?drill=1&step=13)。300 ppi 下，宽 100 mm 至少需要 1182 像素，宽 210 mm 则需 2481 像素。可在本页选本地 PNG 验宽度。交成图用「调色 PNG」，保留笔迹、参数和原片用「画布 ZIP」。页面底部的练习包另含夕阳样片和起步节点。

本地复测使用相邻主站项目、本机 Chrome、Node 24。录制需要 macOS 中文语音与 FFmpeg。

- 运行 `npm run sync:practice`。用 `node scripts/record-color-hd.mjs --check` 核对 14 章，加 `--alternate` 验证改为雪景仍回放夕阳。用 `node scripts/record-facade-studio.mjs --check` 核对普通编辑器。
- 主课把 `--check` 换为 `--stage`，普通编辑器去掉 `--check`，分别预录到 `.local/facade-walk` 和 `.local/facade-film`。审阅后分别用 `--install` 重录，分步语音用 `node scripts/narrate-petal.mjs --facade --install`。运行 `npm run build` 并重启本地 CMS。
- 运行 `node --test tests/facade*.mjs`、`node scripts/capture-facade.mjs` 和 `node scripts/check-facade-editor.mjs`。最后一项在三个模拟触屏尺寸核对局部调色、回课和两次导出是否逐字节一致。

### 把窗边早餐里的水瓶换成白色郁金香

1. 在[案例](http://127.0.0.1:1337/cases/sample-design-inpaint-refine)对照原片和样片。沿着瓶底往右下看。水瓶的长影和反光一直延伸到画面边缘。还要看左边的拉花，它也可能跟着变。
2. 看[第五章](http://127.0.0.1:1337/academy/course-design-inpaint-refine?watch=1&step=5)，再[自己点一次瓶盖](http://127.0.0.1:1337/academy/course-design-inpaint-refine?drill=1&step=5)。用魔棒选「容差 18」和「点瓶盖同一处」，点「撤销一笔」，再用「容差 6」点同一处。调容差只影响下一笔。
3. 清空范围后点「框住瓶身」，切到「试拼」，找出右下方留下的亮斑。点「补上长影」对比。课堂按黑白范围直接拼合两张照片，边缘没有羽化。修改描述不会生成新照片。
4. [看画板实录](http://127.0.0.1:1337/academy/course-design-inpaint-refine?drill=1&boardfilm=1&chapter=7)或从「写指令」选「分色标注」，点「带说明去画板」。只带入文字。在原片上选「改选中区域」，红色矩形框住瓶身，蓝色套索沿长影落点，点回起点收口。触屏可横滑工具栏。普通画板导出的彩色轮廓提示修改位置，圈外仍可能改变。
5. 点「检查输入」，先下载标注 PNG，再点「带检查结果回课堂」。在[验收](http://127.0.0.1:1337/academy/course-design-inpaint-refine?drill=1&step=12)处选择刚下载的 1280 × 960 PNG，点「交接包 ZIP」。个人标注只在本页打开，刷新后需重新选择。交接包把标注示例和个人稿分开。有课堂圈选才附黑白范围和试拼图。页面底部的「下载练习包」另提供从原片接出图片的起步画布。

使用相邻主站项目、本机 Chrome 和 Node 24 复测。录屏还需 macOS 中文语音和 FFmpeg。

- `npm run sync:board` 同步隔离画板和魔棒算法。主站练习用 `node scripts/record-inpaint.mjs --check` 核对 14 章，加 `--alternate` 检查改成鸢尾后仍回放白花样片。普通画板用 `node scripts/record-tulip-board.mjs --check` 核对红框和蓝色套索。
- 主课把 `--check` 换为 `--stage`，画板去掉 `--check`，分别预录到 `.local/tulip-walk` 和 `.local/tulip-film`。审阅后分别用 `--install` 重录到学院。分步听讲使用 `node scripts/narrate-petal.mjs --tulip --install`。运行 `npm run build`，重启本地 CMS。
- `node --test tests/tulip*.mjs` 检查视频、跟练和导出。用 `node scripts/check-tulip-board.mjs` 在桌面和手机横竖屏实画、下载、再附回课堂。用 `node scripts/capture-tulip.mjs` 查看桌面和窄屏截图，输出均在 `.local/tulip`。

### 给「晨光柑橘」排一版香水海报

1. 在[案例](http://127.0.0.1:1337/cases/sample-design-poster-layout)点「核对样片」。原片的木盖上方只留了一成画高，标题带却占了三成。拖动分隔线，先检查木盖，再读水面上的容量。换到暖纸左栏和深棕右栏，对比小图里的阅读顺序。
2. 从[第七章接出图片](http://127.0.0.1:1337/academy/course-design-poster-layout?watch=1&step=7)，再点「试做这一章」。选干净底图，试着把标题挪到左边。跟练回放固定样片，即使改词也不会得到新图。样片里的字已经和照片合在一起。需要交可改文字时，用干净底图排字。
3. 在[白底实录](http://127.0.0.1:1337/academy/course-design-poster-layout?drill=1&typefilm=1)看「保存为新稿」和「设为主图」。回到[排字练习](http://127.0.0.1:1337/academy/course-design-poster-layout?drill=1&step=13)，点「试改错稿」，把标题和容量分别改回「晨光柑橘」和「50ml EDP」。锁定落款，选「复用」存为模板，再套到浅色底图。课堂是同尺寸换底，主站套用模板会向当前画面添加元素。跨尺寸请复核字号和换行。
4. [体验两批 AI 排版方案](http://127.0.0.1:1337/academy/course-design-poster-layout?drill=1&step=12&batch=1)。先选「本批原稿」，再点「上一批」，然后再选一次「本批原稿」。第二批从暖纸稿开始，第一批从干净照片开始。试一次取消、确认和撤销。演练使用手工设计的两批方案，不会改动你的课堂作品或调用模型。
5. 「保留一版」在当前标签页保存最近六版。预览旧稿需要点「恢复这一版」才生效。「带这版去编辑」在本机[图片编辑器](http://127.0.0.1:1337/learn/image-editor/?project=citrus)另存副本。课堂只接收任务进度，修改过的副本要在编辑器下载。
6. 「检查交付」可导出课堂当前稿的 PNG、分层 PSD、画布 ZIP 和 TXT 校对单。PSD 的四组文字可编辑，请复查字体、换行和图层锁。底部课程练习包另含从原始照片接出图片的起步画布和独立的暖纸排版稿。导入 ZIP 需要管理员权限，课堂试排无需导入。

复测使用本机 Chrome、Node 24 和可信的相邻主站项目。录屏还需 macOS 中文系统语音与 FFmpeg。

- 运行 `npm run sync:practice` 更新练习编辑器和合成模块。`node scripts/render-speaker-posters.mjs --citrus` 在 `.local/citrus/posters` 离线重绘三份海报并检查瓶身区域。可加 `--install` 更新示例。
- `node scripts/check-citrus-history.mjs` 在隔离主站窗口里重做两批排版，核对锁定、跨批切换、撤销、保存重开和三张实际导出的 PNG。加 `--retry` 模拟第二批视觉自检失败。排版与自检响应均来自本机预设。截图和缩小标题的原始导出保存在 `.local/citrus/history-check`。
- `node scripts/record-poster-layout.mjs --check` 核对 16 步主课，另加 `--alternate` 复查改词时的固定样片。换用 `--stage` 暂存录像。`node scripts/record-citrus-type.mjs` 暂存九章白底排版实录，支持 `--check`。两支录制脚本都可用 `--install` 更新影片。`node scripts/narrate-petal.mjs --citrus --install` 更新分步语音。构建并启动后用 `node --test tests/citrus*.mjs` 和 `node scripts/capture-citrus.mjs` 检查桌面与手机的排版、回执和下载。

### 给影棚音箱排一版广告

1. 从[初稿与成稿](http://127.0.0.1:1337/cases/sample-design-image-layers)切到「对照产品」，看客厅版与影棚版的顶盖和四排网孔。主站演练从主图接出一张平面图，回放预置结果。改提示词仍会看到同一张样片。
2. [看第 5 章的分层菜单](http://127.0.0.1:1337/academy/course-design-image-layers?watch=1&step=5)。主站跟练里的「一键分层」可能调出花展稿。本次看过菜单就取消，从原图右侧接出图片。在[自定义框选练习](http://127.0.0.1:1337/academy/course-design-image-layers?drill=1&step=11)里拖出音箱范围，练习保留区域标记，不会发起拆分。主站跟练结束后，普通画布上的生成或拆分需重新核对报价。
3. [进入图文穿插练习](http://127.0.0.1:1337/academy/course-design-image-layers?drill=1&step=9)。把「背景大字」下移一层，切换投影，试换底色检查轮廓。主标题换成「听见层次」，锁定音箱。手工描出的音箱、估算的展台和投影仅作练习。产品外观要用经核准的原图确认。
4. [看普通画布编辑实录](http://127.0.0.1:1337/academy/course-design-image-layers?drill=1&studio=1)或[打开本机图片编辑器](http://127.0.0.1:1337/learn/image-editor/?project=depth)。本页试排保留在当前标签页。「带这版去编辑」会在浏览器里另存一份，之后两边各自保留修改。返回课堂可以看到编辑器的三项任务进度。下载前先确认正在看哪一稿。
5. 「检查交付」里的 PNG、PSD 和画布 ZIP 跟随当前试排。没有试排时会显示课堂成稿示例。底部「下载练习包」始终提供从客厅主图起步的练习和独立的分层初稿。导入整包需要管理员权限，保留压缩包里的素材路径。用电脑端可编辑的画布双击图片继续排版。PSD 包含隐藏图层，换设备要复核文字和字体。

素材与复测使用本机 Chrome、Node 24 和相邻的可信主站检出。录制另需 macOS 中文系统配音与 FFmpeg。

- `node scripts/prepare-speaker-layers.mjs` 先在 `.local/layers-masks` 生成四张 PNG。核对后可加 `--install`。运行 `npm run sync:practice` 同步图片编辑器、课堂合成模块和分层文档。`node scripts/render-speaker-posters.mjs` 离线复现两张 1280 × 960 图，检查顶盖上的绿字面积。确认后加 `--install` 替换示例。
- `node scripts/record-image-layers.mjs --stage` 暂存 13 章跟练录屏，去掉参数更新课程影片。`node scripts/record-depth-poster.mjs` 暂存 8 章编辑实录，确认后加 `--install`。两者可先用 `--check` 只核对操作。`node scripts/narrate-petal.mjs --depth --install` 更新逐步语音。重新构建和启动后，运行 `node --test tests/depth*.mjs` 和 `node scripts/capture-depth.mjs`，在 `.local/depth` 检查两种宽度下的画面与下载文件。

### 把咖啡馆开场接到下一镜

1. 在[晨光咖啡案例](http://127.0.0.1:1337/cases/sample-basics-video-frames)下载首尾两张参考图和 5 秒无声样片。点「五帧对照」，把滑块拖过杯口。用[第七章演示](http://127.0.0.1:1337/academy/course-basics-video-frames?watch=1&step=7)看第二张图怎样接到同一个节点。
2. 在[接线练习](http://127.0.0.1:1337/academy/course-basics-video-frames?drill=1&step=6)点「试试接反」。先断开特写，再接回来。展开「为什么我的尾帧没有生效？」，试着加第三张图、接参考音频或切换模型。恢复到 Seedance 2.5，只留广角与特写，写一次推近。选择横向 16:9、720p、5 秒和无声。查看的是固定样片，练习不会请求模型。
3. 用[五帧对照](http://127.0.0.1:1337/academy/course-basics-video-frames?drill=1&step=12)看杯口占画宽的比例从约 15% 增到 31%。点开「导出五帧运镜分镜单」，写一句给后期的备注。分镜单 PNG 为 2400 × 1600，审片包另含五张 1280 × 720 静帧和文字说明。只取自课程样片。
4. 看[普通画布提取尾帧](http://127.0.0.1:1337/academy/course-basics-video-frames?drill=1&extract=1&chapter=5&cue=36240)，回到[提帧台](http://127.0.0.1:1337/academy/course-basics-video-frames?drill=1&step=15)亲自取图。样片每秒 24 帧，共 121 帧。最后一帧从第 5 秒开始，主站标出的 5.041 秒落在这一帧内。慢推没有明显切换，自动关键帧可能找不到图。要做封面就手动截帧，试试第 61 帧。
5. 下载单张 PNG 或 JPG，或写好下一镜说明，下载下一镜练习包。手动把定格图拖进主站画布后要另设参数。管理员整包导入会带上 5 秒、无声预设。横向 16:9 和竖向 9:16 另带相应的 720p 设置，其他比例请自行选择。只有这一张静帧接入新视频，原片、音频和原始文件名不打包。导入后仍需手动核对设置、报价与使用权。
6. 提帧台也可以选浏览器能解码的本机 MP4 或 WebM。上限 16 MiB、60 秒、长边 4096 像素和 900 万像素。前后按钮每次移动 0.1 秒。文件只在当前页面解码，不上传。看这一章再返回会保留当前定格与说明，换阶段或刷新前请下载。

重录使用相邻的可信主站检出、主站依赖、Chrome、macOS 中文系统配音与 FFmpeg。以下命令在 CMS 根目录执行。主站界面跑在隔离环境中，练习回放使用内置素材。

- `npm run sync:frames` 同步主站浏览器解码逻辑，限制为课程样片与本页对象地址。`node scripts/check-coffee-frames.mjs` 检查 121 个显示时刻和五张审片图，抽取副本写到 `.local/frames/resampled/`。样片变化时还需重新量杯口、核对裁切与讲解。
- `node scripts/record-video-frames.mjs --check` 验证主课，`--stage` 仅写本地审片副本，不带参数重录到课程目录。`node scripts/record-frame-handoff.mjs --check` 验证补充演示，不带参数仅写本地，`--install` 才重录到前台。
- `node scripts/narrate-petal.mjs --frames --install` 更新 15 段跟练配音。执行 `npm run build` 并启动本机服务后，用 `node scripts/capture-frames.mjs` 在桌面与触摸仿真宽度试做并验收下载。

### 用画板把设计意见交给同事

1. [进台灯设计室](http://127.0.0.1:1337/academy/course-design-sketch-board?drill=1)。在「起稿」切换横竖画幅，观察中心裁切时丢掉的留白。自己画时打开[白纸画板](http://127.0.0.1:1337/learn/sketch-board/?sheet=blank)，先选比例。触屏工具栏可以滑动，确认「手指绘画」已开启。
2. 在「接图」里从草图右侧加号接出图片，填入示例，点「画质与比例」选择 4:3。试着断开参考，看看哪项设置没变。第 5 步出现的线稿和第 10 步出现的金色样片为课程预置，个人笔迹与文字不会重新生成样片。进入[结构对照](http://127.0.0.1:1337/academy/course-design-sketch-board?drill=1&step=11)，点五处编号，检查灯罩倾角、接头和底座。
3. 在[线稿画板](http://127.0.0.1:1337/learn/sketch-board/?sheet=trace)标出要改的位置。按回车或点回起点闭合套索，填写描述，再点「检查输入」。普通圈线不能保证圈外完全不变。要存平面图，点「加入画布」，关闭画板，到「本页作品」下载 PNG。临时笔迹只留在当前页，刷新前先下载。画板使用主站的绘图工具，本机独立运行，没有账号、上传、协作、生成和计费。
4. 进入[交付](http://127.0.0.1:1337/academy/course-design-sketch-board?drill=1&step=15)，选择刚下载的 PNG，也可以先用示例批注。批注仅在浏览器里处理，接受静态 PNG，最多 16 MiB、最长边 8192 像素、最多 1200 万像素。选入后，提案右上角会显示完整图纸。导出 1800 × 1200 提案或 ZIP。包内有提案、两份原件和打样说明，选入批注后多一张批注 PNG。当中标为 B 的材质仍待试样。

从可信的相邻主站检出目录更新绘图工具时，运行 `npm run sync:board -- ../tupu`。这一步只在构建时取主站组件，如源组件变化导致隔离规则无法应用会中止。日常预览无需主站进程。用 `node scripts/record-sketch-board.mjs --check` 核对课程，`--stage` 暂存在 `.local/sketch-film`，不带参数才替换课程录像。步骤配音用 `node scripts/narrate-petal.mjs --sketch --install` 生成，依赖本机中文声音与 FFmpeg。重建后运行 `node --test tests/sketch.*mjs`，用 `node scripts/capture-sketch.mjs` 生成桌面、窄屏截图和两套交接包到 `.local/sketch`。

### 用同一朵花做两种物料

- [一键分层](http://127.0.0.1:1337/academy/course-whatsnew-layer-split?drill=1)从一张海报开始。选自动拆分，点「花朵主体」和「提取选中素材」。本例「当前效果」保留调色，尺寸 554 × 692。「原始素材」为 1122 × 1402 的彩色花朵。点「添加到画布」后可以继续在本页练习。主站普通画布会用模型重绘并计费，拆出的元素与原画可能不同。
- [透明 PNG](http://127.0.0.1:1337/academy/course-whatsnew-transparent-png?drill=1)从提示词开始。取消场景描述，试试 JPG 切回 PNG 后重新打开透明背景。录屏采用 Seedream 5.5，格式切换练习以 Tupu Image 2.6 Flare 为例。在主站画板中检查是否使用支持透明的模型、选择「整张重画」且没有可见蒙版。
- 两节课用固定的花朵、分层稿和露台样片。演练中看到透明图，仍应另行确认实际生成时的开关。换色检查时，点图或按回车取样，方向键逐像素移动，0 复位。自选静态 PNG 最多 16 MiB，单边最多 8192 像素，面积最多 1200 万像素。浏览器按 8 位 Alpha 统计，不上传、不存进进度。更换素材或刷新会清空本次检查。
- [邀请卡排版](http://127.0.0.1:1337/academy/course-whatsnew-layer-split?drill=1&step=9)沿用练习花朵。可改标题、日期、地点、花朵大小和前后遮挡，拖动花朵调整左右位置。排版会延伸花茎到纸边。成品 PNG 有底色，另可下载透明素材。PSD 包含六个独立像素图层，文字已栅格化。主站交付 PSD 时另看[隐藏元素与原图对照](http://127.0.0.1:1337/faq?topic=hidden-psd)。
- 本机 Chrome 下运行 `node scripts/capture-petal.mjs` 会实测两种屏宽、核对素材读取和下载，输出到 `.local/petal`。加 `--sample` 可更新默认竖版邀请卡示例。运行 `node scripts/record-layer-split.mjs --check`、`node scripts/record-transparent.mjs --check` 可复走隔离画布演练。用 `--stage` 代替 `--check` 录制候选片，复核每章起点与字幕后再更新正式文件。改动练习步骤文字后可在 macOS 安装 Tingting 声音及 ffmpeg 的环境运行 `node scripts/narrate-petal.mjs`，加 `--install` 才更新十九段跟练讲解。

### 客户看稿与批注

- [设计师实录](http://127.0.0.1:1337/academy/client-review?watch=host&step=4)和[客户实录](http://127.0.0.1:1337/academy/client-review?watch=guest)各有 8 章。点「试做这一章」从相应的场景开始，再点「回到原练习」恢复自己的会场。普通回看可以直接继续刚才的演练。
- 先看谁在演示。设计师先在场，客户进来时可能已经自动带看。显示「演示中」时再点会结束带看。设计师第 4 章的跟练另外演示客户先到的情形。第 6 章可以申请、拒绝和交接，申请有效期间满 10 秒会自动同意。
- 在[帮助中心](http://127.0.0.1:1337/help?topic=review-comments)核对图钉与内部留言的区别。在[续期答疑](http://127.0.0.1:1337/faq?topic=review-renew)核对两处复制操作。模拟中可快进六小时、模拟到期和重新开启。收齐一轮文字意见和回复后，可下载 1920 × 1350 的内部改稿单。
- 两段录屏使用本机主站前端、虚构角色和模拟连接。学院的双角色练习简化了工具位置、手势和角色数量，只保留一枚喜爱标签、一条文字反馈和一条回复。不会接通真实用户、写入剪贴板、产生真实分享或发布任何留言。刷新清空会场，请勿输入真实客户资料。
- Strapi 中选择「教程学院」，使用固定路径名 `client-review`，留空主站课程路径。预置章节以设计师录屏计时，文章里的主站跟练步骤留空。可从编辑面板试做并分别试播。另选视频时，请重新核对章节与字幕。
- 相邻主站检出可用时，可执行 `node scripts/record-review-host.mjs --check` 和 `node scripts/record-review-guest.mjs --check` 复查流程。改用 `--stage` 输出本机审阅稿，所需工具同选稿实录。更新录屏后重建，注意核对后台章节时间。在本机服务启动后执行 `node scripts/capture-review.mjs` 检查桌面、窄屏与导出，或执行 `node --test tests/review*.mjs` 单跑验收。

### 香水选稿与交付

- [主课第 5 步](http://127.0.0.1:1337/academy/course-basics-prompt-models?watch=1&step=5)演示切换候选图。进入选稿台后可并排同步放大、拖动、按 0 复位，或叠加看差异。先单看 C，再并排看 A 和 B。打开[相册实录第 5 章](http://127.0.0.1:1337/academy/course-basics-prompt-models?drill=1&gallery=1&chapter=5)，检查相册顶部下载的是哪一版。
- 「商品页上新」要正面照片、透明 PNG 与矢量 SVG。「侧光广告」要侧面照片、SVG 与循环 GIF。看原件时可换底色检查透明边缘。插画是三份独立的教学素材。内部选稿单为 1920 × 1200，含两张样片和意见。交付 ZIP 只含所选的一张照片、两份插画与文件清单。
- 演练使用主站教学样片，不会触发生成。示例选稿与意见保存在本机浏览器，可在「验收交付」清空。选择「比较自己的图片」能用两张静态 PNG 或 JPEG 单独对照、选择并取回原件。自带图片只留在当前页面，不上传，不写入选稿单或示例 ZIP。原始文件可能保留拍摄地点等信息。
- 在相邻主站检出可用时，执行 `node scripts/record-perfume.mjs --check` 和 `node scripts/record-selection.mjs --check` 复核主课与相册实录。改为 `--stage` 录制本机审阅稿，需 Chrome、FFmpeg，后者还需 macOS 中文语音。课程和相册实录各自保留同名的 MP4、JPG、JSON、WebVTT。
- 更换五份示例原件时请复核 `reader/proof.ts` 的尺寸、格式、文件长度与 SHA-256。换片后运行 `npm run build:reader`。本机服务启动后用 `node scripts/capture-selection.mjs` 检查导出物与移动布局，带 `--sample` 会更新案例选稿单。单跑验收可用 `node --test tests/proof.test.mjs tests/proof.ui.mjs tests/own-pair.ui.mjs`。

### 灵感 Agent 练习范围

两门课使用本机隔离的主站教学画布。素材、模型档位和回执为练习数据，不发送真实的 Agent 请求。主站日常使用时需单独选择「手动确认」。对话仍可能计费，已执行的修改也不会因停止而撤销。花展任务可用 @ 加方向键和回车选图，草稿按关键词检查。复用指令时回到画布重新选图，粘贴文本不会绑定节点。

第六课预制文案匹配「晚餐」，布光另匹配「餐厅」「餐桌」。学院提案工作台会检查提示词、插件名和文案长度。每张场景图都是演练样稿，预演只在当前浏览器显示。ZIP 里有三张图和三个文本节点，普通用户解压可取用图片和文字，管理员可直接导入原压缩包。插件提示词以文本保存，不会保存、运行或发布插件。

执行 `node scripts/record-agent-reference.mjs --check` 和 `node scripts/record-agent.mjs --check` 可复验主站演练，后者可加 `--dinner` 或 `--edge`。用 `--stage` 替代 `--check` 在本地暂存录屏，需相邻主站检出、Chrome、FFmpeg，花展引用课另用 macOS 系统朗读。运行 `node scripts/capture-pitch.mjs` 从学院导出本机提案与画布包，加 `--sample` 才更新三张公开示例封面。

### 五秒广告的画面与声音

[第 15 步录屏](http://127.0.0.1:1337/academy/course-basics-video-edit-audio?watch=1&step=15)可通过字幕搜到具体一句话，点击后视频暂停并切换到相应的跟练步骤。主站第五课用预置样片演示改视频和配音，合成与下载实际在浏览器进行。合成会替换原声。播放时打开声音，播完再继续，回到第 14 步前先保存。普通画布可提取帧和第一条音轨，改视频时请断开上游参考音频。

学院配音台另提供两种录音剪法和独立的钢琴音量控制。雨夜画面没有音轨，钢琴取自拉花短片。播放、混音和导出均在当前浏览器进行。本机录音限 15 秒、3 MB 以内的 MP3 或 WAV，不发送到服务器，刷新即释放。内置示例的参数会保存在当前浏览器。MP4 直接保留原画面，使用本机 AAC 编码器合成音轨，编码填充可能增加几十毫秒。浏览器不支持 AAC 编码时，可保存 WAV。字幕按示例录音制作，使用自己的录音时不提供字幕。

在本机服务运行时执行 `node scripts/capture-voice.mjs`，从配音台实际导出两条雨夜片、拉花片、音轨、字幕和封面到 `.local/voice-field/`。加 `--sample` 才会覆盖读者可见的有声样片。需要重录教学时参阅 `scripts/record-voice.mjs`，复核生成的字幕，放到同名录屏旁并保留 `.zh-CN.vtt` 后缀，再运行 `npm run build:reader`。自定义上传视频不会继承示例字幕。

### 3D 课程素材和交付限制

主站演练里的台灯是预制模型。演练改色只做预览，下载的是原 GLB，留图可用「截图当前视角」。普通可编辑画布关闭全屏会尝试保存，改色前先保留原件。STL 下载依赖节点附件，不会随 GLB 颜色变化。改色件不支持直接转 SketchUp 版。

学院练习直接读取五件模型，无需发起拆件请求。原文件的侧面朝向与法线相反，`npm run build:reader` 会生成独立的 `lamp-studio.glb`，仅校正反向三角面的顶点顺序，保留源文件、网格位置、零件及动画。改色与同角度导出都在浏览器完成。无 WebGL 时回退到相同网格的简化绘制，光照有差异。配色进度保存在本机。要更新示例提案和成品 GLB，先构建并启动本地服务，再运行 `node scripts/capture-lamp.mjs`。重新录屏使用 `FFMPEG=/path/to/ffmpeg node scripts/record-lamp.mjs`。

### 内容来源与下架

- 前台通过 `/reader-api/articles` 读取 Strapi 已发布文章，发布或撤回后刷新页面可见。教程按主站课程路径合并，案例和提示词优先显示同标识或同标题的已发布内容。草稿只能通过授权的后台预览查看。
- 同标识的帮助和 FAQ 发布后，前台使用已发布正文。若不想嵌入整堂课，可以在正文中明确链接本课的某一步、实录或对应画板。已内置的同标识问题会按这些链接回到课内答疑。移除链接或改成代码示例后，不会恢复旧的练习入口。显式关联的课程和相关文章仍按编辑设置显示。
- 主站公开课程快照及本机教学素材位于 `public/learn`。学习路径、案例与提示词、学院手记、动态及帮助示例分别在 `reader/Paths.tsx`、`reader/collections.ts`、`reader/Journal.tsx`、`reader/resources.ts` 中维护。这些示例可独立显示，撤回 CMS 文章不会移除内置示例。若要下架相应示例，需同步移除前台数据并重新构建。
- 咖啡课保留原 Strapi 已发布版本。本机读者页面只对旧版演示片使用配套的拉花视频、封面与章节映射，见 `reader/data.ts` 和 `reader/LessonFilm.tsx`。更换 CMS 视频后会使用新视频，章节需按新片填写。正式迁移前要把选定素材、章节和练习一并核对。

## 使用本机环境

打开[内容管理](http://127.0.0.1:1337/admin/content-manager/collection-types/api::article.article)。本机初始账号保存在 `~/.config/tupu-cms/admin.json`，请勿分享。修改密码后，使用本机管理员脚本前需同步更新该文件。Strapi 默认限制管理员登录频率，连续登录过多请等 5 分钟。

- 在「文章」选择产品动态、官方博客、教程学院、帮助中心、常见问题、创作案例或提示词库。可补充创作场景、难度、提示词。使用简短稳定的英文链接标识。发布时刻由 Strapi 的 `publishedAt` 记录。
- 在「教学视频」选择媒体库文件或上传视频，建议用浏览器能播放的 H.264 MP4，单文件上限 250 MiB。也可以填写 HTTPS 视频直链。两者都有时优先使用媒体库。
- 在右侧「互动课程」按课程名选择，自动填写名称和主站路径。课程名称可以改短。「开始练习」会前往主站，沿用主站的登录、电脑端跟练和互动课程权限。可选的示例画布只填写已公开画布的 `/preview/<id>` 路径。
- 在「视频章节」按秒填写起点、标题和可选的跟练步骤序号。右侧「发布前检查」会提示章节越界、关联路径异常或缺少的元数据。章节从第 1 步开始编号，第一章建议从第 0 秒开始。
- 使用配套录屏时，「发布前检查」会核对章节数量、开始时间和跟练步骤。出现差异时，可在「互动课程」对照相应片段。手改标题不影响核对，编辑器保留原表单。自定义视频请按新片复核。
- 保存草稿后点「打开预览」。预览只读，带签名的本机草稿网址 15 分钟后过期，刷新编辑器可重新获取。发布由人审核后在 Strapi 中操作。已发布版本的预览直接显示本机读者页面。后台发布不会自动上线到主站。
- 「分类」和「标签」由编辑维护。相关文章可以跨栏目选择。三个内容类型都开启了草稿和发布。

## 本机启动

已有数据库时只需启动 Docker 的 `tupu-pg` 容器，进入项目运行 `npm start`。修改代码后先运行 `npm run build`，开发时可用 `npm run develop`。保持同一时刻只有一个实例占用 1337。

使用 macOS 的 screen 后台运行时，可以用 `screen -ls` 查看会话，`screen -r tupu-cms-local` 进入，按 Ctrl+A 再按 D 退出并保留服务，或按 Ctrl+C 停止。电脑重启后如需后台重开，在项目根目录执行以下命令。

```sh
mkdir -p .local
screen -dmS tupu-cms-local /bin/zsh -c 'exec npm start >.local/server.log 2>&1'
```

## Codex 维护

在 Codex 中打开此项目，项目配置 `.codex/config.toml` 直接连接 [Strapi 原生 MCP](https://docs.strapi.io/cms/features/strapi-mcp-server)。在此目录运行 `codex mcp get tupu_cms` 可以检查设置。授权使用[项目级 MCP 配置](https://developers.openai.com/codex/config-reference/)中的本地请求头助手，凭据保存在 `~/.config/tupu-cms/mcp-token`。无需把密钥粘贴进对话。

可以对 Codex 说「用 tupu_cms 读取教程学院的草稿，给咖啡拉花教程补充一段检查手部动作的建议，保留视频和课程关联，只保存草稿」。

| 操作 | 权限 |
| --- | --- |
| 文章 | 读取、创建和修改草稿 |
| 分类、标签 | 只读 |
| 上传、删除、丢弃修改、发布、撤回 | 禁止通过此 MCP 令牌操作 |

修改前先 `get_article` 取最新内容。此版本 `update_article` 要带上 `title`、`section`、`slug`、`body` 四个必填字段和要改的字段。栏目键依次是 `updates`、`blog`、`academy`、`help`、`faq`、`cases`、`prompts`。未改的关联和媒体不要传空值。修改后再次回读核对。令牌、Codex 工具清单和服务端白名单共同限制操作。具有本机管理员凭据或 Docker 操作权限的终端仍是受信任的开发环境。

运行 `npm run review:content` 通过 MCP 只读核对稿件，生成 [.local/editorial-review.md](.local/editorial-review.md)，包含可点击的后台编辑链接。签名预览和报告都会提示正文中无法跳转的学院链接。按报告行号修改路径或章节参数后重新检查。旧版令牌升级字段时可执行 `node scripts/sync-token-fields.mjs`。需要演示草稿时，`node scripts/prepare-editorial.mjs` 按标题与链接标识跳过已有文章，只创建缺少的六篇样稿并回读，不会发布。

发布前也可以运行 `npm run review:practice`。需要本地服务、Chrome 和上面的只读检查条件。命令从正文里提取前台接受的练习链接，去重后用 375 和 1350 两个宽度逐一打开。只请求本机的访客页面，检查页面载入、超宽、录屏章名与实际起播时间。打开 [.local/practice-review.md](.local/practice-review.md) 可从异常入口返回关联稿件。自定义视频、人工改名或动态页面变化要单独复核。报告不执行课程操作，也不代替编辑判断。

令牌有效期 30 天。轮换时在后台「设置」的 Admin Tokens 中撤销旧令牌，移走本机旧令牌文件，运行 `node scripts/create-token.mjs` 并重新打开 Codex 项目。请妥善保管整个 `~/.config/tupu-cms` 目录。

## 新环境初始化

首次安装需要本机 Docker 容器 `tupu-pg`，PostgreSQL 本机端口 5432，容器内可用 postgres 角色执行 psql。初始化脚本仅创建 `tupu_cms` 专用数据库和同名受限账号，遇到已有配置、库、角色会停止。不要在现有环境重复初始化。

```sh
npm ci
node scripts/init-local.mjs
npm run build
npm start
```

服务启动后在第二个终端执行以下命令，创建首位管理员、配置中文字段布局、签发受限令牌。这个过程不会复制现有文章和素材。迁移本地内容时需分别备份数据库、本地媒体目录 `public/uploads` 和本机密钥。

```sh
node scripts/create-admin.mjs
node scripts/editor.mjs
node scripts/create-token.mjs
```

## 维护与测试

更新课程时，在可信的本地主站检出目录旁运行 `npm run sync:lessons -- ../tupu`。命令同步后台课程选项、前台步骤、提示词、配音、图片与演示片到本项目。再用 `node scripts/sync-canvas-assets.mjs ../tupu` 同步画布包的图层与练习素材，运行 `npm run build`。需要重录拉花课时，在已安装主站依赖与 Chrome 的环境执行 `FFMPEG=/path/to/ffmpeg node scripts/record-coffee.mjs`。录制使用隔离的本机 Vite 演练环境和预置结果，不向主站发送生成请求。录屏和章节位于 `public/learn/recordings`，重录后需重新构建。花展和多图课程分别使用 `scripts/record-image-editor.mjs` 和 `scripts/record-reference.mjs`，依赖相同。更新独立图片编辑器时，在装好依赖的主站检出目录旁运行 `npm run sync:practice`，确认练习与导出测试通过。录屏与章节按同名的主站课程标识存放，`npm run build` 同步检查时间顺序、跟练步骤和视频文件并更新前后台的录屏索引。日常启动不读取主站文件或数据库。只改前台时运行 `npm run build:reader`，刷新页面即可。

- `npm test` 检查模型、权限和预览规则。
- `npm run typecheck` 和 `npm run build` 检查服务端、前台和后台。
- `npm run test:live` 需要已启动的本机服务和受限令牌。权限反向检查使用未分配的 ID。
- `npm run test:ui` 需要本机 Chrome、管理员配置和已发布的演示文章 `seedance-change-background`。浏览器测试验证选课、后台预览、公开浏览、音视频联动、随堂练习、进度恢复和手机布局，不保存后台改动。截图保存在 `.local`。
