import type { Article, Lesson } from './data';
import { faq, guides, type ReferenceEntry } from './resources';

import { sketchId, boardHome, sheets } from './sketch';

export type Entry = ReferenceEntry & {
  article?: Article;
  path: string;
  practiceChanged?: boolean;
  linkedPractice?: { lessonId: string; actions: { href: string; label: string }[] };
};

// A published help article can point into a classroom without embedding it.
// Keep only the author's actual links to that lesson. Removing a link, using
// another lesson, or showing example Markdown in a code block must retire it.
function publishedPractice(article: Article, item?: ReferenceEntry): Entry['linkedPractice'] {
  if (article.practicePath || !item?.lessonId || article.slug !== item.id) return;
  const lessonId = item.lessonId;
  const course = '/academy/course-' + lessonId;
  const actions = new Map<string, string>();
  // The server renders validated links as <a href="..."> and escapes raw HTML.
  for (const [, url] of (article.bodyHtml || '').matchAll(/<a href="(\/[^"]+)"/g)) {
    const href = url.replaceAll('&amp;', '&');
    if (lessonId === sketchId && (href === boardHome || Object.values(sheets).includes(href))) {
      actions.set(href, href === sheets.blank ? '打开空白画板' : href === sheets.trace ? '打开描摹画板' : '打开画板');
    }
    if (!href.startsWith(course + '?drill=1')) continue;
    const detail = href.slice((course + '?drill=1').length);
    const step = detail.match(/^&step=([1-9]\d*)$/);
    const film = detail.match(/^&(?:[a-z]+film|studio|extract)=1(?:&chapter=([1-9]\d*))?$/);
    if (!detail || detail === '&inspect=1') actions.set(href, '进入练习');
    if (step) actions.set(href, '试做第 ' + step[1] + ' 步');
    if (film) actions.set(href, film[1] ? '看实录第 ' + film[1] + ' 章' : '看操作实录');
  }
  if (!actions.size) return;
  return { lessonId, actions: Array.from(actions, ([href, label]) => ({ href, label })) };
}

const normalize = (text: string) =>
  text
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\s。？?！!]+/g, '');

// Only the server can mark a row as available for local review. A draft flag
// or reviewDate nested inside editable readerData never grants visibility.
const field = (value: unknown) => typeof value === 'string' ? value.trim() || undefined : undefined;
const entryId = (value: unknown) =>
  typeof value === 'string' && /^[a-z0-9-]+$/.test(value) ? value : undefined;

// 帮助页、搜索和课程答疑共用同一份可见内容。保留旧的帮助链接，不混入旧步骤和正文。
export function references(articles: Article[], section: 'help' | 'faq'): Entry[] {
  const base = section === 'faq' ? faq : guides;
  const reviewing = articles.some(a => !!a.reviewDate);
  const entries: Entry[] = [];
  const used = new Set<string>();
  const titles = new Set<string>();
  const live = articles
    .filter(a => a.section === section && (a.publishedAt || a.reviewDate))
    .sort((a, b) => Date.parse(b.reviewDate || b.publishedAt) - Date.parse(a.reviewDate || a.publishedAt));
  for (const article of live) {
    const title = normalize(article.title);
    const item = base.find(x => x.id === article.slug) || base.find(x => normalize(x.title) === title);
    const id = item?.id || article.slug;
    if (used.has(id) || titles.has(title)) continue;
    used.add(id);
    titles.add(title);
    const support = article.readerData?.kind === 'support' ? article.readerData : undefined;
    const legacy = !support && !reviewing ? item : undefined;
    const lessonId = entryId(support?.lessonId);
    const step = support?.lessonStep;
    entries.push({
      id,
      group: field(support?.group) || article.category || article.scenario || legacy?.group || '其他',
      title: article.title,
      body: article.summary || article.bodyText,
      lessonId,
      lessonStep: lessonId && Number.isSafeInteger(step) && step > 0 ? step : undefined,
      // Special recording links belong to the original lesson and step only.
      practiceChanged: !!support && (lessonId !== item?.lessonId || step !== item?.lessonStep),
      relatedId: entryId(support?.relatedId) || legacy?.relatedId,
      linkedPractice: publishedPractice(article, legacy),
      keywords: field(support?.keywords) || legacy?.keywords,
      article,
      path: article.href,
    });
  }
  if (reviewing) return entries;
  for (const entry of base) {
    if (!used.has(entry.id) && !titles.has(normalize(entry.title)))
      entries.push({ ...entry, path: '/' + section + '?topic=' + encodeURIComponent(entry.id) });
  }
  return entries;
}

export function referenceText(entry: Entry) {
  const { title, group, body, steps, tip, keywords, article } = entry;
  return [
    title,
    group,
    body,
    ...(steps || []),
    tip,
    keywords,
    article?.bodyText,
    ...(article?.tags || []),
  ].join(' ');
}

export function lessonReferences(articles: Article[], lesson?: Lesson, article?: Article) {
  function matches(e: Entry) {
    if (e.article) {
      return (
        e.article.href !== article?.href &&
        (article?.relatedSlugs?.includes(e.article.slug) ||
          !!(lesson && (e.lessonId === lesson.id || e.article.practicePath === lesson.path ||
            e.linkedPractice?.lessonId === lesson.id)))
      );
    }
    return !!lesson && lesson.id === e.lessonId;
  }
  return {
    questions: references(articles, 'faq').filter(matches),
    guide: references(articles, 'help').find(matches),
  };
}
