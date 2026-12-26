import catalog from './lessons.json' with { type: 'json' };
import films from '../../../public/learn/recordings-index.json' with { type: 'json' };
import recoveryChapters from '../../../public/learn/kits/recovery-studio.json' with { type: 'json' };
import assetChapters from '../../../public/learn/kits/library-studio.json' with { type: 'json' };
import welcomeChapters from '../../../public/learn/kits/welcome-studio.json' with { type: 'json' };
import reviewHost from '../../../public/learn/kits/review-host.json' with { type: 'json' };

export const lessons = catalog.flatMap(group =>
  group.lessons.map(lesson => ({ ...lesson, group: group.group })),
);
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
  category: 'relation',
} as const;
export type Name = keyof typeof fields;
export type Values = Partial<Record<Name, unknown>>;
export type Note = { state: 'ok' | 'check' | 'tip'; text: string };
export const text = (value: unknown) => (typeof value === 'string' ? value.trim() : '');
export const slugSafe = (value: string) =>
  /^[a-zA-Z0-9._~-]+$/.test(value) && value !== '.' && value !== '..';

const recoveryPath = '/academy/canvas-recovery';
const recoveryFilm = {
  url: recoveryPath + '?watch=1',
  chapters: recoveryChapters.map(({ title, seconds }) => ({ title, seconds })),
};
const assetPath = '/academy/asset-library';
const assetFilm = {
  url: assetPath + '?watch=1',
  chapters: assetChapters.map(({ title, seconds }) => ({ title, seconds })),
};
const welcomePath = '/academy/first-canvas';
const welcomeFilm = {
  url: welcomePath + '?watch=1',
  chapters: welcomeChapters.map(({title,seconds}) => ({title,seconds})),
};
const reviewPath = '/academy/client-review';
const reviewFilm = {
  url: reviewPath + '?watch=host',
  guestUrl: reviewPath + '?watch=guest',
  // 录屏文件里的 step 只用于本机演练，文章中的 step 专指主站课程步骤。
  chapters: reviewHost.map(({ title, seconds }) => ({ title, seconds })),
};

// 编辑器和工作台都只传入可见字段。无权查看视频时不能推断文章使用预置录屏。
export function courseResources(values: Values) {
  const path = text(values.practicePath);
  const academy = values.section === 'academy' && 'practicePath' in values;
  const review = academy && !path && values.slug === 'client-review' ? reviewPath : undefined;
  const welcome = academy && !path && values.slug === 'first-canvas' ? welcomePath : undefined;
  const recovery = academy && !path && values.slug === 'canvas-recovery' ? recoveryPath : undefined;
  const assets = academy && !path && values.slug === 'asset-library' ? assetPath : undefined;
  const usePreset =
    academy && 'video' in values && 'videoUrl' in values && !values.video && !text(values.videoUrl);
  const preset = recovery ? recoveryFilm : assets ? assetFilm : welcome ? welcomeFilm : review ? reviewFilm : films.find(f => f.path === path);
  return { review, welcome, assets, recovery, film: usePreset ? preset : undefined };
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

function chapterNote(value: unknown, stepCount?: number, localOnly = false): Note {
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
    if (localOnly) return { state: 'check', text: label + '请留空跟练步骤，本课使用本机演练' };
    if (!Number.isSafeInteger(chapter.step) || chapter.step < 1)
      return { state: 'check', text: label + '的跟练步骤应为正整数' };
    if (stepCount && chapter.step > stepCount)
      return { state: 'check', text: `${label}指向第 ${chapter.step} 步，本课共 ${stepCount} 步` };
    linked++;
  }
  return { state: 'ok', text: `${value.length} 个章节` + (linked ? ` · ${linked} 个已填写跟练步骤` : '') };
}

// Where authors use a local movie, compare to its timing and drill mapping.
// Titles may intentionally differ. Never overwrite hand-edited chapters.
type Timing = { seconds: number; step?: number };
export function compareRecording(form: unknown, source: readonly Timing[]) {
  if (!Array.isArray(form) || !form.length || !source.length) return;
  if (form.length !== source.length)
    return {
      text: `表单有 ${form.length} 章，录屏有 ${source.length} 章。自定义分章请逐章试播`,
    };
  for (const [i, expected] of source.entries()) {
    const submitted = form[i];
    if (!Number.isFinite(submitted?.seconds) || submitted.seconds < 0) return;
    const timing = Math.round(submitted.seconds * 1000) !== Math.round(expected.seconds * 1000);
    const link = (submitted.step ?? undefined) !== expected.step;
    if (!timing && !link) continue;
    const changes = [];
    if (timing) changes.push(`录屏从 ${expected.seconds} 秒开始，表单为 ${submitted.seconds} 秒`);
    if (link) changes.push(expected.step ? '录屏对应第 ' + expected.step + ' 步' : '录屏没有主站跟练步骤');
    return {
      text: `第 ${i + 1} 章与录屏不同。` + changes.join('，'),
      chapter: i + 1,
      seconds: expected.seconds,
    };
  }
}

// Two outdated claims were present in the imported lesson and a product update.
// Only flag likely assertions in fields this editor may read. No write/publish lock.
export function toolbarReview(values: Values): string[] {
  const memory = new Set<string>();
  const types = new Set<string>();
  const linked = text(values.practicePath) === '/app/practice/tupu-whats-new/whatsnew-toolbar-custom';
  for (const [key, label] of [['title', '标题'], ['summary', '摘要'], ['body', '正文']] as const) {
    const sentences = text(values[key]).split(/(?<=[。！？!?])|\n/u);
    for (const raw of sentences) {
      const sentence = raw.replace(/[\s*「」]/gu, '');
      if (!sentence || /[？?]$/u.test(sentence) || /(?:不|未|无法|别|不能|避免|切勿|是否|不要|尚未|并非|不可|没有|不能保证)[^，。]{0,8}(?:按账号|随账号|同步|自定义|支持|保存)/u.test(sentence))
        continue;
      const toolbar = /工具栏|顶栏/u.test(sentence);
      const preference = /偏好|工具显隐|勾选|布局|显隐配置|配置.{0,12}同步/u.test(sentence);
      if ((toolbar || (linked && preference)) &&
          /(?:按|随|跟随|绑定)(?:登录)?账号(?:自动|永久)?(?:保存|同步)|跨(?:设备|端)(?:永久|自动)?同步|换设备(?:登录)?后?[，,]?(?:仍|也|都)?(?:能|可|会)(?:以)?沿用/u.test(sentence))
        memory.add(label);
      if (toolbar && /视频|3d|三维|音频/iu.test(sentence) &&
          /(?:视频|3d|三维|音频).{0,12}(?:都|均|也)?(?:支持|可以|可)自定义(?:图片)?(?:工具栏|顶栏)?/iu.test(sentence))
        types.add(label);
    }
  }
  const messages: string[] = [];
  if (memory.size)
    messages.push('请核对' + [...memory].join('、') + '的顶栏同步说法。当前版本在浏览器里记住选择，换设备需再检查。');
  if (types.size)
    messages.push('请核对' + [...types].join('、') + '的自定义范围。电脑端用有成图的图片节点勾选工具，视频和 3D 有各自的操作。');
  return messages;
}

// Ask the editor to check strong claims about restoring in place, creating a copy and retrieving nodes.
export function recoveryReview(values: Values): string[] {
  const copy = new Set<string>();
  const availability = new Set<string>();
  const wires = new Set<string>();
  for (const [key, field] of [['title', '标题'], ['summary', '摘要'], ['body', '正文']] as const) {
    for (const raw of text(values[key]).split(/(?<=[。！？!?])|\n/u)) {
      const s = raw.replace(/[\s*「」“”]/gu,'');
      if (/[？?]$/u.test(s) || /(?:不能保证|无法保证|不要写|请勿承诺|并非|并不意味着|错误说法)/u.test(s)) continue;
      if (/恢复此版本(?:(?!恢复到新画布).){0,14}(?:(?:绝不|不会|不)覆盖|(?<!不|不会|未|不能|无法|不等于)另存为?新画布|不会影响(?:当前|原)画布)/u.test(s) ||
          /(?:回滚到任意历史|版本历史.{0,16}回滚).{0,28}(?:绝不覆盖|自动另存)/u.test(s)) copy.add(field);
      if (/(?:回滚|恢复)到任意(?:历史)?时刻|(?:回收站|版本历史).{0,30}(?:永久保留|随时一键放回|永久保存全部)|(?:所有|全部)节点.{0,6}(?:都会|均会)进入回收站/u.test(s))
        availability.add(field);
      if (/(?:放回画布|回收站.{0,8}恢复节点).{0,14}(?<!不|不会|未|不能|无法)(?:自动|同时|完整|一并)(?:恢复|还原)(?:全部|所有|原来的|原有)?连线/u.test(s))
        wires.add(field);
    }
  }
  const warnings: string[] = [];
  if (copy.size) warnings.push('请核对' + [...copy].join('、') + '的恢复按钮。「恢复此版本」会覆盖当前画布，保留两版请选「恢复到新画布」。');
  if (availability.size) warnings.push('请核对' + [...availability].join('、') + '的留存范围。历史只保留部分时间点，回收站也有类型、容量与期限限制。');
  if (wires.size) warnings.push('请核对' + [...wires].join('、') + '的连线说明。放回图片节点后还要核对并补接参考图。');
  return warnings;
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
  for (const warning of [...toolbarReview(values), ...recoveryReview(values)]) check(warning);
  const gaps = missing(required);
  if (gaps.length) check('待填写' + gaps.join('、'));
  else if ('slug' in values && !slugSafe(text(values.slug))) check('请核对链接标识，建议使用英文和连字符');
  else if (Object.keys(required).every(field => field in values)) ok('标题、栏目、链接和正文已填写');

  const section = text(values.section);
  const guide = ['academy', 'cases', 'prompts'].includes(section);
  const { review, welcome, assets, recovery, film } = courseResources(values);
  const extras = missing(
    guide ? { summary: '摘要', scenario: '创作场景', difficulty: '适合水平' } : { summary: '摘要' },
  );
  if ('cover' in values && !values.cover && (guide || section === 'blog' || section === 'updates'))
    extras.push('封面');
  if ('category' in values && !hasCategory(values.category, savedCategory)) extras.push('分类');
  if (extras.length) tip('建议补充' + extras.join('、'));
  if ('prompt' in values && guide) {
    if (text(values.prompt)) ok('已填提示词，请核对来源和复现效果');
    else if (!review && !welcome && !assets && !recovery)
      tip(section === 'prompts' ? '建议提供完整的原创提示词，方便一键复制' : '可补充复现案例的提示词');
  }

  const path = text(values.practicePath);
  const lesson = lessons.find(item => item.path === path);
  const unknownCourse =
    !('section' in values) ||
    (section === 'academy' && (!('practicePath' in values) || (!path && !('slug' in values))));
  if ('practicePath' in values) {
    if (lesson) ok('已关联主站课程' + (lesson.stepCount ? ` · ${lesson.stepCount} 步` : ''));
    else if (path) check('课程路径未匹配本机目录，请核对主站入口');
    else if (recovery) ok('已关联本机找回旧稿演练');
    else if (assets) ok('已关联本机数字资产演练');
    else if (welcome) ok('已关联本机第一张画布演练');
    else if (review) ok('已关联本机客户演示');
    else if (section === 'academy' && values.slug === 'dusk-product-series') ok('已关联本机电商套图实操');
    else if (guide && !unknownCourse) tip('建议关联主站课程，方便跟练');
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
  else if (film) ok('学院本机录屏 · ' + film.chapters.length + ' 章，发布前请试播');
  else if (section === 'academy' && values.slug === 'dusk-product-series') tip('请检查本机实操与下载效果');
  else if (
    !unknownCourse &&
    'video' in values &&
    'videoUrl' in values &&
    (section === 'academy' || hasChapters)
  )
    tip(hasChapters ? '已填章节，建议补充对应视频' : '可添加教学视频或直链');
  if ('chapters' in values && (hasChapters || (hasVideo && guide))) {
    const chapters = chapterNote(values.chapters, lesson?.stepCount, !!(review || welcome || assets || recovery));
    notes.push(chapters);
    const difference = film && chapters.state === 'ok' && compareRecording(values.chapters, film.chapters);
    if (difference) tip(difference.text);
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
    section: text(visible.section),
    path: text(visible.practicePath),
    hasPathFields: 'section' in visible && 'practicePath' in visible,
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
  const canReport =
    !compact && allowed.has('section') && allowed.has('practicePath') && rows.every(row => row.hasPathFields);
  const coverage = canReport
    ? lessons.map(lesson => {
        const related = rows.filter(row => row.path === lesson.path);
        return { ...lesson, related, hasGuide: related.some(r => r.section === 'academy') };
      })
    : null;
  const review = rows.filter(needsReview);
  return { rows, total, review, coverage };
}
export type Desk = Awaited<ReturnType<typeof collectDesk>>;
