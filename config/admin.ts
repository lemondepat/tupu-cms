import { secrets } from '../src/local';
import { previewLink } from '../src/preview-link';
import { runtime } from '../src/runtime';

export default {
  auth: { secret: secrets.adminSecret },
  apiToken: { salt: secrets.tokenSalt },
  transfer: { token: { salt: secrets.transferSalt } },
  secrets: { encryptionKey: secrets.encryptionKey },
  flags: { nps: false, promoteEE: false, survey: false },
  preview: {
    enabled: true,
    config: {
      allowedOrigins: ["'self'", ...(runtime.readerPublicUrl ? [runtime.readerPublicUrl] : [])],
      async handler(uid: string, { documentId, status }: { documentId: string; status?: string }) {
        if (uid !== 'api::article.article' || !documentId) return;
        const ctx = strapi.requestContext.get();
        if (!ctx?.state.userAbility?.can('plugin::content-manager.explorer.read', uid)) return;
        if (status === 'published') {
          const article = await strapi.documents(uid).findOne({
            documentId, status: 'published', fields: ['section', 'slug', 'readerData'],
          });
          if (!article?.slug || !article.section) return;
          const route = article.section === 'updates' ? 'changelog'
            : article.section === 'academy' && article.readerData?.kind === 'path' ? 'paths'
            : article.section;
          const origin = runtime.readerPublicUrl || ctx.origin;
          return origin + '/' + route + '/' + encodeURIComponent(article.slug);
        }
        return ctx.origin + previewLink(documentId);
      },
    },
  },
};
