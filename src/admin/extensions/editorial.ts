export const fields = {
  title: 'string',
  section: 'enumeration',
  slug: 'uid',
  body: 'richtext',
  summary: 'text',
  cover: 'media',
  video: 'media',
  videoUrl: 'string',
  practicePath: 'string',
  canvasPath: 'string',
  scenario: 'string',
  prompt: 'text',
  difficulty: 'enumeration',
  chapters: 'json',
  readerData: 'json',
  category: 'relation',
} as const;
export type Name = keyof typeof fields;
export type Values = Partial<Record<Name, unknown>>;
export type Note = { state: 'ok' | 'check' | 'tip'; text: string };
export const text = (value: unknown) => (typeof value === 'string' ? value.trim() : '');
export const slugSafe = (value: string) =>
  /^[a-zA-Z0-9._~-]+$/.test(value) && value !== '.' && value !== '..';

export function sectionKey(section: unknown, readerData: unknown) {
  const kind = (readerData as { kind?: unknown } | null)?.kind;
  return section === 'academy' && kind === 'path' ? 'paths' : text(section);
}

// Strapi 把用户本次新增与移除的关联放在表单里。原有关系只看随文章返回的数量。
function hasCategory(field: unknown, saved: unknown) {
  const patch = field as { connect?: unknown[]; disconnect?: unknown[] } | null;
  if (patch?.connect?.length) return true;
  if (patch?.disconnect?.length) return false;
  const existing = saved as { count?: number; id?: number; documentId?: string } | null;
  return !!(
    existing?.count ||
    existing?.id ||
    existing?.documentId ||
    (Array.isArray(saved) && saved.length)
  );
}

function chapterNote(value: unknown, stepCount?: number): Note {
  if (!Array.isArray(value) || !value.length) return { state: 'tip', text: '建议添加视频章节，方便定位重点' };
  const starts = new Set<number>();
  let linked = 0;
  for (const [i, chapter] of value.entries()) {
    const label = `第 ${i + 1} 章`;
    if (!Number.isFinite(chapter?.seconds) || chapter.seconds < 0 || !text(chapter.title))
      return { state: 'check', text: label + '请填起始秒数和标题' };
    if (starts.has(chapter.seconds)) return { state: 'tip', text: label + '与其他章节同时开始，建议核对' };
    if (i > 0 && chapter.seconds < value[i - 1].seconds)
      return { state: 'check', text: label + '比前一章更早开始，请核对时间' };
    starts.add(chapter.seconds);
    if (chapter.step == null) continue;
    if (!Number.isSafeInteger(chapter.step) || chapter.step < 1)
      return { state: 'check', text: label + '的跟练步骤应为正整数' };
    if (stepCount && chapter.step > stepCount)
      return { state: 'check', text: `${label}指向第 ${chapter.step} 步，本课共 ${stepCount} 步` };
    linked++;
  }
  return { state: 'ok', text: `${value.length} 个章节` + (linked ? ` · ${linked} 个已填写跟练步骤` : '') };
}

export function notesFor(values: Values, savedCategory: unknown): Note[] {
  const notes: Note[] = [];
  const ok = (text: string) => notes.push({ state: 'ok', text });
  const tip = (text: string) => notes.push({ state: 'tip', text });
  const check = (text: string) => notes.push({ state: 'check', text });
  const missing = (labels: Partial<Record<Name, string>>) =>
    (Object.keys(labels) as Name[])
      .filter(key => key in values && !text(values[key]))
      .map(key => labels[key]);

  const required = { title: '标题', section: '栏目', slug: '链接标识', body: '正文' };
  const gaps = missing(required);
  if (gaps.length) check('待填写' + gaps.join('、'));
  else if ('slug' in values && !slugSafe(text(values.slug))) check('请核对链接标识，建议使用英文和连字符');
  else if (Object.keys(required).every(field => field in values)) ok('标题、栏目、链接和正文已填写');

  const section = sectionKey(values.section, values.readerData);
  if (section && section !== 'paths' && (values.readerData as { kind?: string } | null)?.kind === 'path')
    check('学习路径请使用「教程学院」栏目');
  const guide = ['academy', 'cases', 'prompts'].includes(section);
  const extras = missing(
    guide ? { summary: '摘要', scenario: '创作场景', difficulty: '适合水平' } : { summary: '摘要' },
  );
  if ('cover' in values && !values.cover && (guide || section === 'blog' || section === 'updates'))
    extras.push('封面');
  if ('category' in values && !hasCategory(values.category, savedCategory)) extras.push('分类');
  if (extras.length) tip('建议补充' + extras.join('、'));
  if ('prompt' in values && guide) {
    if (text(values.prompt)) ok('已填提示词，请核对来源和复现效果');
    else tip(section === 'prompts' ? '建议提供完整的原创提示词，方便一键复制' : '可补充复现案例的提示词');
  }

  const path = text(values.practicePath);
  const script = values.readerData as { kind?: string; steps?: unknown[] } | null;
  const stepCount = section === 'academy' && (script?.kind === 'lesson' || script?.kind === 'lab') &&
    Array.isArray(script.steps) ? script.steps.length : undefined;
  if (path) {
    if (/^\/app\/practice\/[a-z0-9-]+\/[a-z0-9-]+$/.test(path)) ok('已填写主站课程路径');
    else check('请使用 /app/practice/ 开头的课程路径');
  }
  if (text(values.canvasPath)) {
    if (/^\/preview\/[a-zA-Z0-9_-]+$/.test(text(values.canvasPath))) ok('已填主站示例画布路径');
    else check('请使用公开的 /preview/ 画布路径');
  } else if ('canvasPath' in values && section === 'cases') tip('有公开画布时可补充示例入口');

  const hasVideo = !!values.video || !!text(values.videoUrl);
  const hasChapters = Array.isArray(values.chapters) && values.chapters.length > 0;
  if (
    !values.video &&
    text(values.videoUrl) &&
    !/^https:\/\/[a-zA-Z0-9.-]+(?::[0-9]+)?\/[^\s<>"]+$/.test(text(values.videoUrl))
  )
    check('视频直链需使用 HTTPS 文件地址');
  else if (hasVideo) ok(values.video ? '已选择教学视频' : '已填视频直链，预览时请试播');
  else if ('video' in values && 'videoUrl' in values && hasChapters) tip('已填章节，建议补充对应视频');
  if ('chapters' in values && (hasChapters || (hasVideo && guide))) {
    notes.push(chapterNote(values.chapters, stepCount));
  }
  if (
    'practicePath' in values &&
    !path &&
    !guide &&
    Array.isArray(values.chapters) &&
    values.chapters.some(row => row?.step)
  )
    tip('章节已填写跟练步骤，建议关联对应课程');
  return notes;
}

export const articlesURL = '/content-manager/collection-types/api::article.article';
export const articleRead = {
  action: 'plugin::content-manager.explorer.read',
  subject: 'api::article.article',
};
export const articleCreate = {
  action: 'plugin::content-manager.explorer.create',
  subject: articleRead.subject,
};

type ReadPermission = { action: string; subject?: string | null; properties?: { fields?: string[] } };

// 两层约束都满足才参与核对。服务端会按具体文档继续剔除当前管理员无权查看的字段。
export function readableFields(permissions: ReadPermission[]) {
  const grants = permissions.filter(
    p => p.action === articleRead.action && p.subject === articleRead.subject,
  );
  return new Set(
    (Object.keys(fields) as Name[]).filter(key =>
      grants.some(p => p.properties?.fields === undefined || p.properties.fields.includes(key)),
    ),
  );
}

type Article = Values & {
  documentId: string;
  status: 'draft' | 'modified' | 'published';
  updatedAt?: string;
};

export type ArticlePage = {
  results: Article[];
  pagination: { page: number; pageCount: number; total: number };
};

function summarize(doc: Article, allowed: Set<Name>) {
  const visible: Values = {};
  for (const key of allowed) if (Object.hasOwn(doc, key)) visible[key] = doc[key];
  const notes = notesFor(visible, visible.category).filter(n => n.state !== 'ok');
  notes.sort((a, b) => Number(b.state === 'check') - Number(a.state === 'check'));
  return {
    id: doc.documentId,
    label: text(visible.title) || ('title' in visible ? '未命名文章' : '标题不可见'),
    title: text(visible.title),
    section: sectionKey(visible.section, visible.readerData),
    status: doc.status,
    updatedAt: text(doc.updatedAt),
    notes,
  };
}

export type Row = ReturnType<typeof summarize>;
export const needsReview = (row: Row) => row.status === 'draft' || row.status === 'modified';

export async function collectDesk(
  fetchPage: (page: number) => Promise<ArticlePage>,
  allowed: Set<Name>,
  compact = false,
) {
  // 首页只取最近一页。工作台读取完整列表，按单一版本统计，以免把有修改的文章计算两次。
  const articles = new Map<string, Row>();
  let total: number | undefined;
  for (let page = 1; ; page++) {
    const { results, pagination } = await fetchPage(page);
    if (total === undefined) total = pagination.total;
    if (
      pagination.page !== page ||
      total !== pagination.total ||
      !Number.isSafeInteger(total) ||
      total < 0 ||
      !Number.isSafeInteger(pagination.pageCount) ||
      pagination.pageCount < 0 ||
      (!results.length && total > 0)
    )
      throw new Error('列表分页变化');
    for (const doc of results) {
      if (
        !doc.documentId ||
        articles.has(doc.documentId) ||
        !['modified', 'published', 'draft'].includes(doc.status)
      )
        throw new Error('稿件列表有变动');
      articles.set(doc.documentId, summarize(doc, allowed));
    }
    if (compact || page >= pagination.pageCount) break;
  }
  if (!compact && articles.size !== total) throw new Error('稿件数量有变动');
  const rows = [...articles.values()];
  const titles = new Map<string, Row[]>();
  for (const row of rows) {
    const title = row.title
      .normalize('NFKC')
      .toLowerCase()
      .replace(/[\s\p{P}]/gu, '');
    if (!title) continue;
    const similar = titles.get(title) ?? [];
    similar.push(row);
    titles.set(title, similar);
  }
  for (const similar of titles.values())
    if (similar.length > 1) {
      for (const row of similar) row.notes.unshift({ state: 'check', text: '有同名稿件，请核对内容与链接' });
    }
  const review = rows.filter(needsReview);
  return { rows, total, review };
}
export type Desk = Awaited<ReturnType<typeof collectDesk>>;
