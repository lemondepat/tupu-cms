import type { Core } from '@strapi/strapi';
import { tools } from '../access';

const middleware: Core.MiddlewareFactory = () => async (ctx, next) => {
  if (!['127.0.0.1:1340', 'localhost:1340'].includes(ctx.host)) return ctx.forbidden();
  if (ctx.method === 'POST' && /^\/mcp\/?$/i.test(ctx.path)) {
    const messages = [ctx.request.body].flat();
    for (const message of messages) {
      if (message?.method === 'tools/call' && !tools.has(message.params?.name)) {
        ctx.status = 403;
        ctx.body = { jsonrpc: '2.0', id: message.id ?? null, error: { code: -32003, message: '仅允许读取内容和编辑文章草稿' } };
        return;
      }
    }
  }
  await next();
};
export default middleware;
