import type { Core } from '@strapi/strapi';
import { errors } from '@strapi/utils';
import { allowTokenAction } from './access';
import { validPreview, validReview } from './preview-link';
import * as preview from './preview';
import { readerRoutes, reviewRoute } from './reader';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';

export default {
  register({ strapi }: { strapi: Core.Strapi }) {
    strapi.customFields.register({
      name: 'teaching-chapters', type: 'json', inputSize: { default: 12, isResizable: false },
    });
    strapi.customFields.register({
      name: 'reader-content', type: 'json', inputSize: { default: 12, isResizable: false },
    });
    strapi.documents.use(async (context, next) => {
      const strategy = strapi.requestContext.get()?.state?.auth?.strategy?.name;
      if (strategy === 'mcp' || strategy === 'admin-token') {
        const { status } = context.params as { status?: string };
        if (!allowTokenAction(context.uid, context.action, status)) {
          throw new errors.ForbiddenError('此令牌只能读取内容、创建和编辑文章草稿');
        }
      }
      if (context.uid === 'api::article.article' && ['create','update'].includes(context.action)) {
        const { data } = context.params as { data?: { chapters?: unknown } };
        if (data?.chapters != null) {
          const chapters = preview.chaptersOf(data.chapters);
          if (!chapters) {
            throw new errors.ValidationError('请为每个视频章节填写起始秒数和标题，跟练步骤可留空或填写从 1 开始的整数。');
          }
          data.chapters = chapters;
        }
      }
      return next();
    });
    strapi.server.routes([...readerRoutes(strapi, preview), reviewRoute(strapi, preview, validReview)]);
    strapi.server.routes([{
      method: 'GET',
      path: '/draft-preview/:id',
      config: { auth: false },
      async handler(ctx) {
        const { id } = ctx.params;
        if (!validPreview(id, ctx.query.expires, ctx.query.sig)) return ctx.notFound();
        const draft = await strapi.documents('api::article.article').findOne({
          documentId: id, status: 'draft', populate: ['cover', 'video'],
        });
        if (!draft) return ctx.notFound();
        ctx.set('Cache-Control', 'private, no-store');
        ctx.set('Referrer-Policy', 'no-referrer');
        const nonce = randomBytes(18).toString('base64');
        ctx.set('Content-Security-Policy', preview.previewPolicy(nonce) + "; frame-ancestors 'self'");
        ctx.type = 'html';
        const inventory = await readFile(join(strapi.dirs.static.public,'learn','recordings-index.json'),'utf8')
          .then(raw=>JSON.parse(raw)).catch(()=>[]);
        const localGuide = preview.localGuideFor(draft.slug);
        if (draft.section==='academy' && localGuide && !draft.practicePath && Array.isArray(inventory)) {
          const guide = await readFile(join(strapi.dirs.static.public,'learn','kits',localGuide+'.json'),'utf8')
            .then(raw=>preview.chaptersOf(JSON.parse(raw))).catch(()=>null);
          if(guide) inventory.push({path:'/academy/'+draft.slug,chapters:guide.map(({seconds,title})=>({seconds,title}))});
        }
        ctx.body = preview.renderPreview(draft,inventory,nonce);
      },
    }]);
  },
};
