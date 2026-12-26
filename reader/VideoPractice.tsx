import { useEffect, useRef, useState, type RefObject } from 'react';
import { ChevronsLeftRight, CircleCheck, Lightbulb, Pause, Play } from 'lucide-react';
import { latteVideo, latteOriginal, type Course, type Step, type Lesson } from './data';

type Player = RefObject<HTMLVideoElement>;
const views = ['原片', '改后效果', '拖动对比'] as const;
type View = (typeof views)[number] | '有声成片';
const soundViews: View[] = [...views, '有声成片'];
const cues: Record<string, View> = {
  'wn3-add-video': '原片',
  'wn3-prompt-formula': '原片',
  'wn3-write-edit-prompt': '原片',
  'wn3-compare-result': '拖动对比',
  'inspect-source-video': '原片',
  'branch-edit-video': '原片',
  'write-edit-prompt': '原片',
  'auto-mode-and-price': '原片',
  'run-video-edit': '拖动对比',
};

function Split({
  video,
  original,
  originalPoster,
}: {
  video: Player;
  original: string;
  originalPoster: string;
}) {
  const layer = useRef<HTMLVideoElement>(null);
  const [position, drag] = useState(50);
  const [playing, play] = useState(false);
  const [time, update] = useState(0);
  const [duration, durationOf] = useState(0);
  const [error, fail] = useState(false);
  useEffect(() => {
    const master = video.current,
      before = layer.current;
    if (!master || !before) return;
    const sync = () => {
      if (before.readyState >= 1 && Math.abs(master.currentTime - before.currentTime) > 0.08)
        before.currentTime = master.currentTime;
      update(master.currentTime);
      durationOf(Number.isFinite(master.duration) ? master.duration : 0);
    };
    const start = () => {
      play(true);
      sync();
      before.playbackRate = master.playbackRate;
      before.play().catch((e) => {
        if (e.name !== 'AbortError') fail(true);
      });
    };
    const stop = () => {
      play(false);
      before.pause();
      sync();
    };
    const events = {
      playing: start,
      pause: stop,
      waiting: stop,
      seeking: sync,
      timeupdate: sync,
      loadedmetadata: sync,
    };
    for (const [name, fn] of Object.entries(events)) master.addEventListener(name, fn);
    before.addEventListener('loadedmetadata', sync);
    if (master.paused) sync();
    else start();
    return () => {
      for (const [name, fn] of Object.entries(events)) master.removeEventListener(name, fn);
      before.removeEventListener('loadedmetadata', sync);
      before.pause();
    };
  }, [video]);
  function toggle() {
    const node = video.current;
    if (!node) return;
    if (node.paused) node.play().catch(() => fail(true));
    else node.pause();
  }
  return (
    <>
      <video
        className="before"
        src={original}
        ref={layer}
        muted
        playsInline
        preload="auto"
        aria-hidden="true"
        poster={originalPoster}
        style={{ clipPath: 'inset(0 ' + (100 - position) + '% 0 0)' }}
        onError={() => fail(true)}
      />
      <div className="divide" style={{ left: position + '%' }}>
        <ChevronsLeftRight size={32} />
      </div>
      <div className="divide-labels">
        <b>原片</b>
        <b>改后效果</b>
      </div>
      <input
        type="range"
        className="wipe"
        min={0}
        max={100}
        aria-label="拖动对比原片与改后效果"
        value={position}
        onChange={(e) => drag(e.target.valueAsNumber)}
      />
      <div className="transport">
        <button aria-label={playing ? '暂停对比' : '播放对比'} onClick={toggle}>
          {playing ? <Pause size={17} fill="currentColor" /> : <Play size={17} fill="currentColor" />}
        </button>
        <input
          type="range"
          aria-label="对比播放进度"
          max={duration}
          step={0.01}
          value={time}
          onChange={(e) => {
            if (video.current) video.current.currentTime = e.target.valueAsNumber;
          }}
        />
        <small>
          {time.toFixed(1)} / {duration.toFixed(1)} 秒
        </small>
      </div>
      {error && <span>对比暂不可用，请切换到原片或改后效果。</span>}
    </>
  );
}

export function VideoExample({ course, step, video }: { course: Course; step?: Step; video: Player }) {
  const { video: src, cover } = course;
  const original = src === latteVideo ? latteOriginal : '/learn/media/lesson02-video.mp4';
  const originalPoster =
    src === latteVideo ? '/learn/media/latte-before.jpg' : '/learn/media/lesson02-frame-start.jpg';
  // 仅现有咖啡示例有配套原片。编辑换成其他视频时，照常使用独立播放器。
  const paired =
    src === latteVideo ||
    (course.lesson?.video === '/learn/media/lesson05-video-edit.mp4' &&
      (src === course.lesson.video || /^\/uploads\/lesson05_video_edit_[a-z0-9]+\.mp4$/i.test(src)));
  const ad = paired && course.id === 'basics-video-edit-audio';
  const cue: View = (paired && step && cues[step.id]) || (ad ? '有声成片' : '改后效果');
  const [view, choose] = useState<View>(cue);
  const [failed, fail] = useState(false);
  useEffect(() => {
    choose(cue);
    fail(false);
  }, [cue]);
  const source = view === '原片' ? original : view === '有声成片' ? '/learn/kits/coffee-ad.mp4' : src;
  return (
    <>
      <div className="player">
        {failed ? (
          <>
            {cover && <img src={cover} alt={course.title} />}
            <span>视频暂时无法播放</span>
          </>
        ) : (
          <>
            <video
              key={source}
              aria-label="教学视频"
              ref={video}
              controls={view !== '拖动对比'}
              playsInline
              data-example={paired || src === original ? 'true' : undefined}
              poster={view === '原片' ? originalPoster : cover || undefined}
              src={source}
              onPlay={(event) => {
                if (!event.currentTarget.dataset.narrating)
                  document.querySelector<HTMLAudioElement>('.coach audio')?.pause();
              }}
              onError={() => fail(true)}
              preload={source.startsWith('/') ? 'auto' : 'none'}
            >
              {view === '有声成片' && (
                <track
                  kind="captions"
                  srcLang="zh-CN"
                  label="简体中文"
                  src="/learn/kits/coffee-ad.vtt"
                  default
                />
              )}
            </video>
            {view === '拖动对比' && (
              <Split video={video} original={original} originalPoster={originalPoster} />
            )}
          </>
        )}
      </div>
      <div className="demo-meta">
        <span>
          <Play size={13} fill="currentColor" />
          视频演示
        </span>
        {paired && (
          <div className="compare">
            {(ad ? soundViews : views).map((label) => (
              <button
                key={label}
                aria-pressed={view === label}
                onClick={() => {
                  fail(false);
                  choose(label);
                }}
              >
                {label}
              </button>
            ))}
          </div>
        )}
      </div>
      {src === latteVideo && (
        <p className="clip-note">Seedance 2.5 · 6 秒 · 720p　观察奶流、手指和杯沿的反光。</p>
      )}
      {ad && (
        <p className="clip-note">
          {view === '有声成片'
            ? '有声版 · 去掉开场，旁白在 0.50 秒进入，钢琴音量 40%。'
            : '晨光和雨夜两条原始样片都没有音轨。点「有声成片」试听加上旁白和钢琴的版本。'}
        </p>
      )}
    </>
  );
}

const quizzes: Record<string, { question: string; options: string[]; correct: number; why: string }> = {
  'whatsnew-toolbar-custom': {
    question: '裁剪已经收进「更多」。今天只裁一张图，怎样让顶栏保持原样？',
    options: ['在图片的更多菜单里直接点「裁剪」。', '点「恢复默认」，再从顶栏点「裁剪」。'],
    correct: 0,
    why: '更多里的工具可以直接使用。重新勾选才会常驻，恢复默认会把其他工具也放回去。',
  },
  'whatsnew-layer-split': {
    question: '花朵已经调成黑白。现在只交一朵黑白花，哪个操作能保留调色？',
    options: ['点「只看本层」，再到编辑器底部下载整张 PNG。', '选花朵，提取选中素材，在「当前效果」里下载。'],
    correct: 1,
    why: '「只看本层」只控制预览。「当前效果」会带上调色，选「原始素材」会拿到编辑前的彩花。',
  },
  'whatsnew-transparent-png': {
    question: 'PNG 四周能看见棋盘格。怎样确认这些位置是全透明的？',
    options: [
      '换底色，点方格所在的空白处取样，检查 Alpha 是否为 0。',
      '只要扩展名是 PNG，看到方格就可以交付。',
    ],
    correct: 0,
    why: '方格也可能已印在图片上。换底后再检查边缘，花瓣的细微过渡可以是半透明的。',
  },
  'whatsnew-agent-v2': {
    question: '同事发来一段带 @海报 的指令，想先看方案。发送之前要检查什么？',
    options: ['切换到手动确认，并从 @ 候选里选择正确的海报，确认标签。', '切到高级档位，直接粘贴这段指令。'],
    correct: 0,
    why: '粘贴只带来了文字。选中节点后才有绑定的标签，生成方式也要单独设置。',
  },
  'basics-prompt-models': {
    question: '刚在相册里单看了 C，又勾选 A、B 对比。要下载 B，接下来怎么做？',
    options: ['直接按顶部「下载」。', '先退出对比，单看 B，确认大图后再下载。'],
    correct: 1,
    why: '勾选只决定对比哪些图，顶部下载仍可能取到 C。也可以右键 B 的缩略图直接下载。',
  },
  'basics-inspire-agent': {
    question: '第六课演练里，文案需求和布光都写「餐厅」，为什么出现阅读文案配晚餐图？',
    options: ['一定是没有选高级模型。', '两处匹配的场景词不同。都写「双人晚餐」再核对。'],
    correct: 1,
    why: '只有文案需求含「晚餐」才回放晚餐文案，布光还匹配「餐厅」「餐桌」。这条规则仅用于预置演练。',
  },
  'design-color-hd': {
    question:'看起来更清晰的夕阳样片仍是 1280 像素宽，印厂要求 210 毫米宽、300 ppi。怎么交稿？',
    options:['先算出需要 2481 像素，准备尺寸足够的版本再检查窗格。','把文件重命名为高清大图，改成 300 ppi。'],
    correct:0,
    why:'210 除以 25.4 再乘 300，向上取整得到 2481 像素。只改标记不会增添细节。若要放大，先核价，收到结果再检查尺寸和画面。',
  },
  'design-inpaint-refine': {
    question:'水瓶换成白陶瓶，桌面上还留着一道耀眼的亮斑。先检查哪里？',
    options:['只调低整张图的曝光。','比较原片的投影和反光，检查是否漏掉瓶底右下方。'],
    correct:1,
    why:'透明水瓶把光聚在桌上。换成白陶瓶后，要回到原片核对影子方向和亮斑范围。'
  },
  'design-sketch-board': {
    question: '已经选了 2K 和 4:3，却没有看到草图缩略图。生成前先查什么？',
    options: ['核对线稿是否真的接到了这个图片节点。', '改成更高的画质档位。'],
    correct: 0,
    why: '断开参考后，画幅可能还保留着。核对输入框上方的缩略图，再读提示词和画幅。',
  },
  'whatsnew-3d-parts-recolor': {
    question: '客户只想比较两种灯罩配色。哪种提案更容易看出颜色的影响？',
    options: ['固定视角和不透明度，合拢后只改变外灯罩配色。', '换一个俯视角，再把第二版灯罩调得更透明。'],
    correct: 0,
    why: '视角和不透明度都会影响灯芯、反光和轮廓。只改变一个变量，才能看清配色差异。',
  },
  'basics-multi-ref': {
    question: '两张图都连到了图片节点，第二张缩略图却变灰了。先做什么？',
    options: ['在提示词里重复两次 @image2。', '检查当前模型能接收几张参考图，再确认两张缩略图都可用。'],
    correct: 1,
    why: '连线表示已连接。超出参考图上限时，补写编号无法让模型读取第二张图。',
  },
  'whatsnew-image-editor': {
    question: '把花朵调成黑白后，蓝色标题也变灰了。该先检查哪里？',
    options: ['撤销这次调色，选中「花朵」图层再调饱和度。', '继续整体调色，最后再给标题填上蓝色。'],
    correct: 0,
    why: '在「整张图片」里调色会影响所有可见内容。只修改花朵图层，底图和标题就能保留原色。',
  },
  'whatsnew-seedance-video-edit': {
    question: '想换掉背景，同时保留原片运镜，你会选哪条指令？',
    options: [
      '参考视频的风格，生成雨夜咖啡店的全新镜头。',
      '保留拉花和运镜，把灰色台面换成胡桃木吧台，夕阳映在杯沿。',
    ],
    correct: 1,
    why: '先锁定主体与运镜，再描述背景和光影。只提参考风格，镜头也可能被重新生成。',
  },
  'basics-video-edit-audio': {
    question: '这段短片只有 5 秒，哪条旁白更容易和画面对上？',
    options: [
      '窗外下着雨，手里握着暖意。',
      '从生豆种植开始，到精细烘焙、研磨和冲泡，每一杯咖啡都走过了漫长的旅程。',
    ],
    correct: 0,
    why: '短句能给雨声和镜头留出空间。可以先朗读计时，再生成配音。',
  },
  'design-poster-layout': {
    question: '平面样片把木盖挡住了。客户还要反复改容量，怎么交稿更合适？',
    options: ['回到干净底图，把四组文字单独排在侧边。', '在带字样片上再叠一套标题。'],
    correct: 0,
    why: '平面样片里的标题带和底图已经合在一起。取回不带字的原图，留出木盖和水影，再给容量单独留一层。',
  },
  'design-image-layers': {
    question: '从客厅主图接出图片，看到影棚样片。现在怎么把字放在音箱背后？',
    options: ['直接双击新图片，选中音箱单独移动。', '先检查外观，再用有独立音箱主体的分层稿排字。'],
    correct: 1,
    why: '接出图片得到的还是一整张图。先把主体和场景分开，再把大字夹在中间。学院准备了一份可以直接试排的练习稿。',
  },
  'basics-video-frames': {
    question: '想从刚才的视频接出下一镜，哪张图最能延续片尾的光影？',
    options: ['直接再用原来的尾帧参考图。', '从成片提取尾帧，检查后接到新视频。'],
    correct: 1,
    why: '成片的高光和蒸汽可能与参考图有别。先看实际尾帧，再交代下一镜怎么动。',
  },
};
export function Checkpoint({ lesson }: { lesson: Lesson }) {
  const quiz = quizzes[lesson.id];
  const [answer, set] = useState<number>();
  if (!quiz) return null;
  const success = answer === quiz.correct;
  return (
    <section className="checkpoint" aria-label="随堂练习">
      <h2>
        <Lightbulb size={18} />
        随堂练习
      </h2>
      <p>{quiz.question}</p>
      <div>
        {quiz.options.map((text, i) => (
          <button key={text} aria-pressed={answer === i} onClick={() => set(i)}>
            <b>{answer === i && success ? <CircleCheck size={16} /> : i ? 'B' : 'A'}</b>
            {text}
          </button>
        ))}
      </div>
      <div aria-live="polite">
        {answer !== undefined && (
          <p>
            {success ? '答对了。' : '再试一次。'}
            {quiz.why}
          </p>
        )}
      </div>
    </section>
  );
}
