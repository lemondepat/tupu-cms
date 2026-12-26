import type { Lesson } from './data';
export const framesId = 'basics-video-frames';
export const framesRoute = '/academy/course-' + framesId;
export const framesPractice = framesRoute + '?drill=1';
export const stillsUrl = framesPractice + '&step=15';
export const extraUrl = framesPractice + '&extract=1';
export const coffeeUrl = '/learn/media/lesson02-video.mp4';
export const references = [
  {
    title: '晨光广角',
    name: '首帧 · 晨光广角',
    src: '/learn/media/lesson02-frame-start.jpg',
    alt: '黑色咖啡杯在桌面下方，窗户和大片桌面入画',
  },
  {
    title: '环绕特写',
    name: '尾帧 · 环绕特写',
    src: '/learn/media/lesson02-frame-end.jpg',
    alt: '杯口和蒸汽占据中心，杯柄朝右',
  },
  {
    title: '多余的中间帧',
    name: '中段参考',
    src: '/learn/kits/coffee-frame-2.jpg',
    alt: '从样片截取的半程画面',
  },
] as const;
export const guide = [
  [
    '给咖啡馆拍一条开场',
    '从窗边的桌面推近一只黑杯子。让杯子慢慢进入画面中心，最后把注意力留给热气。先看短片，再试着从两张静帧还原拍摄思路。',
  ],
  [
    '读懂五秒和一百二十一帧',
    '这条片子每秒二十四帧，共一百二十一帧。第五秒整才刚刚出现最后一张画面，直到五点零四秒左右才结束。',
  ],
  [
    '先记住不应该变的地方',
    '留意杯口轮廓、杯柄开口和窗边光线。镜头推近时杯子应该变大。杯柄突然翻到左侧，或杯口瞬间变扁，才值得停下来复查。',
  ],
  [
    '分清起点、终点和参考',
    '以本课的 Seedance 二点五为例。单图给开头，两张图能指定首尾，再加第三张就可能进入多参考。音频和视频输入也会改变用法，先看当前模型和所有输入。',
  ],
  [
    '认出晨光广角与环绕特写',
    '预置的两张图都是一千九百二十乘一千零八十像素。上方广角做开场，下方特写收尾。看杯柄是否在同一侧，再看窗框和桌面有没有换。',
  ],
  [
    '从广角接出视频',
    '在主站画布上，把指针移到广角图的右侧加号，选择「视频」。先看新节点上方是否出现广角缩略图。',
  ],
  [
    '把特写连到同一节点',
    '从特写图右侧的加号拖向刚才视频节点的左侧。选中新视频，看两张缩略图的先后。不要从第二张图再建一个视频。',
  ],
  [
    '把画面写成动作',
    '镜头沿小弧线缓慢推近，蒸汽升起，桌面上的光影轻微移动。避免把多个相互冲突的方向塞进一个五秒镜头。',
  ],
  [
    '填入示例，核对引用顺序',
    '主站跟练里点「一键填入示例提示词」。如果重新接过线，检查文字里的图片编号是否仍然对应。只把提示词改成推近，不能掉换两张输入图。',
  ],
  [
    '检查横幅、时长与声音',
    '本课用横向十六比九，七百二十 P，五秒，无声。主站点时长框，输入五，按回车提交。再看报价，别把演练片长当作自己的参数。',
  ],
  [
    '播放晨光样片',
    '点「查看样片」。这是预置的无声短片，不会根据你的输入重新生成。先看一遍完整运动，再看杯柄和影子。主站实际生成前要核对计费。',
  ],
  [
    '在中间和两端停一停',
    '先看开头、两秒半和结尾。滑动比较参考图和视频帧，用杯口标尺确认推进幅度。主站视频的上游对比可能显示封面，判定片尾请直接提取尾帧。',
  ],
  [
    '为下一镜留一个落点',
    '把特写当成下一段的开场，先稳住镜头，保留蒸汽的上升方向。要更换场景，先确定是用一张图起拍，还是要保留整条片子的运镜。',
  ],
  [
    '换素材前核对限制',
    '自己拍摄时保持同一只杯子、相近的光源和一致的画幅。首尾跨度越大，越需要检查过渡。多加一张图片也可能改变输入模式。',
  ],
  [
    '从片尾接出下一镜',
    '主站普通画布选中视频，点「提取帧」，选择尾帧，提取到画布。用得到的独立图片接出下一个视频。学院可以在本机截帧，修改下一镜说明，下载练习包。',
  ],
] as const;
export const params = [
  ['接线', 4],
  ['运镜', 8],
  ['验片', 11],
  ['截帧', 14],
] as const;
export function frameGuide(lesson: Lesson): Lesson {
  return {
    ...lesson,
    subtitle: '把两张黑杯照片连成一次推近。对照真实视频帧，再从片尾接出下一镜。',
    steps: lesson.steps.map((s, i) =>
      guide[i]
        ? {
            ...s,
            title: guide[i][0],
            body: guide[i][1],
            items: undefined,
            audio: '/learn/kits/' + framesId + '-step-' + (i + 1) + '.mp3',
          }
        : s,
    ),
  };
}
export const partAt = (i: number) => (i < 7 ? 0 : i < 11 ? 1 : i < 14 ? 2 : 3);
export type Source = 0 | 1 | 2;
export type Inlets = { links: Source[]; audio: boolean; mini: boolean };
export type Mode = 'none' | 'one' | 'pair' | 'reference';
export function classify(s: Inlets): Mode {
  if (s.audio || s.mini || s.links.length > 2) return 'reference';
  return s.links.length === 2 ? 'pair' : s.links.length === 1 ? 'one' : 'none';
}
export function wireTip(s: Inlets) {
  if (s.mini) return '本练习的 Seedance 2.0 Mini 把两图作为参考。切回支持首尾帧的 Seedance 2.5。';
  if (s.audio) return '参考音频会让本例改走多参考。先断开这条音频，旁白可以在剪辑时再加。';
  if (s.links.includes(2)) return '断开中段参考。三张图在本例中会变成多参考，中间图也不会锁定两秒半的位置。';
  if (!s.links.length) return '先从「晨光广角」右侧加号接出视频，再把特写连到同一个视频。';
  if (s.links[0] === 1) return '特写排在了前面。断开特写，保留或先接入广角，再用「+ 参考」把特写接回来。';
  if (s.links.length === 1) return '广角已接入。再从特写的右侧连到这个视频节点。';
  return '';
}
export const orderAt = (step: number): Inlets => ({
  links: step >= 7 ? [0, 1] : step === 6 ? [0] : [],
  audio: false,
  mini: false,
});
export type Setup = {
  definition: string;
  ratio: string;
  seconds: number;
  sound: boolean;
  description: string;
  view: boolean;
};
export function cameraAt(step: number, example: string): Setup {
  const ready = step >= 10;
  return {
    definition: ready ? '720p' : '480p',
    seconds: ready ? 5 : 4,
    ratio: '16:9',
    sound: !ready,
    description: step >= 9 ? example : '',
    view: false,
  };
}
export function cameraTips(s: Setup) {
  const issues = [];
  if (!s.description.trim()) issues.push('写出镜头怎么走、主体怎么动，也可填入示例。');
  if (s.definition !== '720p' || s.ratio !== '16:9') issues.push('按本次交付要求，选择横向 16:9 和 720p。');
  if (s.seconds !== 5) issues.push('请将时长调到 5 秒。演练样片的长度不会帮你修改参数。');
  if (s.sound) issues.push('这条开场留给后期配音。先选择无声。');
  return issues;
}
export const continuation = '接住近景，镜头停稳，保持杯柄朝右，蒸汽轻轻升起。';
export const sourceLimit = 16 * 1024 * 1024;
export const videoNote = '仅在本页读取 MP4 或 WebM，最多 16 MiB、60 秒、长边 4096 像素和 900 万像素。';
export function checkClip(width: number, height: number, seconds: number) {
  if (
    !Number.isFinite(seconds) ||
    seconds <= 0 ||
    !Number.isInteger(width) ||
    !Number.isInteger(height) ||
    Math.min(width, height) < 1
  )
    return '没有可用的画面，请换一个能在浏览器播放的视频。';
  if (seconds > 60 || Math.max(width, height) > 4096 || width * height > 9_000_000) return videoNote;
  return '';
}
export const lastMoment = (duration: number) => Math.max(0, duration - Math.min(0.001, duration / 2));
export const frameNum = (time: number) => Math.max(0, Math.min(120, Math.floor(time * 24 + 1e-5)));
export const seekFrame = (n: number) => (Math.max(0, Math.min(120, Math.round(n))) + 0.1) / 24;
export const printable = (value: string, n: number) =>
  Array.from(value.replace(/[\x00-\x1f\u202a-\u202e\u2066-\u2069\u200b]/g, '').trim())
    .slice(0, n)
    .join('');
