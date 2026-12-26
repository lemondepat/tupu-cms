// 本机公开模板列表的匿名汇总。上半行写配置事实，标题、做法和课程是编辑建议。
import sample from './template-sample.json' with { type: 'json' };

const when = new Intl.DateTimeFormat('zh-CN', {
  timeZone: 'Asia/Shanghai',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});
export const sampleTime = when.format(new Date(sample.measuredAt));
export const interest = { ...sample.favorites, time: when.format(new Date(sample.favorites.at)) };
export const sampleSize = sample.all;

type Pitch = {
  observation: string;
  count: number;
  total: number;
  question: string;
  exercise: string;
  action: string;
  lessonId?: string;
  href: string;
};

export const pitches: Pitch[] = [
  {
    observation: '公开模板含图片输入',
    count: sample.withImage,
    total: sample.all,
    question: '换了客厅，怎么让音箱还是原来那一台？',
    exercise:
      '先演示第二张图为什么变灰。调换顺序，重新给商品和场景分工，最后用合成图排一张「听见日常」海报。',
    action: '练习多图参考',
    lessonId: 'basics-multi-ref',
    href: '/academy/course-basics-multi-ref?drill=1',
  },
  {
    observation: '公开模板配置多份输出',
    count: sample.multiOut,
    total: sample.all,
    question: '一批成片怎么挑选、打包交付？',
    exercise: '用一组建筑图示范怎样核对清晰度和色温。框选定稿打包，解压检查有没有漏图。',
    action: '练习多图交付',
    lessonId: 'design-color-hd',
    href: '/academy/course-design-color-hd?watch=1&step=13',
  },
  {
    observation: '电商模板含图片输入',
    count: sample.ecommerce.withImage,
    total: sample.ecommerce.all,
    question: '用一张咖啡罐主图，能延展出怎样的商品套图？',
    exercise: '用 DUSK 咖啡罐演示主图与套图的分工。对照罐身轮廓、品牌拼写和标签朝向，标出要返工的细节。',
    action: '练习电商套图',
    href: '/academy/dusk-product-series',
  },
  {
    observation: '工业模板配置多份输出',
    count: sample.industrial.multiOut,
    total: sample.industrial.all,
    question: '给客户看两版灯罩，如何只换颜色？',
    exercise:
      '使用预置的五件台灯模型。固定底座和视角，单独给灯罩试两种颜色。合拢后导出同视角对比图与改色 GLB。',
    action: '练习零件改色',
    lessonId: 'whatsnew-3d-parts-recolor',
    href: '/academy/course-whatsnew-3d-parts-recolor?drill=1',
  },
  {
    observation: '公开模板含视频输出',
    count: sample.videoOut,
    total: sample.all,
    question: '镜头走完了，广告旁白还没结束怎么办？',
    exercise: '试听完整和短句两版人声。将入点挪到半秒，降低钢琴音量，检查尾帧是否还会停留，再导出有声广告。',
    action: '试做短片配音',
    lessonId: 'basics-video-edit-audio',
    href: '/academy/course-basics-video-edit-audio?drill=1',
  },
];
