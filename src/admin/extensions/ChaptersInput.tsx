import { forwardRef, type ReactNode } from 'react';
import { useField } from '@strapi/strapi/admin';

type Row = { seconds: number | null; title: string; step?: number };
type Props = { name?: string; label?: ReactNode; hint?: ReactNode; disabled?: boolean };

const ChaptersInput = forwardRef<HTMLButtonElement, Props>(function ChaptersInput(
  { name = 'chapters', disabled, label, hint }, ref,
) {
  const field = useField<Row[] | null>(name);
  const rows = Array.isArray(field.value) ? field.value : [];
  function update(index: number, patch: Partial<Row>) {
    field.onChange(name, rows.map((row, i) => i === index ? { ...row, ...patch } : row));
  }

  return (
    <fieldset className="tupu-chapters" disabled={disabled}>
      <legend>{label || '视频章节'}</legend>
      {rows.map((row, i) => (
        <div className="tupu-chapter-row" key={i} role="group" aria-label={`第 ${i + 1} 章`}>
          <label>开始时间（秒）
            <input type="number" min={0} step="any" value={row.seconds ?? ''}
              onChange={e => update(i, { seconds: e.target.value ? e.target.valueAsNumber : null })} />
          </label>
          <label>章节标题
            <input type="text" placeholder="例如调整运镜" value={row.title}
              onChange={e => update(i, { title: e.target.value })} />
          </label>
          <label>跟练步骤
            <input type="number" min={1} step={1} placeholder="选填" value={row.step ?? ''}
              onChange={e => update(i, { step: e.target.value ? e.target.valueAsNumber : undefined })} />
          </label>
          <button type="button" aria-label={`移除第 ${i + 1} 章`}
            onClick={() => field.onChange(name, rows.filter((_, index) => index !== i))}>移除</button>
        </div>
      ))}
      <button ref={ref} type="button" onClick={() =>
        field.onChange(name, [...rows, { seconds: rows.length ? null : 0, title: '' }])}>
        ＋ 添加章节
      </button>
      {hint && <p>{hint}</p>}
      {field.error && <p role="alert">{field.error}</p>}
    </fieldset>
  );
});

export default ChaptersInput;
