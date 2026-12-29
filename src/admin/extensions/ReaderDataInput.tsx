import { forwardRef, useRef, type ReactNode } from 'react';
import { useField } from '@strapi/strapi/admin';
import './reader-data-input.css';

type Props = { name?: string; label?: ReactNode; hint?: ReactNode; disabled?: boolean };
type Data = Record<string, unknown>;
type Edit = (key: string, value: unknown) => void;
type Fields = { data: Data; edit: Edit };

const types = new Map([
  ['lesson', '教学步骤'], ['lab', '互动课程'], ['path', '学习路径'],
  ['support', '操作指南与问答'], ['journal', '官方博客'], ['piece', '案例与提示词'],
  ['release', '产品动态'], ['editorial', '文章分类'],
]);

const text = (value: unknown) => typeof value === 'string' ? value : '';
const object = (value: unknown): value is Data => !!value && typeof value === 'object' && !Array.isArray(value);
const array = (value: unknown): unknown[] => Array.isArray(value) ? value : [];
const at = (list: unknown[], index: number, value: unknown) => list.map((v, i) => i === index ? value : v);
const without = (list: unknown[], index: number) => list.filter((_, i) => i !== index);

function Copy({ label, value, onChange, lines, needed }: {
  label: string; value: unknown; onChange: (next: string) => void; lines?: number; needed?: boolean;
}) {
  const missing = !!needed && !text(value).trim();
  return (
    <label>
      <span>{label}{missing && <em>请补充</em>}</span>
      {lines ? (
        <textarea rows={lines} value={text(value)} aria-invalid={missing}
          onChange={e => onChange(e.currentTarget.value)} />
      ) : (
        <input type="text" value={text(value)} aria-invalid={missing}
          onChange={e => onChange(e.currentTarget.value)} />
      )}
    </label>
  );
}

function fields(data: Data, edit: Edit) {
  return (key: string, label: string, lines = 0, needed = false) => (
    <Copy label={label} value={data[key]} lines={lines} needed={needed} onChange={v => edit(key, v)} />
  );
}

function Position({ label, value, min, onChange }: {
  label: string; value: unknown; min: number; onChange: (value: number | null) => void;
}) {
  return (
    <label>
      <span>{label}</span>
      <input type="number" min={min} step={1} value={typeof value === 'number' ? value : ''}
        onChange={e => {
          const n = e.currentTarget.valueAsNumber;
          if (!e.currentTarget.value) onChange(null);
          else if (Number.isSafeInteger(n) && n >= min) onChange(n);
        }} />
    </label>
  );
}

function StringList({ value, label, save, min = 0 }: {
  value: unknown; label: string; save: (list: unknown[], removed?: number) => void; min?: number;
}) {
  const list = array(value);
  return <>
    {list.map((v, i) => (
      <div className="trd-line" key={i}>
        <Copy label={label + ' ' + (i + 1)} value={v} needed onChange={v => save(at(list, i, v))} />
        <button type="button" disabled={list.length <= min} aria-label={'移除' + label + (i + 1)}
          onClick={() => save(without(list, i), i)}>移除</button>
      </div>
    ))}
    <button type="button" onClick={() => save([...list, ''])}>＋ 添加{label}</button>
  </>;
}

function Step({ data, save, lab }: { data: Data; save: (next: Data) => void; lab: boolean }) {
  const edit: Edit = (key, value) => save({ ...data, [key]: value });
  const copy = fields(data, edit);
  const options = array(data.options);
  const items = array(data.items);
  const answer = typeof data.answer === 'number' && Number.isInteger(data.answer) && data.answer >= 0
    && data.answer < options.length ? data.answer : '';
  return <>
    {copy('title', '步骤标题', 0, true)}
    {copy('body', '步骤讲解', 4, lab)}
    {lab ? <>
      <div className="trd-pair">{copy('panel', '模拟界面', 0, true)}{copy('focus', '操作重点', 0, true)}</div>
      <StringList label="界面信息" value={items} save={v => edit('items', v)} />
      {copy('question', '练习题目', 2, true)}
      <StringList label="选项" value={options} min={2} save={(values, removed) => {
        let next = answer === '' ? null : answer;
        if (removed !== undefined && next !== null) {
          if (removed === next) next = null;
          else if (removed < next) next--;
        }
        save({ ...data, options: values, answer: next });
      }} />
      <label>
        <span>正确答案</span>
        <select value={answer} onChange={e => edit('answer', Number(e.currentTarget.value))}>
          <option disabled value="">请选择一个答案</option>
          {options.map((option, i) => (
            <option value={i} key={i}>{i + 1} · {text(option)}</option>
          ))}
        </select>
      </label>
      {copy('feedback', '答案解析', 3, true)}
    </> : <>
      {copy('prompt', '练习提示词（选填）', 3)}
      {items.map((item, i) => object(item) && (
        <div className="trd-line" key={i}>
          <div className="trd-pair">
            <Copy label={'要点 ' + (i + 1)} value={item.label}
              onChange={label => edit('items', at(items, i, { ...item, label }))} />
            <Copy label="要点说明" value={item.detail} lines={2}
              onChange={detail => edit('items', at(items, i, { ...item, detail }))} />
          </div>
          <button type="button" onClick={() => edit('items', without(items, i))}>移除</button>
        </div>
      ))}
      <button type="button" onClick={() => edit('items', [...items, {}])}>＋ 添加要点</button>
    </>}
  </>;
}

function Lesson({ data, edit }: Fields) {
  const rows = array(data.steps);
  const added = useRef(new Set<string>());
  const lab = data.kind === 'lab';
  const copy = fields(data, edit);
  const incomplete = rows.flatMap((row, index) => {
    if (!object(row) || !text(row.title).trim()) return [index + 1];
    if (!lab) return [];
    const options = array(row.options);
    const answer = row.answer;
    const required = [row.body, row.panel, row.focus, row.question, row.feedback, ...options, ...array(row.items)];
    return options.length < 2 || typeof answer !== 'number' || !Number.isInteger(answer)
      || answer < 0 || answer >= options.length || required.some(v => !text(v).trim()) ? [index + 1] : [];
  });
  function add() {
    const row = { id: crypto.randomUUID(), title: '', body: '', items: [] };
    added.current.add(row.id);
    edit('steps', [...rows, lab ? { ...row, options: ['', ''] } : row]);
  }
  return <>
    <div className="trd-pair">
      {copy('group', '课程分组')}
      {!lab && copy('durationLabel', '时长说明')}
    </div>
    {incomplete.length > 0 && <p role="status">第 {incomplete.join('、')} 步有内容未填完整，可能影响跟练。</p>}
    {!!rows.length && <div className="trd-list">
      {rows.map((row, index) => object(row) ? (
        <details key={text(row.id) || index} open={added.current.has(text(row.id))}>
          <summary>第 {index + 1} 步　{text(row.title) || '未填写标题'}</summary>
          <div className="trd-stack">
            <Step data={row} lab={lab} save={value => edit('steps', at(rows, index, value))} />
            <button type="button" onClick={() => edit('steps', without(rows, index))}>移除第 {index + 1} 步</button>
          </div>
        </details>
      ) : <p key={index}>第 {index + 1} 步无法识别，已保留原值。</p>)}
    </div>}
    <button type="button" onClick={add}>＋ 添加步骤</button>
    <p>步骤变动后，请核对视频章节中的跟练步骤。</p>
  </>;
}

function RouteSettings({ data, edit }: Fields) {
  const stages = array(data.lessons);
  const copy = fields(data, edit);
  return <>
    <p>栏目选择「教程学院」，按学习顺序添加课程，填入每篇课程文章的链接标识。</p>
    <div className="trd-pair">
      {copy('level', '适合程度', 0, true)}
      <Position label="显示顺序（从 0 开始）" min={0} value={data.order} onChange={n => edit('order', n)} />
    </div>
    {stages.map((stage, i) => object(stage) && (
      <div className="trd-line" key={i}>
        <div className="trd-pair">
          <Copy label={'第 ' + (i + 1) + ' 节课程标识'} value={stage.id} needed
            onChange={id => edit('lessons', at(stages, i, { ...stage, id }))} />
          <Copy label="学习目标" value={stage.goal} lines={2} needed
            onChange={goal => edit('lessons', at(stages, i, { ...stage, goal }))} />
        </div>
        <button type="button" onClick={() => edit('lessons', without(stages, i))}>移除</button>
      </div>
    ))}
    <button type="button" onClick={() => edit('lessons', [...stages, {}])}>＋ 添加课程</button>
    {copy('task', '交付练习', 3)}
    <StringList label="检查项" value={data.checks} save={list => edit('checks', list)} />
  </>;
}

function Settings({ data, edit }: Fields) {
  const copy = fields(data, edit);
  switch (data.kind) {
    case 'lab':
    case 'lesson':
      return <Lesson data={data} edit={edit} />;
    case 'path':
      return <RouteSettings data={data} edit={edit} />;
    case 'support':
    case 'editorial':
      return <>
        {copy('group', '展示分类')}
        {copy('keywords', '搜索关键词（用空格分隔）', 2)}
        {copy('lessonId', '关联课程的链接标识')}
        {text(data.lessonId) && <Position min={1} label="跟练起始步骤" value={data.lessonStep}
          onChange={n => edit('lessonStep', n)} />}
        {copy('relatedId', '关联指南或问答的链接标识')}
      </>;
    case 'journal':
      return <>
        {copy('beforeCaption', '原始素材说明', 2)}
        {copy('caption', '效果说明', 2)}
        {copy('assignment', '课后练习', 3)}
      </>;
    case 'piece':
      return <>
        {copy('type', '作品类型')}
        {copy('lessonId', '关联课程的链接标识')}
        {text(data.lessonId) && <Position min={1} label="对应步骤" value={data.step} onChange={n => edit('step', n)} />}
      </>;
    case 'release':
      return <>
        {copy('version', '版本号')}
        <label><span>版本日期</span>
          <input type="date" value={text(data.date)} onChange={e => edit('date', e.currentTarget.value)} />
        </label>
      </>;
    default:
      return <p>此配置无法识别，已保留原值。</p>;
  }
}

const ReaderDataInput = forwardRef<HTMLFieldSetElement, Props>(function ReaderDataInput(
  { name = 'readerData', disabled, label, hint }, ref,
) {
  const field = useField<Data | null>(name);
  const data = field.value;
  const kind = object(data) ? text(data.kind) : '';
  function change(next: string) {
    if (data && !window.confirm('切换类型会清空本字段的展示设置，是否继续？')) return;
    field.onChange(name, next ? { kind: next } : null);
  }
  return (
    <fieldset ref={ref} tabIndex={-1} disabled={disabled} className="tupu-reader-data">
      <legend>{label && label !== name ? label : '学习内容与展示设置'}</legend>
      <div className="trd-stack">
        <label>
          <span>展示类型</span>
          <select value={kind} onChange={e => change(e.currentTarget.value)}>
            <option value="">普通文章</option>
            {kind && !types.has(kind) && <option value={kind}>自定义设置</option>}
            {[...types].map(([value, title]) => <option key={value} value={value}>{title}</option>)}
          </select>
        </label>
        {object(data) && <Settings data={data} edit={(key, value) => field.onChange(name, { ...data, [key]: value })} />}
      </div>
      {hint && <p>{hint}</p>}
      {field.error && <p role="alert">{field.error}</p>}
    </fieldset>
  );
});

export default ReaderDataInput;
