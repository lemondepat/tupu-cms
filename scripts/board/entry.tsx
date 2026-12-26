// This module is resolved under the sibling's src/practice only during sync-board.
import { useState, useEffect, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import '../styles.css';
import '../skin-liquid.css';
import { SketchBoard } from '../components/board/SketchBoard';
import { TooltipViewport } from '../components/ui/Tooltip';
import { ToastViewport } from '../components/ui/Toast';
import { loadBoardDraft, clearBoardDraft } from '../lib/board/boardCache';
import { applyTheme } from '../lib/account/themePrefs';
import './SketchClass.css';

let dark = matchMedia('(prefers-color-scheme: dark)').matches;
try {
  dark = JSON.parse(localStorage.getItem('tupu.learn.dark') ?? String(dark)) === true;
} catch {}
applyTheme({ mode: dark ? 'dark' : 'light' });
const course = '/academy/course-design-sketch-board?drill=1';
const tableCourse = '/academy/course-design-inpaint-refine?drill=1';
const choices = [
  {
    id: 'table',
    title: '窗边早餐',
    src: '/learn/media/lesson08-before.jpg',
    hint: '用矩形标出水瓶。换蓝色，用套索沿右下长影点一圈，回车收口。',
  },
  {
    id: 'trace',
    title: '台灯线稿',
    src: '/learn/media/lesson07-sketch.jpg',
    hint: '用套索圈住灯罩，回车闭合。再用箭头标明拉丝金属的方向。',
  },
  {
    id: 'blank',
    title: '白纸起稿',
    src: null,
    hint: '先选 4:3。打开网格，画两个椭圆。笔划中途按住 Shift，拉直灯杆。',
  },
  {
    id: 'photo',
    title: '效果图批注',
    src: '/learn/media/lesson07-render.jpg',
    hint: '点「文字」注释接头，再试「图层」里的眼睛。检查批注有没有消失。',
  },
] as const;
type Sheet = (typeof choices)[number];
type Check = {
  annotated: string;
  prompt: string;
  target: 'new' | 'self';
  outlet: 'region' | 'full';
  width: number;
  height: number;
  transparent: boolean;
  kinds: string[];
};
type Print = {
  id: number;
  name: string;
  src: string;
  sheet: Sheet;
  width: number;
  height: number;
  check?: Check;
};
const url = new URL(location.href);
const start = choices.find((x) => x.id === url.searchParams.get('sheet'));
const breakfast = start?.id === 'table';
const boardId = (s: Sheet) => 'academy-sketch-' + s.id;
function describe(s: Sheet) {
  const draft = loadBoardDraft(boardId(s));
  if (!draft) return '';
  return (
    draft.layers.length + ' 层 · ' + draft.layers.reduce((n, l) => n + l.marks.length, 0) + ' 个标记'
  );
}
function CheckNote({ job }: { job: Check }) {
  const region = job.outlet === 'region';
  return (
    <>
      <div className="sb-kicker">
        本机预检 · 模拟{region ? '改选中区域' : '整张重画'} · {job.kinds.length} 个标记
      </div>
      <h2>提交前，先看这张图</h2>
      <p>你写的描述</p>
      <blockquote>{job.prompt}</blockquote>
      <p>
        {region
          ? '这张标记图会带上你画的线。套索轮廓是给模型看的提示，不能保证圈外像素一丝不变。请写清哪些细节要保留，哪些记号要去掉。'
          : '整张重画时会参考可见笔迹与贴图。网格和透视参考线不会出现在提交图里，主体轮廓需要再次核对。'}
      </p>
      {job.target === 'self' && (
        <p>
          <b>留意「覆盖本图」</b>。主站生成会改变当前节点的内容。想并排比较，请改选「新建节点」。
        </p>
      )}
      {job.transparent && (
        <p>你已选择透明背景。它只影响支持此选项的模型输出，下载的画板 PNG 会保留当前底图。</p>
      )}
      <p className="sb-kicker">
        这里保留标记供你练习，没有上传、覆盖或生成图片。主站发起生成前请先另存需要的草稿。
      </p>
    </>
  );
}
function TableNote({ item }: { item: Print }) {
  const [message, tell] = useState('');
  const check = item.check;
  function back() {
    if (!check) return;
    try {
      sessionStorage.setItem(
        'tupu.table.receipt',
        JSON.stringify({
          prompt: check.prompt.slice(0, 500),
          region: check.outlet === 'region',
          copy: check.target === 'new',
          count: check.kinds.length,
        }),
      );
      location.assign(tableCourse + '&step=12');
    } catch {
      tell('请先下载标注图。当前浏览器不允许带回检查结果。');
    }
  }
  return (
    <>
      <p className="sb-kicker">
        想保留本页图层，请留在这个页面。返回课堂前请先下载标注图，画板里的图层和图片不会随你返回。
      </p>
      {check && (
        <button className="sb-next" onClick={back}>
          带检查结果回课堂 →
        </button>
      )}
      {message && <p role="status">{message}</p>}
    </>
  );
}
function Studio() {
  const [sheet, open] = useState<Sheet | undefined>(start);
  const [prints, list] = useState<Print[]>([]);
  const [at, focus] = useState(0);
  const [confirm, ask] = useState<Sheet>();
  const order = useRef(0);
  const files = useRef(new Set<string>());
  const shown = prints.find((x) => x.id === at) || prints[0];
  function change(to?: Sheet) {
    ask(undefined);
    open(to);
    if (to) url.searchParams.set('sheet', to.id);
    else url.searchParams.delete('sheet');
    history.replaceState(null, '', url);
    if (!to) requestAnimationFrame(() => document.querySelector('.sb-home')?.scrollTo(0, 0));
  }
  function keep(src: string, width: number, height: number, check?: Check) {
    const id = ++order.current;
    const name = sheet!.title + '-' + (check ? '输入预览' : '画板') + '-' + String(id).padStart(2, '0');
    list((prev) => [{ id, name, src, sheet: sheet!, width, height, check }, ...prev]);
    focus(id);
  }
  async function flatten(image: Blob) {
    const im = await createImageBitmap(image);
    const src = URL.createObjectURL(image);
    files.current.add(src);
    keep(src, im.width, im.height);
    im.close();
  }
  function remove(item: Print) {
    if (files.current.delete(item.src)) URL.revokeObjectURL(item.src);
    list((prev) => prev.filter((x) => x.id !== item.id));
  }
  useEffect(
    () => () => {
      for (const file of files.current) URL.revokeObjectURL(file);
    },
    [],
  );
  return (
    <>
      {sheet ? (
        <SketchBoard
          nodeId={boardId(sheet)}
          src={sheet.src}
          onCancel={() => change()}
          onAddToCanvas={flatten}
          onSubmit={(record) => {
            const checked = record as unknown as Check;
            keep(checked.annotated, checked.width, checked.height, checked);
            change();
          }}
        />
      ) : (
        <main className="sb-home">
          <div className="sb-inner">
            <header>
              <a href={breakfast ? tableCourse + '&step=5' : course} target="_blank" rel="noreferrer">
                {breakfast ? '窗边早餐修图课 ↗' : '台灯草图课 ↗'}
              </a>
              <span>学院练习 · 仅在本机</span>
            </header>
            {shown ? (
              <section className="sb-output" aria-label="本页作品">
                <div>
                  <img className="sb-print" src={shown.src} alt={shown.name} />
                  <div className="sb-rail">
                    {prints.map((x) => (
                      <button
                        key={x.id}
                        aria-pressed={shown === x}
                        aria-label={'查看' + x.name}
                        onClick={() => focus(x.id)}
                      >
                        <img src={x.src} alt="" />
                      </button>
                    ))}
                  </div>
                </div>
                <div className="sb-copy">
                  {shown.check ? (
                    <CheckNote job={shown.check} />
                  ) : (
                    <>
                      <div className="sb-kicker">已加入本页作品</div>
                      <h2>这份 PNG 里有什么？</h2>
                      <p>
                        下载后放大检查{breakfast ? '水瓶和长影' : '灯罩和底座'}
                        。隐藏的笔迹和透视辅助线不会打印，能看见的标注与底图已经合在一张图里。
                      </p>
                      <p>
                        要移动箭头或改文字，请回到原画板。即使选择「覆盖本图」，「加入画布」也会单独留下一份平面图。
                      </p>
                    </>
                  )}
                  <strong>
                    {shown.name} · {shown.width} × {shown.height}
                  </strong>
                  <div className="sb-links">
                    <a className="sb-strong" download={shown.name + '.png'} href={shown.src}>
                      下载 PNG ↓
                    </a>
                    <button onClick={() => change(shown.sheet)}>回到原画板</button>
                    <button onClick={() => remove(shown)}>移出本页</button>
                  </div>
                  {breakfast ? (
                    <TableNote item={shown} />
                  ) : (
                    <>
                      <p className="sb-kicker">
                        先下载这张
                        PNG。回到台灯设计室，在「交付」中选入批注。图纸只留在这里，记得在刷新前保存。
                      </p>
                      <a className="sb-next" href={course + '&step=15'} target="_blank" rel="noreferrer">
                        打开一份新提案 ↗
                      </a>
                    </>
                  )}
                </div>
              </section>
            ) : (
              <>
                <h1>{breakfast ? '窗边早餐画板' : '台灯画板'}</h1>
                <p>
                  选一张纸，动手画或标注。点「加入画布」后，关闭画板就能在这里下载
                  PNG。点「检查输入」可预览标记和描述。触屏上可左右滑动工具栏。
                </p>
              </>
            )}
            <section className="sb-choices" aria-label="选择画板">
              {choices
                .filter((paper) => (paper.id === 'table') === breakfast)
                .map((paper) => {
                  const saved = describe(paper);
                  return (
                    <article key={paper.id}>
                      <button onClick={() => change(paper)}>
                        {paper.src ? (
                          <img src={paper.src} alt="" />
                        ) : (
                          <span className="sb-grid">＋</span>
                        )}
                        <b>
                          {saved ? '续画' : '打开'}
                          {paper.title}　↗
                        </b>
                        <span>{paper.hint}</span>
                      </button>
                      {saved && (
                        <div className="sb-draft">
                          <small>{saved}</small>
                          {confirm === paper ? (
                            <>
                              <button onClick={() => ask(undefined)}>取消</button>
                              <button
                                onClick={() => {
                                  clearBoardDraft(boardId(paper));
                                  ask(undefined);
                                }}
                              >
                                确认清空
                              </button>
                            </>
                          ) : (
                            <button onClick={() => ask(paper)}>重置画板</button>
                          )}
                        </div>
                      )}
                    </article>
                  );
                })}
            </section>
            <p className="sb-foot">
              本页用主站画板练习绘图。生成与回传只做预检，不连接账号或模型。关板后会在本页保留图层，文字描述和撤销历史不保留。刷新或离开会清空本页作品，记得先下载。
            </p>
          </div>
        </main>
      )}
      <ToastViewport />
      <TooltipViewport />
    </>
  );
}
createRoot(document.getElementById('root')!).render(<Studio />);
