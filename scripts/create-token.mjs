import { writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { dir, login } from './admin.mjs';
import { teachingFields } from './token-fields.mjs';

const file = join(dir, 'mcp-token');
if (existsSync(file)) throw Error('本机已有令牌，不会重复创建');
const admin = await login();
const fields = ['title', 'section', 'slug', 'summary', 'cover', 'body', 'video','videoUrl',
  'practiceTitle', 'practicePath', 'canvasPath', 'category', 'tags', 'relatedArticles', ...teachingFields, 'readerData','demoVideo'];
const grant = (type, action) => ({
  action: 'plugin::content-manager.explorer.' + action, subject: 'api::' + type + '.' + type,
  properties: { fields: type === 'article' ? fields : ['name','slug','description'] }, conditions: [],
});
const { data } = await admin('/admin/admin-tokens', 'POST', {
  name: 'Codex · 文章草稿 ' + new Date().toISOString().slice(0,10),
  lifespan: 30 * 86400000,
  adminPermissions: [
    grant('article','read'), grant('article','create'), grant('article','update'),
    grant('category','read'), grant('tag','read'),
  ],
});
writeFileSync(file, data.accessKey, { mode: 0o600, flag: 'wx' });
console.log('已生成受限令牌，到期时间', data.expiresAt);
