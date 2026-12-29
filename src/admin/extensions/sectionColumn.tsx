import { sectionKey } from './editorial';
import { zhHans } from './zh-Hans';

interface ListContext {
  layout: { settings: { displayName?: string } };
  displayedHeaders: { name: string }[];
}

// The list renderer prints stored enumeration keys verbatim by default.
export function sectionColumn(context: ListContext) {
  if (context.layout.settings.displayName !== '文章') return context;
  const displayedHeaders = context.displayedHeaders.map(header => ['section','difficulty'].includes(header.name) ? {
    ...header,
    cellFormatter: (row: Record<string, unknown>) => {
      const key = header.name === 'section' ? sectionKey(row.section, row.readerData) : row.difficulty;
      return <span className="tupu-section">{zhHans[key as keyof typeof zhHans] ?? '未选择'}</span>;
    },
  } : header);
  return { ...context, displayedHeaders };
}
