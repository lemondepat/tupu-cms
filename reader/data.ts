export const sections = [
  { key: 'academy', path: '/academy', title: '教程学院' },
  { key: 'paths', path: '/paths', title: '学习路径' },
  { key: 'cases', path: '/cases', title: '创作案例' },
  { key: 'prompts', path: '/prompts', title: '提示词库' },
  { key: 'updates', path: '/changelog', title: '产品动态' },
  { key: 'blog', path: '/blog', title: '官方博客' },
  { key: 'help', path: '/help', title: '帮助中心' },
  { key: 'faq', path: '/faq', title: '常见问题' },
] as const;
export const navSections = sections.filter(s => s.key !== 'paths' && s.key !== 'faq');
export type Section = typeof sections[number];
type ArticleRow = {
  demoVideo?: string;
  readerData?: Record<string, unknown>;
  title: string;
  slug: string;
  section: Section['key'];
  summary: string;
  bodyHtml: string;
  bodyText: string;
  category: string;
  tags: string[];
  relatedSlugs: string[];
  publishedAt: string;
  cover: string;
  video: string;
  practicePath: string;
  practiceTitle: string;
  canvasPath: string;
  scenario: string;
  difficulty: string;
  prompt: string;
  chapters: { seconds: number; title: string; step?: number }[];
};

export type Article = ArticleRow & { href: string; group: string; search: string };
export type Portal = { articles: Article[] };
export const field = (value: unknown) => typeof value === 'string' ? value.trim() : '';
export const list = (value: unknown): unknown[] => Array.isArray(value) ? value : [];
export function records(value: unknown) {
  return list(value).filter((v): v is Record<string, unknown> => Boolean(v) && typeof v === 'object' && !Array.isArray(v));
}

export function buildPortal(rows: ArticleRow[]): Portal {
  const articles: Article[] = [];
  for (const row of rows) {
    if (!row?.publishedAt || !row.title || !row.slug || !/^[a-zA-Z0-9._~-]+$/.test(row.slug)) continue;
    const data = row.readerData;
    const section = row.section === 'academy' && data?.kind === 'path' ? 'paths' : row.section;
    const page = sections.find(s => s.key === section);
    if (!page) continue;
    const group = row.category || field(data?.group) || field(data?.type) || row.scenario;
    const search = [
      page.title, row.title, group, row.scenario, row.summary, row.bodyText, row.prompt, field(data?.keywords),
      ...(row.tags || []), ...records(data?.steps).map(step => field(step.title) + ' ' + field(step.body)),
    ].join(' ').toLowerCase();
    articles.push({ ...row, section, href: page.path + '/' + row.slug, group, search });
  }
  return { articles };
}

export async function loadPortal(): Promise<Portal> {
  const response = await fetch('/reader-api/articles', { cache: 'no-store' });
  if (!response.ok) throw Error('无法读取栏目');
  const { data } = await response.json();
  if (!Array.isArray(data)) throw Error('栏目数据异常');
  return buildPortal(data);
}

export function matches(article: Article, query: string) {
  return query.toLowerCase().trim().split(/\s+/).every(word => article.search.includes(word));
}

// Restrict preferences to this reader so an older build cannot repopulate it.
export function readLocal(key: string, initial: boolean) {
  try {
    const value = localStorage.getItem('tupu-reader:' + key);
    return value === null ? initial : value === 'true';
  } catch { return initial; }
}

export function writeLocal(key: string, value: boolean) {
  try { localStorage.setItem('tupu-reader:' + key, String(value)); }
  catch { /* Preferences are optional when storage is unavailable. */ }
}

const mainHosts = new Set(['tupu.design', 'tupudesign.cn']);

export function appHref(path: string) {
  const host = typeof location === 'object' ? location.hostname.toLowerCase() : '';
  return mainHosts.has(host) ? path : 'https://tupu.design' + path;
}

export function isMainHost() {
  const host = typeof location === 'object' ? location.hostname.toLowerCase() : '';
  return mainHosts.has(host);
}
