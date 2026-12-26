import { Check, ChevronRight, Download, Layers3, MonitorPlay, PencilLine } from 'lucide-react';
import { bloomStart, bloomEnd, bloomEditor, readLocal } from './data';
import './bloom.css';

const tasks = [
  {
    title: '只把花朵调成黑白',
    detail: '选中「花朵」，进入「调色」，将饱和度调到 −100，点「完成」。',
    step: 4,
  },
  { title: '把 05.24 改成 05.31', detail: '选「展期」，双击画面上的日期。手机上可用「编辑文字」。', step: 6 },
  { title: '单独交付花朵', detail: '选回「花朵」，打开「提取素材」，选择「当前效果」并下载 PNG。', step: 9 },
];
function results() {
  const saved = readLocal<unknown>('bloom.result', null);
  return tasks.map((_, i) => Array.isArray(saved) && saved[i] === true);
}
export const bloomResume = () => tasks.find((_, i) => !results()[i])?.step ?? 10;

export function BloomFiles() {
  return (
    <div className="bloom-files" aria-label="下载参考交付稿">
      <span>参考交付稿</span>
      {[
        [bloomEnd, '完整海报 PNG'],
        ['/learn/media/bloom-flower.png', '透明花朵 PNG'],
        ['/learn/kits/bloom-finished.psd', '分层稿 PSD'],
      ].map(([href, title]) => (
        <a href={href} key={href} download>
          <Download size={14} />
          {title}
        </a>
      ))}
    </div>
  );
}

export function Bloom({
  exercise,
  watch,
  start,
}: {
  exercise: boolean;
  watch?: (n: number) => void;
  start: () => void;
}) {
  const done = results();
  const count = done.filter(Boolean).length;
  return (
    <section className="bloom" aria-label="花展延期练习">
      {exercise ? (
        <div className="bloom-brief">
          <img src={count === 3 ? bloomEnd : bloomStart} alt={count === 3 ? '参考成品' : '初始样稿'} />
          <div className="bloom-assignment">
            <div>
              <span>
                <Layers3 size={16} />
                本机实操 · 0 金币
              </span>
              <strong aria-label="已完成的实操任务">{count} / 3</strong>
            </div>
            <h2>{count === 3 ? '三项都已完成' : '花展延期一周'}</h2>
            <ol>
              {tasks.map(({ title, detail, step }, i) => (
                <li key={step}>
                  <b className={done[i] ? 'done' : ''}>{done[i] ? <Check size={14} /> : i + 1}</b>
                  <div>
                    <strong>{title}</strong>
                    <p>{detail}</p>
                  </div>
                  {watch && (
                    <button
                      title={'看第 ' + step + ' 步'}
                      aria-label={'看第 ' + step + ' 步操作'}
                      onClick={() => watch(step - 1)}
                    >
                      <MonitorPlay size={17} />
                    </button>
                  )}
                </li>
              ))}
            </ol>
            <a href={bloomEditor} className="button main">
              <PencilLine size={16} />
              {count === 3 ? '打开我的练习稿' : count ? '继续编辑海报' : '打开图片编辑器'}
            </a>
            <p>练习稿含 3 个可编辑元素。点「保存修改」返回本课，进度只存于当前浏览器。</p>
          </div>
        </div>
      ) : (
        <>
          <div className="bloom-pair">
            <figure>
              <img src={bloomStart} alt="展期至 5 月 24 日的橙色花朵海报" />
              <figcaption>初稿 · 05.24</figcaption>
            </figure>
            <figure>
              <img src={bloomEnd} alt="展期延至 5 月 31 日，花朵灰度、标题保留蓝色的交付稿" />
              <figcaption>改稿 · 05.31</figcaption>
            </figure>
          </div>
          <div className="bloom-caption">
            <p>
              对照花朵、蓝色标题与右下角展期。
              <br />
              录屏展示 8 层画布稿，实操使用 3 层精简稿。
            </p>
            <button className="button main" onClick={start}>
              跟着改一版
              <ChevronRight size={16} />
            </button>
          </div>
        </>
      )}
      <BloomFiles />
    </section>
  );
}
