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
    cellFormatter: (row: Record<string, keyof typeof zhHans>) =>
      <span className="tupu-section">{zhHans[row[header.name]] ?? '未选择'}</span>,
  } : header);
  return { ...context, displayedHeaders };
}
