import { useState } from 'react';
import { ArrowLeftRight, ArrowRight, Check, Clipboard, Download, Play, RotateCcw } from 'lucide-react';
import { readLocal, writeLocal, type Lesson } from './data';
import './reference.css';

// The recording uses the original order. Only adapt the interactive coach.
export function flippedGuide(lesson: Lesson): Lesson {
  const swap = (s: string) => s.replace(/@image([12])/g, (_, n) => (n === '1' ? '@image2' : '@image1'));
  return {
    ...lesson,
    steps: lesson.steps.map(step =>
      step.prompt
        ? {
            ...step,
            body: step.body.replace('音箱在前、客厅在后', '客厅在前、音箱在后'),
            prompt: swap(step.prompt),
            items: step.items?.map(item => ({ ...item, detail: swap(item.detail) })),
          }
        : step,
    ),
  };
}

export const speakerEditor = '/learn/image-editor/?project=speaker';
export const speakerPoster = '/learn/kits/lesson03-speaker-poster.png';
export function savedReference() {
  const last = readLocal<string>('reference.completed', '');
  return last === 'forward' || last === 'reversed' ? last : '';
}
function SpeakerProject() {
  const saved = readLocal<unknown>('speaker.result', null);
  const count = Array.isArray(saved) ? saved.slice(0, 3).filter(value => value === true).length : 0;
  return (
    <section className="speaker-project" aria-label="音箱海报排版">
      <img src={speakerPoster} alt="参考海报「听见日常」，主标题居中，位于音箱上方的墙面留白处" />
      <div>
        <small>{count === 3 ? '排版已完成 · 3 / 3' : '延伸实操 · ' + count + ' / 3'}</small>
        <h3>用这张图做一张海报</h3>
        <p>把产品名换成「听见日常」，字号设为 100，隐藏副标题。下载 PNG 后点「保存修改」带回进度。</p>
        <div>
          <a className="button main" href={speakerEditor}>
            {count ? '继续排版' : '试做音箱海报'}
            <ArrowRight size={15} />
          </a>
          <a download href={speakerPoster}>
            <Download size={15} />
            参考成品
          </a>
        </div>
      </div>
    </section>
  );
}
const sources = [
  { name: '鼠尾草绿音箱', url: '/learn/media/lesson03-ref-subject.jpg' },
  { name: '原木客厅', url: '/learn/kits/lesson03-ref-scene.jpg' },
];
const result = '/learn/media/lesson03-result.jpg';
type Props = {
  exercise: boolean;
  reversed: boolean;
  reverse: (next: boolean) => void;
  start: () => void;
  move: (index: number) => void;
  watch?: (index: number) => void;
};

export function ReferenceDrill({ exercise, start, move, watch, reversed, reverse }: Props) {
  const [resumed] = useState(savedReference);
  const [multiple, setMultiple] = useState(!!resumed);
  const [roles, assign] = useState(resumed ? (reversed ? ['2', '1'] : ['1', '2']) : ['', '']);
  const [checked, check] = useState(!!resumed);
  const [copyLabel, label] = useState('复制分工指令');
  const images = reversed ? [sources[1], sources[0]] : sources;
  const correct = roles[0] === (reversed ? '2' : '1') && roles[1] === (reversed ? '1' : '2');
  const passed = multiple && checked && correct;
  const prompt =
    '把 @image' +
    roles[0] +
    ' 中的鼠尾草绿音箱放在 @image' +
    roles[1] +
    ' 的橡木茶几中央，宽度约占桌面的六分之一。保留旋钮和机身网孔，顺着窗光补上音箱底部的接触阴影。';
  function clear() {
    writeLocal('reference.completed', '');
    check(false);
    assign(['', '']);
    label('复制分工指令');
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(prompt);
      label('已复制');
    } catch {
      label('请选中上方指令复制');
    }
  }
  const sourceView = images.map(({ name, url }, index) => {
    const off = exercise && !multiple && index === 1;
    return (
      <figure key={name} className={off ? 'off' : ''}>
        <img src={url} alt={name} />
        <span>@image{index + 1}</span>
        {off && <b>超出上限</b>}
      </figure>
    );
  });
  if (!exercise)
    return (
      <>
        <section className="ref-pair" aria-label="两张参考图与合成样片">
          <div>{sourceView}</div>
          <ArrowRight size={20} aria-hidden />
          <img src={result} alt="音箱在原木客厅茶几上的合成样片" />
        </section>
        <div className="ref-caption">
          <div>
            <strong>把音箱放进客厅</strong>
            <p>对照两张参考图，检查旋钮、透视和投影。</p>
          </div>
          <button onClick={start} className="button main">
            试着分配参考图 <ArrowRight size={15} />
          </button>
        </div>
        <SpeakerProject />
      </>
    );
  return (
    <>
      {new URLSearchParams(location.search).has('poster') && <SpeakerProject />}
      <section className="ref-lab" aria-label="参考图分工练习">
        <div className="ref-heading">
          <strong>让两张图都生效</strong>
          <button
            onClick={() => {
              clear();
              setMultiple(false);
              reverse(false);
              move(5);
            }}
          >
            <RotateCcw size={14} />
            重来
          </button>
        </div>
        <div className="ref-settings">
          <div>
            {['单图输入', '支持多图'].map((name, i) => (
              <button
                key={name}
                aria-pressed={multiple === !!i}
                onClick={() => {
                  if (multiple !== !!i) clear();
                  setMultiple(!!i);
                  move(i ? 6 : 5);
                }}
              >
                {name}
              </button>
            ))}
          </div>
          <button
            onClick={() => {
              reverse(!reversed);
              clear();
              move(multiple ? 6 : 5);
            }}
          >
            <ArrowLeftRight size={15} />
            调换顺序
          </button>
        </div>
        <div className="ref-photos">{sourceView}</div>
        <p role="status">
          {!multiple
            ? '只读入了第一张图。切到「支持多图」，再给音箱和客厅各分配一张图。'
            : passed
              ? '分工正确。对照样片，看看音箱底部的阴影有没有贴合桌面。'
              : !checked
                ? '两张图都已生效。按当前顺序选择来源。'
                : roles[0] === roles[1]
                  ? '两处用了同一张图。请给商品和环境各选一张。'
                  : '商品和环境选反了。请核对缩略图左上角的编号。'}
        </p>
        {multiple && (
          <div className="ref-roles">
            {['音箱来自', '客厅来自'].map((role, i) => (
              <label key={role}>
                {role}
                <select
                  value={roles[i]}
                  onChange={e => {
                    writeLocal('reference.completed', '');
                    assign(roles.map((v, j) => (i === j ? e.target.value : v)));
                    check(false);
                    label('复制分工指令');
                    move(7);
                  }}
                >
                  <option value="">选择图片</option>
                  <option value="1">@image1</option>
                  <option value="2">@image2</option>
                </select>
              </label>
            ))}
            <button
              className="button main"
              disabled={roles.includes('')}
              onClick={() => {
                writeLocal('reference.completed', correct ? (reversed ? 'reversed' : 'forward') : '');
                check(true);
                move(correct ? 10 : 6);
              }}
            >
              {passed && <Check size={14} />}检查分工
            </button>
          </div>
        )}
        {passed && (
          <div className="ref-output">
            <img src={result} alt="茶几与音箱的合成样片" />
            <div>
              <p>{prompt}</p>
              <button className="button subtle" onClick={copy}>
                <Clipboard size={15} />
                {copyLabel}
              </button>
            </div>
          </div>
        )}
        <footer>
          <span>本地演练 · 使用预制样片，不消耗金币</span>
          {watch && (
            <button onClick={() => watch(passed ? 10 : multiple ? 6 : 5)}>
              <Play size={14} />
              看这一步
            </button>
          )}
        </footer>
      </section>
      {!new URLSearchParams(location.search).has('poster') && <SpeakerProject />}
    </>
  );
}
