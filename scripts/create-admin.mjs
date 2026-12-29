import { randomBytes } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { request, dir } from './admin.mjs';

if ((await request('/admin/init')).data.hasAdmin) throw Error('已有管理员，无需重复创建');
const account = { email: 'editor@tupu.local', password: randomBytes(20).toString('base64url') + 'aA1!' };
writeFileSync(join(dir, 'admin.json'), JSON.stringify(account, null, 2) + '\n', { mode: 0o600, flag: 'wx' });
await request('/admin/register-admin', 'POST', { ...account, firstname: '本地编辑', lastname: '灵感图谱' });
console.log('本地编辑账号已保存至 ~/.config/tupu-cms-rebuild/admin.json');
