// 写给编辑的选题，不自动写入稿件。主站改名时保留稳定的课程 ID，新课程沿用通用提示。
const ideas: Record<string, string> = {
  'whatsnew-layer-split': '把花展海报里的花朵提到画布，再做一张露台广告。放大检查花瓣有没有带出底色。',
  'whatsnew-image-editor': '花展延期了，怎么只改日期？并排展示改稿前后，核对文字对齐和原来的留白。',
  'whatsnew-agent-v2': '用花展海报演示手动确认和素材标签，再判断失败、部分完成和中止回执。',
  'whatsnew-toolbar-custom': '在灯具照片上精简图片顶栏。换到猫咖落日图，从更多里找回裁剪。给拉花短片的尾帧裁一张方图。注意核对存储范围，切勿承诺按账号跨设备同步。',
  'whatsnew-seedance-video-edit': '给拉花镜头换一个吧台。把原片和成片停在同一时刻，检查杯沿、奶流和手指。',
  'whatsnew-3d-parts-recolor': '客户只想看两款灯罩。固定机位和灯座，演示怎样拆件、选中灯罩并比较颜色。',
  'whatsnew-transparent-png': '给活动做一枚透明贴纸。分别放在黑底和白底上，检查边缘是否残留白线。',
  'basics-image-i2i': '给猫咖选木窗午后，换成落日。演示为什么断线后文字还在，重接要查缩略图。两张原图另交一套能改店名的竖版橱窗稿。',
  'basics-prompt-models': '同一只香水瓶，用同一条提示词试两款模型。按正面或侧光需求选主图，再核对交付哪两份插画。',
  'basics-video-frames': '从晨光广角推到黑杯特写，检查两图顺序和声音。用杯口标尺验收推进幅度，取尾帧接出下一镜。',
  'basics-multi-ref': '让音箱落在指定的客厅。演示怎样引用产品图与背景图，再核对产品细节和落地阴影。',
  'basics-video-edit-audio': '完整旁白比雨夜画面长，尾帧会停留。对照删去开场后的节奏，在学院配音台混入钢琴并导出有声版。',
  'basics-inspire-agent': '让灵感 Agent 把音箱文案写进文本节点，套用布光插件，预演午后阅读和双人晚餐两版提案。',
  'design-sketch-board': '用线稿叠图检查灯罩下沿和灯杆接头。做一页材质提案，区分现有样片和下一版待试材质。',
  'design-inpaint-refine': '保留早餐原片，从瓶盖试魔棒。分开标出水瓶和长影，放大检查瓶底反光、拉花与桌纹。',
  'design-color-hd': '给美术馆官网留住阴天的光，调暖墙面、提亮门洞。再核对邀请函的换光方向、印刷宽度和交付像素。',
  'design-image-layers': '把客厅音箱换到影棚，先验银顶和网孔。用另一份分层稿把大字移到产品身后，再交预览和 PSD。',
  'design-poster-layout': '指出木盖被标题带挡住的地方，试一版可改字的侧栏海报。用模板套入另一张底图，再从节点历史找回第一版。',
};

export function ideaFor(path: string) {
  const id = path.split('/').at(-1) || '';
  return Object.hasOwn(ideas, id) ? ideas[id] : '先试做一次，记录素材要求、容易出错的一步和完成后的效果。';
}
