// Only provisions an unused local database in the Mac's Docker instance.
import { randomBytes } from 'node:crypto';
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { homedir } from 'node:os';
import { join } from 'node:path';

const dir = join(homedir(), '.config', 'tupu-cms-rebuild');
const file = join(dir, 'local.json');
const docker = (...args) => execFileSync('docker', args, { encoding: 'utf8' }).trim();
if (process.env.DOCKER_HOST || !docker('context', 'inspect', '--format', '{{.Endpoints.docker.Host}}').startsWith('unix://')) {
  throw Error('请使用本机 Docker socket');
}
const query = sql => execFileSync('docker', [
  'exec', '-i', 'tupu-pg', 'psql', '-X', '-U', 'postgres', '-d', 'postgres', '-v', 'ON_ERROR_STOP=1', '-Atq',
], { input: sql, encoding: 'utf8' }).trim();
if (existsSync(file) || query("SELECT 1 FROM pg_database WHERE datname='tupu_cms_rebuild' UNION ALL SELECT 1 FROM pg_roles WHERE rolname='tupu_cms_rebuild';")) {
  throw Error('发现已有配置、数据库或账号，停止以保护原有内容。已有环境可直接 npm run build 和 npm start。');
}
const secret = () => randomBytes(32).toString('hex');
const local = {
  password: secret(), appKeys: [secret(),secret(),secret(),secret()],
  adminSecret: secret(), tokenSalt: secret(), transferSalt: secret(),
  encryptionKey: secret(), userSecret: secret(), previewSecret: secret(),
};
mkdirSync(dir, { recursive: true, mode: 0o700 });
writeFileSync(file, JSON.stringify(local), { mode: 0o600, flag: 'wx' });
query(`CREATE ROLE tupu_cms_rebuild LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOREPLICATION PASSWORD '${local.password}';
CREATE DATABASE tupu_cms_rebuild WITH OWNER tupu_cms_rebuild ENCODING 'UTF8' TEMPLATE template0;
REVOKE ALL ON DATABASE tupu_cms_rebuild FROM PUBLIC;`);
console.log('本机 tupu_cms_rebuild 数据库与专用角色已创建。');
