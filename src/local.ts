import { existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

type LocalSecrets = {
  password?: string;
  appKeys: string[];
  adminSecret: string;
  tokenSalt: string;
  transferSalt: string;
  encryptionKey: string;
  userSecret: string;
  previewSecret: string;
};

const localPath = join(homedir(), '.config', 'tupu-cms-rebuild', 'local.json');
const fileSecrets: Partial<LocalSecrets> = existsSync(localPath)
  ? JSON.parse(readFileSync(localPath, 'utf8'))
  : {};

const envKeys = (process.env.APP_KEYS || '')
  .split(',')
  .map(key => key.trim())
  .filter(Boolean);

export const secrets: LocalSecrets = {
  password: process.env.DATABASE_PASSWORD || fileSecrets.password || '',
  appKeys: envKeys.length ? envKeys : fileSecrets.appKeys || [],
  adminSecret: process.env.ADMIN_JWT_SECRET || fileSecrets.adminSecret || '',
  tokenSalt: process.env.API_TOKEN_SALT || fileSecrets.tokenSalt || '',
  transferSalt: process.env.TRANSFER_TOKEN_SALT || fileSecrets.transferSalt || '',
  encryptionKey: process.env.ENCRYPTION_KEY || fileSecrets.encryptionKey || '',
  userSecret: process.env.JWT_SECRET || fileSecrets.userSecret || '',
  previewSecret: process.env.PREVIEW_SECRET || fileSecrets.previewSecret || '',
};
