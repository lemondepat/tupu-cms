import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  ChevronRight,
  Contrast,
  Crop,
  Download,
  Ellipsis,
  Film,
  Frame,
  Layers,
  LayoutPanelTop,
  Palette,
  Plus,
  Scissors,
  Settings2,
  Sparkles,
  Volume2,
  Wand2,
  X,
} from 'lucide-react';
import {
  changeTool,
  checkRole,
  roles,
  tools,
  toolbarClip,
  toolbarFrame,
  toolbarLamp,
  toolbarPlan,
  type Tool,
} from './toolbar-model';
import { CoverCrop, GrabFrame, ToolbarExample, type Still } from './ToolbarCover';
import { toolbarFilm } from './toolbar-film';
import { LessonFilm } from './LessonFilm';
import './toolbar.css';

type Item = 'lamp' | 'cat' | 'model' | 'clip' | 'still';
type Action = Tool | '提取帧' | '提取音频' | '拆件';
type Sheet = 'menu' | 'custom' | 'reference' | Action;
const icons = {
  一键高清: Sparkles,
  去白底: Wand2,
  画板: Palette,
  一键分层: Layers,
  图片编辑: LayoutPanelTop,
  调色: Contrast,
  裁剪: Crop,
  提取帧: Frame,
  提取音频: Volume2,
  拆件: Scissors,
};
const guides: Record<Action, [string, string, string]> = {
  一键高清: [
    '主站点一次就可能提交任务。先看原图像素和交付尺寸，别把它当作放大预览。',
    'design-color-hd',
    '先算需要多少像素',
  ],
  去白底: [
    '用在白色背景上。交付透明图前，换一块深色底检查白边。',
    'whatsnew-transparent-png',
    '检查透明边缘',
  ],
  画板: ['要标出物体位置、改动范围时打开画板。重新渲染前看清费用。', 'design-inpaint-refine', '练习局部标注'],
  一键分层: ['需要移动画面里的元素时，再在分层面板里选拆分方式。', 'design-image-layers', '试拆分图层'],
  图片编辑: [
    '编辑器里还可以调色、裁剪和排版。只需方图时，可以从更多里直接进入裁剪。',
    'design-poster-layout',
    '去排一张海报',
  ],
  调色: ['先看最亮和最暗的地方，保留细节再调冷暖。', 'design-color-hd', '练习调色'],
  裁剪: ['这张图用来练习找入口。想交付菜单方图，先给拉花短片提取尾帧。', 'basics-image-i2i', '给猫咖排版'],
  提取帧: ['想把某一刻单独做成图片，从这里开始。', 'basics-video-frames', '试试其他取帧方式'],
  提取音频: ['只要声音时用提取音频。需要菜单封面，请选提取帧。', 'basics-video-edit-audio', '学习视频配音'],
  拆件: [
    '这是普通三维节点的入口。能否拆件还要看模型来源和条件。',
    'whatsnew-3d-parts-recolor',
    '在已拆件模型上改色',
  ],
};
const tasks = [
  '切换图片、视频和模型，比较它们的顶栏。',
  '选台灯，再找右侧的三个点。',
  '更多操作 → 自定义工具栏，取消「去白底」。',
  '切到落日图，看看刚收起的工具在哪里。',
  '试一个岗位，把常用工具留下。',
  '选一张照片，点右边的加号接出图片。',
  '交一张菜单方图。',
];
const tabs = ['选素材', '看顶栏', '收工具', '换张图', '按岗位', '接图片', '做封面'];
const items: { id: Item; name: string; poster: string; src: string; file: string }[] = [
  { id: 'lamp', name: '台灯图', poster: toolbarLamp, src: toolbarLamp, file: '台灯效果图.jpg' },
  {
    id: 'cat',
    name: '落日图',
    poster: '/learn/media/lesson01-i2i.jpg',
    src: '/learn/media/lesson01-i2i.jpg',
    file: '木窗落日.jpg',
  },
  {
    id: 'model',
    name: '3D 台灯',
    poster: '/learn/media/lamp-warm.png',
    src: '/learn/kits/lamp-warm.glb',
    file: '暖光台灯.glb',
  },
  {
    id: 'clip',
    name: '拉花短片',
    poster: '/learn/media/latte-after.jpg',
    src: toolbarClip,
    file: '咖啡馆拉花.mp4',
  },
];
function Walk({ leave }: { leave: () => void }) {
  const q = new URLSearchParams(location.search),
    video = useRef<HTMLVideoElement>(null);
  return (
    <div className="tp-grid">
      <div className="tp-row tp-sides">
        <strong>普通画布 · 给猫咖裁一张方图</strong>
        <button className="tp-btn" onClick={leave}>
          <X size={15} />
          关掉实录
        </button>
      </div>
      <p>
        在两张木窗照片之间换图，从更多里找回裁剪。对照编辑器下载的方图与节点下载的横图。本机录制，未提交生成。
      </p>
      <LessonFilm
        video={video}
        course={{ video: '', recording: toolbarFilm }}
        step={Number(q.get('chapter')) - 1}
        cueMs={q.has('cue') ? Number(q.get('cue')) : undefined}
        practice={{ label: '回到练习', open: leave }}
      />
    </div>
  );
}
function Match({ visible, index, choose }: { visible: Tool[]; index: number; choose: (i: number) => void }) {
  const { missing, extra, ready } = checkRole(visible, index);
  return (
    <div className="tb-match tp-grid">
      <div className="tp-seg" role="group" aria-label="岗位建议">
        {roles.map((role, i) => (
          <button key={i} aria-pressed={i === index} onClick={() => choose(i)}>
            {role.label}
          </button>
        ))}
      </div>
      <p>{roles[index].why} 打开「自定义工具栏」手动搭配。</p>
      <span role="status">
        {ready
          ? '正合适。下载和更多仍在。'
          : [missing.length ? '勾上' + missing.join('、') : '', extra.length ? '收起' + extra.join('、') : '']
              .filter(Boolean)
              .join('。')}
      </span>
    </div>
  );
}

type Props = {
  active: boolean;
  exercise: boolean;
  step: number;
  move: (i: number) => void;
  watch?: (i: number) => void;
  start: (i: number) => void;
};
export function ToolbarLab({ active, exercise, step, move, watch, start }: Props) {
  const [clip, play] = useState(() => exercise && new URLSearchParams(location.search).has('barfilm'));
  const [anchor, hold] = useState(step);
  const root = useRef<HTMLElement>(null),
    moreButton = useRef<HTMLButtonElement>(null),
    panel = useRef<HTMLDivElement>(null);
  // Seed the first practice visit, not the first video or previously saved chapter.
  const [preference, update] = useState<Tool[]>();
  const visible: Tool[] =
    preference ?? (step === 6 ? ['图片编辑'] : step === 3 ? changeTool(tools, '去白底') : [...tools]);
  useEffect(() => {
    if (active && exercise && !clip && !preference) update(visible);
  }, [active, exercise, clip, step, preference]);
  const [selection, select] = useState<{ step: number; id: Item }>();
  const [sheet, open] = useState<Sheet>();
  const [role, choose] = useState(0);
  const [still, setStill] = useState<Still>();
  const [words, write] = useState<Partial<Record<Item, string>>>({});
  const [left, shift] = useState(280),
    [delivered, deliver] = useState<number>();
  const [tip, announce] = useState('');
  const list = still
    ? [
        ...items,
        { id: 'still' as const, name: '拉花尾帧', poster: still.src, src: still.src, file: '拉花尾帧.png' },
      ]
    : items;
  const id =
    selection?.step === step
      ? selection.id
      : step === 6
        ? still
          ? 'still'
          : 'clip'
        : step === 3
          ? 'cat'
          : 'lamp';
  const selected = list.find((item) => item.id === id)!;
  const photo = id !== 'model' && id !== 'clip';
  const { primary, more } = toolbarPlan(visible);
  const actions: Action[] = id === 'model' ? ['拆件'] : id === 'clip' ? ['提取帧', '提取音频'] : primary;
  const crop = sheet === '裁剪' && id === 'still';
  function sync(i: number, movie = false) {
    const u = new URL(location.href);
    for (const k of ['chapter', 'cue', 'step', 'barfilm']) u.searchParams.delete(k);
    if (movie) u.searchParams.set('barfilm', '1');
    else u.searchParams.set('step', String(i + 1));
    history.replaceState(null, '', u);
  }
  useEffect(() => {
    if (!active || !exercise) {
      play(false);
      return;
    }
    const q = new URLSearchParams(location.search);
    if (clip && q.has('barfilm') && anchor === step) return;
    if (q.has('barfilm') || Number(q.get('step')) !== step + 1) {
      play(false);
      sync(step);
    }
  }, [step, active, exercise, clip, anchor]);
  useEffect(() => {
    open(undefined);
    announce('');
  }, [step]);
  useEffect(
    () => () => {
      if (still?.src.startsWith('blob:')) URL.revokeObjectURL(still.src);
    },
    [still],
  );
  useEffect(() => {
    if (sheet && active && !clip && exercise) {
      const el = panel.current;
      el?.focus({ preventScroll: true });
      if (el && (el.getBoundingClientRect().top > innerHeight - 155 || el.getBoundingClientRect().top < 55))
        el.scrollIntoView({ block: 'start' });
    }
  }, [sheet, clip, active, exercise]);
  function jump(i: number) {
    play(false);
    sync(i);
    move(i);
    if (root.current && root.current.getBoundingClientRect().top < 60)
      root.current.scrollIntoView({ block: 'start' });
  }
  function chooseNode(item: Item) {
    select({ step, id: item });
    open(undefined);
    announce('');
  }
  function close() {
    open(undefined);
    moreButton.current?.focus({ preventScroll: true });
  }
  function grab(value: Still) {
    setStill(value);
    chooseNode('still');
    shift(280);
    deliver(undefined);
    announce('已选中拉花尾帧。' + (visible.includes('裁剪') ? '点顶栏的裁剪。' : '从更多里找回裁剪。'));
    requestAnimationFrame(() => moreButton.current?.scrollIntoView({ block: 'center' }));
  }
  function action(t: Action) {
    const Icon = icons[t];
    return (
      <button
        key={t}
        onClick={() => {
          announce('');
          open(t);
        }}
        aria-pressed={sheet === t}
      >
        <Icon size={15} />
        {t}
      </button>
    );
  }
  function toggle(t: Tool) {
    update(changeTool(visible, t));
    announce(visible.includes(t) ? t + '已收进更多。' : t + '已放回顶栏。');
  }
  const status = !photo
    ? '只有带内容的图片可以自定义。'
    : !more.length
      ? '七个图片工具都在顶栏。'
      : visible.length
        ? '已显示 ' + visible.length + ' 项，其余 ' + more.length + ' 项在更多里。'
        : '七个工具都在更多里。下载仍在。';
  function section() {
    if (!sheet) return null;
    if (sheet === 'menu')
      return (
        <div className="tb-sheet tp-grid">
          {photo && !!more.length && (
            <div className="tb-more" role="group" aria-label="已收起的工具">
              {more.map(action)}
            </div>
          )}
          {photo ? (
            <button className="tp-btn tp-main" onClick={() => open('custom')}>
              <Settings2 size={15} />
              自定义工具栏
            </button>
          ) : (
            <p>当前是{id === 'clip' ? '视频' : '三维模型'}。选一张有内容的图片，再点更多。</p>
          )}
          <small>只练习工具显隐，已省略节点管理操作。</small>
        </div>
      );
    if (sheet === 'custom')
      return (
        <div className="tb-sheet tp-grid">
          <div className="tp-row tp-sides">
            <button className="tb-back" aria-label="返回更多菜单" onClick={() => open('menu')}>
              <ArrowLeft size={16} />
            </button>
            <b>顶栏显示的工具</b>
            <button
              className="tb-reset"
              disabled={more.length === 0}
              onClick={() => {
                update([...tools]);
                announce('已恢复默认。七项工具全部回到图片顶栏。');
              }}
            >
              恢复默认
            </button>
          </div>
          <div role="group" aria-label="顶栏显示的工具" className="tb-checks">
            {tools.map((t) => {
              const Icon = icons[t];
              return (
                <button key={t} role="checkbox" aria-checked={visible.includes(t)} onClick={() => toggle(t)}>
                  <span>{visible.includes(t) && <Check size={13} />}</span>
                  <Icon size={15} />
                  {t}
                </button>
              );
            })}
          </div>
          <small>勾选只调整入口。主站的「一键高清」可能直接提交任务。</small>
        </div>
      );
    if (sheet === '提取帧') return <GrabFrame got={grab} />;
    if (crop)
      return (
        <CoverCrop
          src={selected.src}
          left={left}
          set={shift}
          downloaded={delivered === left}
          done={() => deliver(left)}
          restore={
            more.length
              ? () => {
                  announce('');
                  open('custom');
                }
              : undefined
          }
        />
      );
    if (sheet === 'reference')
      return (
        <div className="tb-sheet tp-grid">
          <strong>新图片节点</strong>
          <div className="tp-row">
            <img className="tb-ref" src={selected.src} alt={selected.name + '参考缩略图'} />
            {selected.name}
            <ArrowRight size={16} /> 图片
          </div>
          <label>
            下方指令栏
            <textarea
              rows={3}
              value={words[id] || ''}
              onChange={(e) => write({ ...words, [id]: e.target.value })}
              placeholder="例如，保留轮廓，把光线改成清晨。"
            />
          </label>
          <small>
            {words[id]?.trim()
              ? '已写入本页。真实生成前再检查模型、比例、张数和报价。'
              : '只在本页练习写指令，不会发送。'}
          </small>
          <button className="tp-btn" onClick={close}>
            回到原图
          </button>
        </div>
      );
    const [body, lesson, label] = guides[sheet];
    return (
      <div className="tb-sheet tp-grid">
        <strong>{sheet}</strong>
        <p>{body}</p>
        {sheet === '图片编辑' && id === 'still' && (
          <button className="tp-btn tp-main" onClick={() => open('裁剪')}>
            进入裁剪
          </button>
        )}
        {sheet === '裁剪' && (
          <button
            className="tp-btn tp-main"
            onClick={() => {
              if (step !== 6) jump(6);
              else chooseNode('clip');
            }}
          >
            去做拉花封面
          </button>
        )}
        <a className="tp-btn" href={'/academy/course-' + lesson + '?drill=1'}>
          {label}
          <ChevronRight size={15} />
        </a>
        <small>这里只看入口，没有提交处理任务。</small>
      </div>
    );
  }
  if (!active) return null;
  if (!exercise) return <ToolbarExample start={() => start(2)} finish={() => start(6)} />;
  function task() {
    if (crop) return delivered === left ? '方图已请求下载。' : '拖动方框，让杯口居中，再下载方图。';
    if (step === 6) {
      if (delivered === left && photo)
        return more.length ? '试试恢复默认。' : '七项工具已齐。横图保留在尾帧节点。';
      if (id === 'clip') return '从「提取帧」取一张尾帧。';
      if (id === 'still') return '在顶栏或更多里找到裁剪。';
      return still ? '选拉花尾帧，裁一张菜单方图。' : '先选拉花短片。';
    }
    if (step === 2 && !visible.includes('去白底'))
      return sheet === 'custom'
        ? '点左上角的返回箭头，在更多里找找去白底。'
        : sheet === 'menu'
          ? '去白底在这里。临时用它时直接点就行。'
          : '打开更多，找一找刚收起来的去白底。';
    if (step === 3 && id === 'cat') return '已切到落日图。看看顶栏少了哪几个工具。';
    if (step === 5 && sheet === 'reference') return '核对下方输入栏里的参考图，写下要改的地方。';
    return tasks[step];
  }
  const message = task();
  return (
    <section
      aria-label="图片工具栏练习"
      className="tp-box tp-grid tb-lab"
      ref={root}
      onKeyDown={(e) => {
        if (sheet && e.key === 'Escape') {
          e.preventDefault();
          close();
        }
      }}
    >
      {clip ? (
        <Walk leave={() => jump(step)} />
      ) : (
        <>
          <div className="tp-row tp-sides">
            <strong>咖啡馆 · 图片工具栏</strong>
            <div className="tp-row">
              {watch && (
                <button className="tp-btn" onClick={() => watch(step)}>
                  <BookOpen size={14} />
                  看这一章
                </button>
              )}
              <button
                className="tp-btn"
                onClick={() => {
                  hold(step);
                  sync(step, true);
                  play(true);
                }}
              >
                <Film size={14} />
                普通画布实录
              </button>
            </div>
          </div>
          <div className="tp-seg tb-tabs" role="group" aria-label="工具栏步骤">
            {tabs.map((t, i) => (
              <button key={t} aria-pressed={i === step} onClick={() => jump(i)}>
                {t}
              </button>
            ))}
          </div>
          <div className="tb-status">
            <span>{message}</span>
            {step !== 4 && step < 6 && (
              <button className="tb-next" onClick={() => jump(step + 1)}>
                {tabs[step + 1]}
                <ArrowRight size={14} />
              </button>
            )}
          </div>
          {step === 4 && <Match visible={visible} index={role} choose={choose} />}
          <div className="tb-nodes" role="group" aria-label="选择素材">
            {list.map((item) => (
              <button key={item.id} aria-pressed={id === item.id} onClick={() => chooseNode(item.id)}>
                <img alt="" src={item.poster} />
                {item.name}
              </button>
            ))}
          </div>
          <div className="tb-work">
            <div className="tb-tools" role="group" aria-label={selected.name + '顶栏'}>
              <div className="tb-block">{actions.map(action)}</div>
              <div className="tb-fixed">
                <a href={selected.src} download={selected.file}>
                  <Download size={15} />
                  下载
                </a>
                <button
                  aria-label="更多操作"
                  title="更多操作"
                  aria-expanded={sheet === 'menu' || sheet === 'custom'}
                  ref={moreButton}
                  onClick={() => {
                    announce('');
                    if (sheet === 'menu' || sheet === 'custom') close();
                    else open('menu');
                  }}
                >
                  <Ellipsis size={20} />
                </button>
              </div>
            </div>
            <span className="tb-tell" role="status">
              {crop ? '横版尾帧 1280 × 720 · 原图保留' : tip || status}
            </span>
            <div className={'tb-canvas' + (sheet ? ' tb-open' : '') + (crop ? ' tb-wide' : '')}>
              {!crop && (
                <div className="tb-focus">
                  {id === 'clip' ? (
                    <video
                      src={toolbarClip}
                      muted
                      playsInline
                      controls
                      preload="metadata"
                      poster={selected.poster}
                      aria-label="拉花短片"
                    />
                  ) : (
                    <figure className={photo ? 'tb-photo' : ''}>
                      <img src={selected.poster} alt={selected.name} />
                      {photo && (
                        <button
                          aria-label="从右侧加号接出图片"
                          title="接出图片"
                          onClick={() => open('reference')}
                        >
                          <Plus size={17} />
                        </button>
                      )}
                    </figure>
                  )}
                  <small>
                    {id === 'model'
                      ? '3D 预览图 · 下载为 GLB'
                      : id === 'clip'
                        ? '本机样片 · 1280 × 720'
                        : id === 'still'
                          ? (still?.time !== undefined
                              ? '实取 ' + still.time.toFixed(3) + ' 秒'
                              : '预存尾帧') + ' · 1280 × 720'
                          : selected.name + ' · 上传素材'}
                  </small>
                </div>
              )}
              {sheet && (
                <div className="tb-panel" ref={panel} tabIndex={-1} role="region" aria-label="工具面板">
                  <div className="tp-row tp-sides tb-head">
                    <span>
                      {sheet === 'menu'
                        ? '更多操作'
                        : sheet === 'custom'
                          ? '自定义工具栏'
                          : sheet === 'reference'
                            ? '右侧加号 → 图片'
                            : selected.name}
                    </span>
                    <button aria-label="关闭工具面板" onClick={close}>
                      <X size={16} />
                    </button>
                  </div>
                  {section()}
                </div>
              )}
            </div>
          </div>
          {step === 4 && (
            <button className="tp-btn" onClick={() => jump(5)}>
              接一张新图 <ArrowRight size={15} />
            </button>
          )}
          {step === 3 && <p>同一浏览器可能沿用刚才的勾选。换设备、换浏览器或禁用站点存储时，请重新核对。</p>}
          <small>
            课堂只在本页练习。提取和裁剪在本机完成，其他工具只演示入口。不生成、不扣费。请在电脑上设置主站顶栏。
          </small>
        </>
      )}
    </section>
  );
}
