import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  FileArchive,
  Maximize2,
  RotateCcw,
  X,
} from 'lucide-react';
import { readLocal, writeLocal } from './data';
import {
  clean,
  copyScene,
  examples,
  lightScene,
  names,
  readBook,
  pitchRequest,
  pitchSource,
  proposalKit,
  reviewPitch,
  sceneImage,
  scenes,
  type Pitch,
  type Scene,
} from './agent-model';
import { drawSlide, loadPhoto, photoBlob } from './pitch-slide';
import { kitArchive } from './canvas-kit';
import './agent.css';

const pref = 'pitch.speaker.v1';
export const setPitchTab = (plugin: boolean) => writeLocal(pref + '.tab', plugin ? 1 : 0);
export const pitchResume = () => (readLocal<number>(pref + '.tab', 0) === 1 ? 4 : 3);
// Use two separate practice inputs so the lesson’s different scene rules are visible.
function RequestPreview({ scene, light }: { scene: Scene; light: string }) {
  const [brief, setBrief] = useState(() => pitchRequest(scene));
  const copy = copyScene(brief),
    image = lightScene(light);
  return (
    <details>
      <summary>试改文案需求，看看会回放哪一版</summary>
      <label>
        给灵感 Agent 的需求
        <textarea
          aria-label="试写文案需求"
          value={brief}
          rows={3}
          maxLength={300}
          onChange={e => setBrief(e.target.value)}
        />
      </label>
      <div className="agent-actions">
        {['午后阅读', '餐厅', '双人晚餐'].map(name => (
          <button
            key={name}
            className="agent-link"
            onClick={() => setBrief(pitchRequest('reading').replace('午后阅读', name))}
          >
            试试「{name}」
          </button>
        ))}
      </div>
      {brief.trim() && (
        <div role="status" data-alert={copy !== image} className="agent-hint">
          <span>
            文案回放「{examples[copy].title}」，当前布光对应{names[image]}图。
            {copy !== image ? '两处的场景不同。' : ''}
          </span>
        </div>
      )}
      <p>
        第六课的文案只匹配「晚餐」，布光还匹配「餐厅」「餐桌」。这里仅演示关键词匹配，在下方修改提案成稿。
      </p>
    </details>
  );
}
type Props = { exercise: boolean; start: () => void; move: (i: number) => void; watch?: (i: number) => void };
export function AgentPitch({ exercise, start, move, watch }: Props) {
  const [book, update] = useState(() => readBook(readLocal(pref, null)));
  const [tab, which] = useState(() => (pitchResume() === 4 ? 1 : 0));
  const [sample, preview] = useState<Scene>(book.current);
  const [fetching, busy] = useState(false),
    [attempt, retry] = useState(0);
  const [status, tell] = useState(''),
    [loaded, ready] = useState(''),
    [failed, fail] = useState(false);
  const surface = useRef<HTMLCanvasElement>(null);
  const [present, setPresent] = useState<Scene>();
  const modal = useRef<HTMLDialogElement>(null);
  const screenRef = useRef<HTMLCanvasElement>(null);
  const scene = exercise ? book.current : sample;
  const item = exercise ? book[scene] : examples[scene];
  const shot = lightScene(item.light);
  const issue = reviewPitch(scene, item);
  const key = JSON.stringify([scene, item]);
  const [photos, images] = useState<HTMLImageElement[]>();
  useEffect(() => {
    let current = true;
    fail(false);
    Promise.all([loadPhoto(pitchSource), ...scenes.map(s => loadPhoto(sceneImage(s)))])
      .then(data => {
        if (current) images(data);
      })
      .catch(() => {
        if (current) fail(true);
      });
    return () => {
      current = false;
    };
  }, [attempt]);
  useEffect(() => {
    if (!photos || !surface.current) return;
    try {
      drawSlide(surface.current, scene, item, photos[1 + scenes.indexOf(shot)], photos[0]);
      ready(key);
    } catch {
      fail(true);
    }
  }, [key, photos]);
  useEffect(() => {
    if (!photos || !present) return;
    const c = screenRef.current;
    if (!c) return;
    const p = exercise ? book[present] : examples[present];
    drawSlide(c, present, p, photos[1 + scenes.indexOf(lightScene(p.light))], photos[0]);

    if (modal.current && !modal.current.open) modal.current.showModal();
  }, [present, photos]);
  const disabled = fetching || loaded !== key || failed;
  function store(next: typeof book) {
    tell('');
    writeLocal(pref, next);
    update(next);
  }
  function choose(s: Scene) {
    preview(s);
    if (exercise) {
      store({ ...book, current: s });
      move(tab ? 4 : 3);
    }
  }
  function select(n: number) {
    setPitchTab(n === 1);
    which(n);
    move(n ? 4 : 3);
  }
  function change(patch: Partial<Pitch>) {
    store({ ...book, [scene]: { ...item, ...patch } });
  }
  function save(file: Blob, name: string) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(file);
    a.download = names[scene] + '-' + name;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(a.href), 30000);
  }
  async function download(zip: boolean) {
    const canvas = surface.current;
    if (disabled || issue || !canvas) return;
    busy(true);
    tell('正在整理提案…');
    try {
      if (zip) {
        const bytes = await kitArchive(proposalKit(scene, item));
        save(new Blob([new Uint8Array(bytes)], { type: 'application/zip' }), '画布素材.zip');
      } else save(await photoBlob(canvas), '音箱提案.png');
      tell(zip ? '已打包产品、场景、文案与布光提示词。' : '已导出 1920 × 1080 提案。');
      move(8);
    } catch {
      tell('未能整理文件，请确认示例图片已加载后重试。');
    } finally {
      busy(false);
    }
  }
  function open() {
    setPresent(scene);
    if (exercise) move(6);
  }
  function flip() {
    setPresent(p => (p === 'reading' ? 'dinner' : 'reading'));
  }
  function leave() {
    setPresent(undefined);
    if (exercise) move(7);
  }
  const other = present === 'reading' ? 'dinner' : 'reading';
  const otherIssue = exercise && reviewPitch(other, book[other]);
  return (
    <section className="agent-lab pitch" aria-label="音箱提案工作台">
      <header>
        <strong>{exercise ? '一页商品提案' : '同一台音箱的两种日常'}</strong>
        <div className="agent-tabs">
          {scenes.map(s => (
            <button key={s} disabled={fetching} aria-pressed={scene === s} onClick={() => choose(s)}>
              {names[s]}
            </button>
          ))}
        </div>
      </header>
      <div className="pitch-art">
        <canvas
          ref={surface}
          role="img"
          aria-label={names[scene] + '提案 · ' + clean(item.title) + '。' + clean(item.body)}
          width="1920"
          height="1080"
        />
        {failed ? (
          <button onClick={() => retry(n => n + 1)}>重试加载素材</button>
        ) : !photos ? (
          <span>正在准备提案…</span>
        ) : null}
        {!disabled && !issue && (
          <button className="pitch-large" aria-label="预演提案" onClick={open}>
            <Maximize2 size={15} />
            预演
          </button>
        )}
      </div>
      {!exercise ? (
        <>
          <p>先看光线落在哪里，再听标题读起来的节奏。两张场景图是主站练习样图，整页排版在浏览器里完成。</p>
          <div className="agent-actions">
            <button
              className="button main"
              onClick={() => {
                store({ ...book, current: scene });
                start();
              }}
            >
              改一版提案 <ArrowRight size={15} />
            </button>
            {watch && (
              <button className="button subtle" onClick={() => watch(3)}>
                看文案如何上画布
              </button>
            )}
          </div>
        </>
      ) : (
        <>
          <div className="agent-bar">
            <div className="agent-tabs">
              <button aria-pressed={!tab} onClick={() => select(0)}>
                商品文案
              </button>
              <button aria-pressed={!!tab} onClick={() => select(1)}>
                布光插件
              </button>
            </div>
            <button className="agent-link" onClick={() => change(examples[scene])}>
              <RotateCcw size={14} />
              恢复这一版
            </button>
          </div>
          <fieldset disabled={fetching}>
            {!tab ? (
              <>
                <RequestPreview key={scene} scene={scene} light={item.light} />
                <label>
                  标题 <small>{[...item.title].length} / 10</small>
                  <input
                    aria-label="提案标题"
                    value={item.title}
                    maxLength={24}
                    onChange={e => change({ title: e.target.value })}
                  />
                </label>
                <label>
                  正文 <small>{[...item.body].length} / 50</small>
                  <textarea
                    aria-label="提案正文"
                    rows={3}
                    maxLength={110}
                    value={item.body}
                    onChange={e => change({ body: e.target.value })}
                  />
                </label>
              </>
            ) : (
              <>
                <label>
                  插件名
                  <input
                    aria-label="练习插件名"
                    maxLength={80}
                    value={item.plugin}
                    onChange={e => change({ plugin: e.target.value })}
                  />
                </label>
                <label>
                  布光提示词
                  <textarea
                    aria-label="布光提示词"
                    rows={3}
                    maxLength={360}
                    value={item.light}
                    onChange={e => change({ light: e.target.value })}
                  />
                </label>
                <p>
                  这两张预制样图按主站演练规则切换。出现「晚餐」「餐桌」或「餐厅」时用晚餐图，其余用阅读图。编辑文字不会重新生成图片。
                </p>
                <div className="agent-actions">
                  {scenes.map(s => (
                    <button
                      className="agent-link"
                      key={s}
                      onClick={() => {
                        change({ light: examples[s].light, plugin: examples[s].plugin });
                        move(5);
                      }}
                    >
                      套用{names[s]}布光
                    </button>
                  ))}
                </div>
              </>
            )}
          </fieldset>
          <div className="agent-hint" data-alert={!!issue} role="status">
            {!issue && <Check size={16} />}
            <span>{issue || status || '字数和场景词已核对。预演时看一下文案是否符合画面。'}</span>
            {shot !== scene && (
              <button
                onClick={() => {
                  change({ light: examples[scene].light });
                  select(1);
                }}
              >
                恢复匹配布光
              </button>
            )}
          </div>
          <div className="agent-actions">
            <button className="button main" disabled={disabled || !!issue} onClick={() => download(false)}>
              <Download size={15} />
              下载提案 PNG
            </button>
            <button className="button subtle" disabled={disabled || !!issue} onClick={() => download(true)}>
              <FileArchive size={15} />
              画布素材 ZIP
            </button>
            {watch && (
              <button className="agent-link" onClick={() => watch(tab ? 5 : 3)}>
                <BookOpen size={14} />
                看第 {tab ? 6 : 4} 步
              </button>
            )}
          </div>
          <small>
            两个版本在当前浏览器分别保存。预演只在本页展示。管理员可导入画布
            ZIP，其他人可解压取用图片和文字。布光提示词保存为文本。
          </small>
        </>
      )}
      <dialog
        className="pitch-screen"
        ref={modal}
        aria-label="本机提案预演"
        onClose={leave}
        onKeyDown={e => {
          if (present && !otherIssue && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
            e.preventDefault();
            flip();
          }
        }}
      >
        <canvas ref={screenRef} role="img" aria-label={present ? names[present] + '预演' : ''} />
        <div>
          <span>本机预演 · {present && names[present]}</span>
          {!otherIssue && (
            <button onClick={flip}>
              <ChevronLeft size={15} />看{names[other]}
              <ChevronRight size={15} />
            </button>
          )}
          <button aria-label="退出预演" onClick={() => modal.current?.close()}>
            <X size={17} />
            退出
          </button>
        </div>
      </dialog>
    </section>
  );
}
