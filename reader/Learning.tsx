import { useRef, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { field, list, records, type Article, type Portal } from './data';

export function Prompt({ value }: { value: string }) {
  const [status, setStatus] = useState('复制提示词');
  const text = useRef<HTMLParagraphElement>(null);
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setStatus('已复制');
    } catch {
      if (text.current) window.getSelection()?.selectAllChildren(text.current);
      setStatus('请手动复制');
    }
  }
  return <aside className="prompt">
    <p ref={text}>{value}</p>
    <button className="button subtle" onClick={copy} aria-live="polite">
      {status === '已复制' ? <Check size={16} /> : <Copy size={16} />}{status}
    </button>
  </aside>;
}

function Quiz({ step }: { step: Record<string, unknown> }) {
  const [choice, choose] = useState<number>();
  const answer = step.answer;
  const options = list(step.options).map(field);
  if (!field(step.question) || typeof answer !== 'number' || !options[answer] ||
      options.length < 2 || options.some(o => !o)) return null;
  return (
    <fieldset className="quiz">
      <legend>{field(step.question)}</legend>
      {options.map((option, i) => (
        <button key={i} onClick={() => choose(i)} aria-pressed={choice === i}>{option}</button>
      ))}
      {choice != null && <p role="status">
        {choice === answer ? '回答正确。' : '再试一次。'}{field(step.feedback)}
      </p>}
    </fieldset>
  );
}

export function Learning({ article, portal }: { article: Article; portal: Portal }) {
  const data = article.readerData;
  if (!data || article.section !== 'academy' && article.section !== 'paths') return null;
  if (article.section === 'paths') {
    const lessons = records(data.lessons).flatMap(stage => {
      const course = portal.articles.find(a => a.section === 'academy' && a.slug === stage.id);
      return course ? [{ course, goal: field(stage.goal) }] : [];
    });
    return (
      <div className="learning">
        {lessons.length > 0 && <ol>
          {lessons.map(({ course, goal }, i) => (
            <li key={i}>
              <a href={course.href}>{course.title}</a>
              {goal && <p>{goal}</p>}
            </li>
          ))}
        </ol>}
        {field(data.task) && <p className="task">{field(data.task)}</p>}
        {list(data.checks).map(field).filter(Boolean).map((check, i) => (
          <label key={i}><input type="checkbox" /> {check}</label>
        ))}
      </div>
    );
  }
  const steps = records(data.steps).filter(step => field(step.title));
  return steps.length ? (
    <div className="learning">
      {steps.map((step, i) => (
        <section key={i}>
          <h2>{i + 1}. {field(step.title)}</h2>
          {field(step.body) && <p>{field(step.body)}</p>}
          {field(step.focus) && <p className="task">{field(step.focus)}</p>}
          {list(step.items).map(field).filter(Boolean).map((item, j) => <p key={j}>{item}</p>)}
          {records(step.items).map((item, j) => <p key={j}><strong>{field(item.label)}</strong> {field(item.detail)}</p>)}
          {field(step.prompt) && <Prompt value={field(step.prompt)} />}
          <Quiz step={step} />
        </section>
      ))}
    </div>
  ) : null;
}
