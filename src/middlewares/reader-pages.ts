import type { Core } from '@strapi/strapi';
import { createReadStream } from 'node:fs';
import { lstat, readFile } from 'node:fs/promises';
import { join } from 'node:path';

const page = /^\/(?:academy|paths|cases|prompts|changelog|blog|help|faq)(?:\/[a-zA-Z0-9._~-]+)?\/?$/;
const mediaPath = /^\/uploads\/[a-zA-Z0-9_~-][a-zA-Z0-9._~-]*\.(mp4|mov|webm)$/i;
const mediaTypes = new Map([['mp4', 'video/mp4'], ['mov', 'video/quicktime'], ['webm', 'video/webm']]);

const readerPages: Core.MiddlewareFactory = (_options, { strapi }) => async (ctx, next) => {
  if (ctx.method !== 'GET' && ctx.method !== 'HEAD') return next();
  const media = mediaPath.exec(ctx.path);
  if (media) {
    ctx.set('Accept-Ranges', 'bytes');
    // Browsers seek with a single byte range. Leave full and multipart requests to Strapi.
    const range = /^bytes=(\d*)-(\d*)$/i.exec(ctx.get('Range'));
    if (!range || (!range[1] && !range[2])) return next();
    const file = join(strapi.dirs.static.public, ctx.path);
    const info = await lstat(file).catch((error: NodeJS.ErrnoException) => {
      if (['ENOENT', 'ENOTDIR', 'ENAMETOOLONG'].includes(error.code)) return null;
      throw error;
    });
    if (!info?.isFile()) return ctx.notFound();
    const modified = info.mtime.toUTCString();
    if (ctx.get('If-Range') && ctx.get('If-Range') !== modified) return next();
    const { size } = info;
    const start = range[1] ? Number(range[1]) : Math.max(0, size - Number(range[2]));
    const end = range[1] && range[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
    if (start > end) {
      ctx.status = 416;
      ctx.set('Content-Range', 'bytes */' + size);
      ctx.body = Buffer.alloc(0);
      return;
    }
    ctx.status = 206;
    ctx.type = mediaTypes.get(media[1].toLowerCase());
    ctx.set('Content-Range', `bytes ${start}-${end}/${size}`);
    ctx.set('Last-Modified', modified);
    ctx.length = end - start + 1;
    if (ctx.method === 'GET') ctx.body = createReadStream(file, { start, end });
    return;
  }
  if (ctx.path === '/') return ctx.redirect('/academy');
  if (!page.test(ctx.path)) return next();
  ctx.type = 'html';
  ctx.set('Cache-Control', 'no-cache');
  ctx.set('Referrer-Policy', 'no-referrer');
  ctx.set('Content-Security-Policy', "default-src 'self'; img-src 'self' blob:; media-src 'self' https: blob:; object-src 'none'; style-src 'self' 'unsafe-inline'; base-uri 'none'; frame-ancestors 'self'; form-action 'self'");
  ctx.body = await readFile(join(strapi.dirs.static.public, 'reader/index.html'), 'utf8');
};
export default readerPages;
