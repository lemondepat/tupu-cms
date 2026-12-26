import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { base, dir, login } from './admin.mjs';
import { withTeachingFields } from './token-fields.mjs';

// 限本机。仅使用与本机令牌文件完全匹配的记录，不重签密钥或续期。
if (base !== 'http://127.0.0.1:1337') throw Error('仅支持本机 CMS。');
const key = readFileSync(join(dir, 'mcp-token'), 'utf8').trim();
if (!key) throw Error('本机草稿令牌为空。');
const admin = await login();
const { data: tokens } = await admin('/admin/admin-tokens');
const candidates = tokens.filter(item => /^Codex · 文章草稿 \d{4}-\d{2}-\d{2}$/.test(item.name));
let matched = false;
for (const { id } of candidates) {
  const path = '/admin/admin-tokens/' + encodeURIComponent(id);
  const { data: token } = await admin(path);
  if (token.kind !== 'admin' || token.accessKey !== key) continue;
  const next = withTeachingFields(token.adminPermissions, true);
  const needsChange = next.some((rule, i) =>
    rule.properties?.fields?.length !== token.adminPermissions[i].properties?.fields?.length);
  if (needsChange) {
    await admin(path, 'PUT', { adminPermissions: next });
    console.log('已同步本机 Codex 草稿令牌的教学和结构化内容字段。');
  } else {
    console.log('本机 Codex 草稿令牌的字段配置无需更新。');
  }
  matched = true;
  break;
}
if (!matched) throw Error('没有与本机密钥匹配的 Codex 草稿令牌，未修改。');
