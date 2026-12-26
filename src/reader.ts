import type { Core } from '@strapi/strapi';
import type { LearningFields } from './preview';

type Content = Pick<typeof import('./preview'), 'md' | 'upload' | 'httpsUrl' | 'practice' | 'canvas' | 'learningFields'>;
type Relation = { documentId?: string; publishedAt?: Date | string | null; name?: string; slug?: string };
type Article = Relation & LearningFields & {
  readerData?: unknown; title?: string; section?: string; summary?: string; body?: string;
  demoVideo?: { url?: string }; cover?: { url?: string }; video?: { url?: string }; videoUrl?: string;
  practiceTitle?: string; practicePath?: string; canvasPath?: string;
  category?: Relation; tags?: Relation[]; relatedArticles?: Relation[];
};

// 只允许读取前台所需字段。读者提交的查询参数不能改变版本、关联或排序。
function publishedQuery() {
  const filters = { publishedAt: { $notNull: true } };
  return {
    status: 'published' as const,
    fields: ['title', 'section', 'slug', 'summary', 'body', 'videoUrl', 'practiceTitle',
      'practicePath', 'canvasPath', 'publishedAt', 'scenario', 'difficulty', 'prompt', 'chapters', 'readerData'],
    populate: {
      cover: { fields: ['url'] },
      video: { fields: ['url'] },
      demoVideo: { fields: ['url'] },
      category: { filters, fields: ['name', 'publishedAt'] },
      tags: { filters, fields: ['name', 'publishedAt'] },
      relatedArticles: { filters, fields: ['slug', 'publishedAt'] },
    },
  };
}

function renderBody(md: Content['md'], body: string) {
  const env = {};
  const tokens = md.parse(body, env);
  const paragraphs: string[] = [];
  let step = 0;
  for (const token of tokens) {
    if (token.type === 'heading_open' && token.tag === 'h2') token.attrSet('id', 'step-' + ++step);
    if (token.type === 'inline') {
      paragraphs.push((token.children || []).map(child =>
        child.type === 'softbreak' || child.type === 'hardbreak' ? ' ' : child.content
      ).join(''));
    } else if (token.type === 'fence' || token.type === 'code_block') {
      paragraphs.push(token.content);
    }
  }
  return {
    bodyHtml: md.renderer.render(tokens, md.options, env),
    bodyText: paragraphs.join('\n').trim(),
  };
}

const published = (entry: Relation) => Boolean(entry?.publishedAt);

function articleData(row: Article, { md, upload, httpsUrl, practice, canvas, learningFields }: Content) {
  return {
    title: row.title || '', section: row.section || '', slug: row.slug || '', summary: row.summary || '',
    ...learningFields(row),
    ...(row.readerData && typeof row.readerData === 'object' ? { readerData: row.readerData } : {}),
    ...renderBody(md, row.body || ''),
    ...(upload(row.demoVideo?.url) ? { demoVideo: upload(row.demoVideo?.url) } : {}),
    cover: upload(row.cover?.url), video: upload(row.video?.url) || httpsUrl(row.videoUrl),
    practiceTitle: row.practiceTitle || '',
    practicePath: practice.test(row.practicePath) ? row.practicePath : '',
    canvasPath: canvas.test(row.canvasPath) ? row.canvasPath : '',
    category: published(row.category) ? row.category.name || '' : '',
    tags: (row.tags || []).filter(published).map(tag => tag.name).filter(Boolean),
    relatedSlugs: (row.relatedArticles || []).filter(published).map(item => item.slug).filter(Boolean),
    publishedAt: row.publishedAt instanceof Date ? row.publishedAt.toISOString() : row.publishedAt || '',
  };
}

export function readerRoutes(strapi: Core.Strapi, content: Content): Core.RouteInput[] {
  const path = '/reader-api/articles';
  return [{
    method: 'GET', path, config: { auth: false },
    async handler(ctx) {
      const articles = await strapi.documents('api::article.article').findMany({
        ...publishedQuery(), sort: 'publishedAt:desc',
      });
      ctx.body = { data: articles.filter(published).map(row => articleData(row, content)) };
    },
  }, {
    method: 'GET', path: path + '/:slug', config: { auth: false },
    async handler(ctx) {
      const { slug } = ctx.params;
      if (!/^[A-Za-z0-9_.~-]+$/.test(slug)) return ctx.notFound();
      const row = await strapi.documents('api::article.article').findFirst({
        ...publishedQuery(), filters: { slug: { $eq: slug } },
      });
      if (!published(row)) return ctx.notFound();
      ctx.body = { data: articleData(row, content) };
    },
  }];
}

// Independent, opt-in editorial preview. The reader API above always stays published-only.
export function reviewRoute(strapi: Core.Strapi, content: Content, valid: (key: string) => boolean): Core.RouteInput {
  return {
    method: 'GET', path: '/local-review/catalog', config: { auth: false },
    async handler(ctx) {
      ctx.set('Cache-Control', 'private, no-store');
      ctx.set('X-Robots-Tag', 'noindex, nofollow');
      if (!['127.0.0.1','::1','::ffff:127.0.0.1'].includes(ctx.req.socket.remoteAddress || '') ||
          !valid(ctx.get('X-Local-Review'))) return ctx.notFound();
      const articles = await strapi.documents('api::article.article').findMany({
        ...publishedQuery(), status: 'draft', sort: 'updatedAt:desc', fields: [...publishedQuery().fields,'updatedAt'],
      });
      ctx.body = { review: true, data: articles.map(row => ({
        ...articleData(row, content), reviewDate: row.updatedAt,
      })) };
    }
  };
}
