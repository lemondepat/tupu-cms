import { forwardRef, type ReactNode } from 'react';
import { useField } from '@strapi/strapi/admin';
import './reader-data-input.css';

type Props = { name?: string; label?: ReactNode; hint?: ReactNode; disabled?: boolean };
type Data = Record<string, unknown>;
type Edit = (key: string, value: unknown) => void;
type Fields = { data: Data; edit: Edit };

const types = new Map([
  ['lab', '互动课程'], ['lesson', '教学步骤'], ['path', '学习路径'],
  ['support', '操作指南与问答'], ['journal', '学院手记'], ['piece', '案例与提示词'],
  ['release', '版本记录'], ['feature', '专题练习'], ['editorial', '文章分类'],
]);
const text = (value: unknown) => typeof value === 'string' ? value : '';
const isObject = (value: unknown): value is Data => !!value && typeof value === 'object' && !Array.isArray(value);
const array = (value: unknown): unknown[] => Array.isArray(value) ? value : [];
const at = (list: unknown[], index: number, value: unknown) => list.map((v, i) => i === index ? value : v);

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

function Step({ data, edit, lab }: Fields & { lab: boolean }) {
  const copy = fields(data, edit);
  const options = array(data.options);
  const items = array(data.items);
  const answer = typeof data.answer === 'number' && Number.isInteger(data.answer) && data.answer >= 0
    && data.answer < options.length ? data.answer : '';
  return (
    <div className="trd-stack">
      {copy('title', '步骤标题', 0, true)}
      {copy('body', '步骤讲解', 4, lab)}
      {lab ? <>
        <div className="trd-pair">{copy('panel', '模拟界面', 0, true)}{copy('focus', '操作重点', 0, true)}</div>
        {items.map((item, i) => typeof item === 'string' && (
          <Copy key={i} label={'界面信息 ' + (i + 1)} value={item} needed
            onChange={v => edit('items', at(items, i, v))} />
        ))}
        {copy('question', '练习题目', 2, true)}
        {options.map((option, i) => (
          <Copy key={i} label={'选项 ' + String.fromCharCode(65 + i)} value={option} needed
            onChange={v => edit('options', at(options, i, v))} />
        ))}
        <label>
          <span>正确答案</span>
          <select value={answer} onChange={e => edit('answer', Number(e.currentTarget.value))}>
            <option disabled value="">请选择一个答案</option>
            {options.map((option, i) => (
              <option value={i} key={i}>{String.fromCharCode(65 + i)} · {text(option)}</option>
            ))}
          </select>
        </label>
        {copy('feedback', '答案解析', 3, true)}
      </> : <>
        {copy('prompt', '练习提示词（选填）', 3)}
        {items.map((item, i) => isObject(item) && (
          <div className="trd-pair" key={i}>
            <Copy label={'要点 ' + (i + 1)} value={item.label}
              onChange={label => edit('items', at(items, i, { ...item, label }))} />
            <Copy label="要点说明" value={item.detail} lines={2}
              onChange={detail => edit('items', at(items, i, { ...item, detail }))} />
          </div>
        ))}
      </>}
    </div>
  );
}

function Lesson({ data, edit }: Fields) {
  const rows = array(data.steps);
  const lab = data.kind === 'lab';
  const copy = fields(data, edit);
  const incomplete = rows.flatMap((row, index) => {
    if (!isObject(row) || !text(row.title).trim()) return [index + 1];
    if (!lab) return [];
    const options = array(row.options);
    const answer = row.answer;
    const required = [row.body, row.panel, row.focus, row.question, row.feedback, ...options, ...array(row.items)];
    return options.length < 2 || typeof answer !== 'number' || !Number.isInteger(answer)
      || answer < 0 || answer >= options.length || required.some(v => !text(v).trim()) ? [index + 1] : [];
  });
  return <>
    <p>修改讲解后请重新配音，同步视频、字幕、章节和图文正文。这里仅更新练习文案，保留原素材和步骤顺序。</p>
    <div className="trd-pair">
      {copy('group', '课程分组')}
      {!lab && copy('durationLabel', '时长说明')}
    </div>
    {incomplete.length > 0 && <p role="status">
      第 {incomplete.join('、')} 步有内容未填完整，可能影响前台跟练。请在发布前补齐。
    </p>}
    <div className="trd-list">
      {rows.map((row, index) => isObject(row) ? (
        <details key={index}>
          <summary>第 {index + 1} 步　{text(row.title) || '未填写标题'}</summary>
          <Step data={row} lab={lab} edit={(key, value) => edit('steps', at(rows, index, { ...row, [key]: value }))} />
        </details>
      ) : <p key={index}>第 {index + 1} 步的数据格式异常，已保留原值。</p>)}
      {!rows.length && <p>还没有配置跟练步骤。</p>}
    </div>
  </>;
}

function RouteSettings({ data, edit }: Fields) {
  const stages = array(data.lessons);
  const checks = array(data.checks);
  const copy = fields(data, edit);
  return <>
    <div className="trd-pair">
      {copy('level', '适合程度', 0, true)}
      <Position label="显示顺序（从 0 开始）" min={0} value={data.order} onChange={n => edit('order', n)} />
    </div>
    {stages.map((stage, i) => isObject(stage) && (
      <Copy key={i} label={'第 ' + (i + 1) + ' 节目标 · ' + text(stage.id)}
        value={stage.goal} lines={2} needed
        onChange={goal => edit('lessons', at(stages, i, { ...stage, goal }))} />
    ))}
    {copy('task', '交付练习', 3, true)}
    {checks.map((value, i) => (
      <Copy key={i} label={'检查项 ' + (i + 1)} value={value} needed onChange={v => edit('checks', at(checks, i, v))} />
    ))}
    <p>调整目标或检查项后，请同步正文里的路线和交付练习。</p>
  </>;
}

function Settings({ data, edit }: Fields) {
  const copy = fields(data, edit);
  const lesson = text(data.lessonId);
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
        {lesson && <p>关联课程 · {lesson}</p>}
        {lesson && <Position min={1} label="跟练起始步骤" value={data.lessonStep}
          onChange={n => edit('lessonStep', n)} />}
        {text(data.relatedId) && <p>关联条目 · {text(data.relatedId)}</p>}
      </>;
    case 'journal':
      return <>
        {copy('beforeCaption', '原始素材说明', 2)}
        {copy('caption', '效果示例说明', 2)}
        {copy('assignment', '课后练习', 3)}
        <p>在文章的「提示词」字段修改练习提示。视频停顿按钮取自正文二级标题，例如「2 秒 · 留出呼吸」。</p>
      </>;
    case 'piece':
      return <>
        {copy('type', '作品类型')}
        {lesson && <p>关联课程 · {lesson}</p>}
        {lesson && <Position min={1} label="示例对应第几步" value={data.step} onChange={n => edit('step', n)} />}
        <p>在摘要中写作品简介，在正文中写操作说明和交付要求。提示词和封面使用文章中的对应字段。</p>
      </>;
    case 'release':
      return <>
        <p>版本锚点 · {text(data.version)}</p>
        <label><span>版本日期</span>
          <input type="date" value={text(data.date)} onChange={e => edit('date', e.currentTarget.value)} />
        </label>
        <p>请保留版本日期。更新说明在正文中编辑，每条内容单独列出。</p>
      </>;
    case 'feature':
      return <p>此专题已关联独立的互动练习。请在标题、摘要、正文和视频章节中编辑对应内容。</p>;
    default:
      return <p>这类内容由专用组件展示，现有配置会完整保留。</p>;
  }
}

const ReaderDataInput = forwardRef<HTMLFieldSetElement, Props>(function ReaderDataInput(
  { name = 'readerData', disabled, label, hint }, ref,
) {
  const field = useField<Data | null>(name);
  const data = field.value;
  return (
    <fieldset ref={ref} tabIndex={-1} disabled={disabled} className="tupu-reader-data">
      <legend>{label && label !== name ? label : '学习内容与展示设置'}</legend>
      {isObject(data) ? (
        <div className="trd-stack">
          <strong className="trd-kind">{types.get(text(data.kind)) || '自定义设置'}</strong>
          <Settings data={data} edit={(key, value) => field.onChange(name, { ...data, [key]: value })} />
        </div>
      ) : <p>{data == null ? '此项选填。普通文章可留空。' : '未识别的展示配置，原值会保留。'}</p>}
      {hint && <p>{hint}</p>}
      {field.error && <p role="alert">{field.error}</p>}
    </fieldset>
  );
});

export default ReaderDataInput;
