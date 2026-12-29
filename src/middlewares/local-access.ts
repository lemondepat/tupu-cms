import type { Core } from '@strapi/strapi';
import { tools } from '../access';
import { isAdminAllowed, isAdminPath, isHealthPath, isHostAllowed, runtime } from '../runtime';

const middleware: Core.MiddlewareFactory = () => async (ctx, next) => {
  if (isHealthPath(ctx.path, ctx.method)) {
    await next();
    return;
  }
  if (!isHostAllowed(ctx.host, runtime)) return ctx.forbidden();
  if (isAdminPath(ctx.path) && !isAdminAllowed(ctx.host, runtime)) return ctx.notFound();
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
