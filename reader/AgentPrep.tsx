import { useRef, useState } from 'react';
import { AtSign, ArrowRight, BookOpen, Check, Download, ImageIcon, RotateCcw, X } from 'lucide-react';
import { readLocal, writeLocal } from './data';
import { agentBrief, planFeedback, referenceName } from './agent-model';
import './agent.css';

const sources = [
  { label: referenceName, src: '/learn/media/wn-layer-bloom-poster.jpg' },
  { label: '产品棚拍 · 鼠尾草绿音箱', src: '/learn/media/lesson03-ref-subject.jpg' },
];
const pref = 'agent.bloom.v1';
const base = { text: agentBrief, node: '', manual: false, reviewed: false, receipt: false };
function resume() {
  const p = readLocal(pref, base);
  if (
    typeof p.text !== 'string' ||
    p.text.length > 500 ||
    ![...sources.map(s => s.label), ''].includes(p.node)
  )
    return base;
  return {
    text: p.text,
    node: p.node,
    manual: p.manual === true,
    reviewed: p.reviewed === true,
    receipt: p.receipt === true,
  };
}
export const openBrief = () => writeLocal(pref, { ...resume(), receipt: false });
export const prepResume = () => (resume().receipt ? 3 : resume().node ? 7 : 5);
const records = [
  {
    name: '失败 1/3',
    note: '横幅生成失败，提示画幅设置不合适。开屏已经出图，转场还在等待。',
    states: ['失败', '已完成', '受阻'],
    choices: ['重新发送整套任务，争取一次完成', '保留开屏，修正横幅的画幅设置，只重试横幅'],
    answer: 1,
    why: '1/3 指三步中完成了一步。先核对已有结果，修改失败项的实际输入。重新发整套任务可能让成功的步骤再跑一次。',
  },
  {
    name: '部分完成 1/3',
    note: '横幅换成了两种构图，其中 1/2 个生成任务成功。',
    states: ['部分完成', '已完成', '受阻'],
    choices: ['打开横幅，核对已生成的版本，只处理缺少的构图', '把 1/3 理解为只拿到了一张图，所有横幅都重做'],
    answer: 0,
    why: '总进度数的是步骤，节点里的 1/2 才是该步的生成结果。先检查具体哪份缺失。部分完成时，这一轮不会自动重跑整个节点。',
  },
  {
    name: '已中止 1/2',
    note: '操作结果未能送达。对话停止了，画布上却多了一条横幅提示词。',
    states: ['已写入', '待核对'],
    choices: ['把刚才的要求再发一遍', '先看节点和任务进度，确认没有在跑的任务再补缺项'],
    answer: 1,
    why: '回执没有送达时，改动也可能已生效。停止对话不会撤销已写入的内容。核对画布和任务状态后再决定下一步。',
  },
];
function ReceiptLab() {
  const key = pref + '.receipts';
  const [answers, answer] = useState<number[]>(() => {
    const data = readLocal<unknown>(key, []);
    return Array.isArray(data) && data.length <= records.length && data.every(v => v === 1 || v === 0)
      ? data
      : [];
  });
  const [i, select] = useState(() => {
    const incomplete = records.findIndex((q, index) => answers[index] !== q.answer);
    return incomplete < 0 ? records.length - 1 : incomplete;
  });
  const question = records[i],
    choice = answers[i],
    right = choice === question.answer;
  const total = records.filter((q, j) => answers[j] === q.answer).length;
  return (
    <section className="receipt" aria-label="模拟任务回执">
      <div className="agent-bar">
        <strong>回执练习 · {i + 1} / 3</strong>
        <small>答对 {total} / 3</small>
      </div>
      <div className="receipt-flow">
        <b>{question.name}</b>
        {question.states.map((state, j) => (
          <div key={j}>
            <span>{['官网横幅', '手机开屏', '转场视频'][j]}</span>
            <span data-done={['已写入', '已完成'].includes(state)}>{state}</span>
          </div>
        ))}
      </div>
      <p>{question.note}</p>
      <h3>接下来你会怎么做？</h3>
      {question.choices.map((text, j) => (
        <button
          className="receipt-option"
          key={j}
          aria-pressed={choice === j}
          onClick={() => {
            const next = answers.slice();
            next[i] = j;
            answer(next);
            writeLocal(key, next);
          }}
        >
          <b>{j ? 'B' : 'A'}</b>
          {text}
        </button>
      ))}
      {choice !== undefined && (
        <div className="agent-hint" data-alert={!right} role="status">
          {right ? '判断正确。' : '再想一想。'}
          {question.why}
        </div>
      )}
      <div className="agent-actions">
        <button className="button subtle" disabled={!i} onClick={() => select(i - 1)}>
          上一题
        </button>
        {i < 2 ? (
          <button className="button main" disabled={!right} onClick={() => select(i + 1)}>
            下一题
            <ArrowRight size={15} />
          </button>
        ) : total === 3 ? (
          <a className="button main" href="/academy/course-basics-inspire-agent?drill=1">
            试做商品提案
            <ArrowRight size={15} />
          </a>
        ) : null}
      </div>
      <div className="agent-actions">
        <button
          className="agent-link"
          onClick={() => {
            writeLocal(key, []);
            answer([]);
            select(0);
          }}
        >
          <RotateCcw size={14} />
          重新答题
        </button>
      </div>
      <small>题目使用模拟回执。答案保存在当前浏览器，不会执行生成任务。</small>
    </section>
  );
}
function PlanCard() {
  return (
    <div className="plan-preview" aria-label="花展两版构图示意">
      <div className="plan-wide">
        <img alt="" src="/learn/kits/poppy.png" />
        <b>Bloom</b>
        <span>植物艺术展</span>
        <small>16:9　官网横幅</small>
      </div>
      <div className="plan-vertical">
        <b>Bloom</b>
        <img alt="" src="/learn/kits/poppy.png" />
        <small>9:16　手机开屏</small>
      </div>
    </div>
  );
}
type Props = { exercise: boolean; start: () => void; move: (i: number) => void; watch?: (i: number) => void };
export function AgentPrep({ exercise, start, move, watch }: Props) {
  const [p, update] = useState(resume);
  const [show, pick] = useState(false);
  const [current, highlight] = useState(0);
  const editor = useRef<HTMLTextAreaElement>(null);
  const [limitError, setError] = useState('');
  const label = sources.find(s => s.label === p.node);
  const issues = planFeedback(p.text, p.node, p.manual);
  const success = p.reviewed && issues.length === 0;
  function set(change: Partial<typeof base>, step: number) {
    const state = { ...p, reviewed: false, ...change };
    setError('');
    update(state);
    writeLocal(pref, state);
    move(step);
  }
  function add(node: string) {
    let text = p.text;
    const cursor = editor.current?.selectionStart || 0;
    const insert = cursor > 0 && text[cursor - 1] === '@';
    if (insert) text = text.slice(0, cursor - 1) + text.slice(cursor);
    const existing = sources.find(s => text.includes('@' + s.label));
    if (existing) text = text.replace('@' + existing.label, '@' + node);
    else if (insert) text = text.slice(0, cursor - 1) + '@' + node + ' ' + text.slice(cursor - 1);
    else text = '@' + node + ' ' + text.trim();
    if (text.length > 500) {
      setError('草稿已经接近 500 字。请先删减几句话，再引用素材。');
      pick(false);
      return;
    }
    set({ node, text }, 6);
    pick(false);
    editor.current?.focus();
  }
  function download() {
    const body = [
      '花展延展 · 发送前检查单',
      '',
      '一、在输入框下方选择手动确认。对话仍可能产生费用。',
      '二、从 @ 候选列表选择「' + referenceName + '」，检查是否有素材标签。复制文字不会保留引用。',
      '三、确认已有画布上没有同名或前缀相同的素材。',
      '',
      '需求草稿',
      p.text,
      '',
      '核对交付物',
      '官网横幅 16:9　虞美人在左，右侧给标题留白',
      '手机开屏 9:16　保留品牌蓝与花瓣轮廓',
      '先检查方案，再决定是否生成。',
    ].join('\r\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([body], { type: 'text/plain;charset=utf-8' }));
    a.download = '花展-发送前检查单.txt';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 30000);
  }
  return (
    <section className="agent-lab" aria-label="花展需求练习">
      <header>
        <strong>{exercise ? '花展延展任务' : '一张海报，两个版位'}</strong>
        {exercise && (
          <div className="agent-tabs">
            <button
              aria-pressed={!p.receipt}
              onClick={() => set({ receipt: false, reviewed: p.reviewed }, 5)}
            >
              发送前检查
            </button>
            <button aria-pressed={p.receipt} onClick={() => set({ receipt: true, reviewed: p.reviewed }, 3)}>
              读懂回执
            </button>
          </div>
        )}
      </header>
      {!exercise ? (
        <>
          <PlanCard />
          <p>
            市场部需要官网横幅和手机开屏。两张都保留花朵和品牌蓝，横幅右侧给标题留白。上面是本地排版示意。
          </p>
          <div className="agent-actions">
            <button className="button main" onClick={start}>
              核对 Agent 指令 <ArrowRight size={15} />
            </button>
            {watch && (
              <button className="button subtle" onClick={() => watch(6)}>
                看素材引用演示
              </button>
            )}
          </div>
        </>
      ) : p.receipt ? (
        <ReceiptLab />
      ) : (
        <>
          <div className="agent-task">
            <img alt="花展海报原稿" src={sources[0].src} />
            <div>
              <b>先出清单，确认后再出图</b>
              <p>请核对草稿引用的海报，以及是否已关掉自动生成。正文中已经有海报的名字。</p>
            </div>
          </div>
          <div className="agent-composer">
            {label ? (
              <div className="bound-asset">
                <ImageIcon size={15} />
                {label.label}
                <button
                  aria-label="移除引用"
                  onClick={() => set({ node: '', text: p.text.replace('@' + label.label, '') }, 6)}
                >
                  <X size={14} />
                </button>
              </div>
            ) : (
              <small>尚未选中素材</small>
            )}
            <textarea
              aria-label="花展需求草稿"
              ref={editor}
              value={p.text}
              maxLength={500}
              rows={4}
              onChange={e => {
                const text = e.target.value;
                set({ text, node: p.node && text.includes('@' + p.node) ? p.node : '' }, 7);
                pick(text[e.target.selectionStart - 1] === '@');
                highlight(0);
              }}
              onKeyDown={e => {
                if (!show || e.nativeEvent.isComposing) return;
                if (e.key === 'Escape') pick(false);
                if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                  e.preventDefault();
                  highlight(1 - current);
                }
                if (e.key === 'Enter' || e.key === 'Tab') {
                  e.preventDefault();
                  add(sources[current].label);
                }
              }}
            />
            <div className="agent-bar">
              <button
                aria-expanded={show}
                onClick={() => {
                  pick(!show);
                  highlight(0);
                }}
              >
                <AtSign size={16} />
                引用素材
              </button>
              <div className="agent-tabs">
                {['自动生成', '手动确认'].map((s, i) => (
                  <button key={s} aria-pressed={p.manual === !!i} onClick={() => set({ manual: !!i }, 3)}>
                    {s}
                  </button>
                ))}
              </div>
            </div>
            {limitError && <p role="alert">{limitError}</p>}
            {show && (
              <div className="agent-choices" aria-label="引用节点">
                {sources.map((s, i) => (
                  <button key={s.label} data-focus={current === i} onClick={() => add(s.label)}>
                    <img src={s.src} alt="" />
                    {s.label}
                  </button>
                ))}
              </div>
            )}
          </div>
          <small>
            学院按关键词检查草稿，不会发送。主站的「手动确认」只控制自动生成，对话仍可能计费，也可能改动画布。
          </small>
          <div className="agent-actions">
            <button
              className="button main"
              onClick={() => {
                pick(false);
                set({ reviewed: true }, !p.node ? 6 : !p.manual ? 3 : 7);
              }}
            >
              检查草稿
            </button>
            {watch && (
              <button className="agent-link" onClick={() => watch(6)}>
                <BookOpen size={15} />
                看第 7 步
              </button>
            )}
            <button
              className="agent-link"
              onClick={() => {
                pick(false);
                set(base, 5);
              }}
            >
              <RotateCcw size={14} />
              重置
            </button>
          </div>
          {p.reviewed && (
            <div role="status" className="agent-hint" data-alert={!success}>
              {success ? (
                <>
                  <Check size={16} />
                  素材、模式和版位已核对。回到主站后要重新从 @ 列表选图。
                </>
              ) : (
                <ul>
                  {issues.map(text => (
                    <li key={text}>{text}</li>
                  ))}
                </ul>
              )}
            </div>
          )}
          {success && (
            <>
              <PlanCard />
              <div className="agent-actions">
                <button className="button subtle" onClick={download}>
                  <Download size={15} />
                  下载检查单
                </button>
                <button className="button main" onClick={() => set({ receipt: true, reviewed: true }, 3)}>
                  练习判断回执 <ArrowRight size={15} />
                </button>
              </div>
            </>
          )}
        </>
      )}
    </section>
  );
}
