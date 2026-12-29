const csv = (value: string | undefined) =>
  (value || '')
    .split(',')
    .map(item => item.trim())
    .filter(Boolean);

const hostFromUrl = (value: string | undefined) => {
  if (!value) return '';
  try {
    return new URL(value).host.toLowerCase();
  } catch {
    return '';
  }
};

const originFromUrl = (value: string | undefined) => {
  if (!value) return '';
  try {
    return new URL(value).origin;
  } catch {
    return '';
  }
};

export type RuntimeConfig = {
  isProduction: boolean;
  host: string;
  port: number;
  publicUrl: string;
  readerPublicUrl: string;
  trustProxy: boolean;
  allowedHosts: Set<string>;
  adminHosts: Set<string>;
  corsOrigins: string[];
  uploadOrigins: string[];
};

export function resolveRuntime(env: NodeJS.ProcessEnv = process.env): RuntimeConfig {
  const isProduction = Boolean(
    env.DATABASE_URL ||
      env.RAILWAY_ENVIRONMENT ||
      env.CMS_ALLOWED_HOSTS ||
      env.CMS_ADMIN_HOSTS ||
      env.PUBLIC_URL,
  );
  const port = Number(env.PORT || 1340);
  const host = env.HOST || (isProduction || env.PORT ? '0.0.0.0' : '127.0.0.1');
  const publicUrl = (env.PUBLIC_URL || '').trim().replace(/\/+$/, '');
  const readerPublicUrl = (env.READER_PUBLIC_URL || '').trim().replace(/\/+$/, '');
  const trustProxy = Boolean(publicUrl || env.RAILWAY_ENVIRONMENT || env.TRUST_PROXY === 'true');

  const allowedHosts = new Set<string>();
  const configuredHosts = csv(env.CMS_ALLOWED_HOSTS).map(h => h.toLowerCase());
  if (configuredHosts.length) {
    for (const item of configuredHosts) allowedHosts.add(item);
  } else if (!isProduction) {
    allowedHosts.add('127.0.0.1:1340');
    allowedHosts.add('localhost:1340');
  }

  for (const derived of [
    hostFromUrl(publicUrl),
    hostFromUrl(readerPublicUrl),
    (env.RAILWAY_PUBLIC_DOMAIN || '').trim().toLowerCase(),
    (env.RAILWAY_PRIVATE_DOMAIN || '').trim().toLowerCase(),
  ]) {
    if (!derived) continue;
    allowedHosts.add(derived);
    if (!derived.includes(':')) allowedHosts.add(`${derived}:${port}`);
  }

  const adminHosts = new Set<string>();
  for (const item of csv(env.CMS_ADMIN_HOSTS).map(h => h.toLowerCase())) {
    adminHosts.add(item);
    allowedHosts.add(item);
  }

  const corsOrigins = new Set<string>();
  const configuredCors = csv(env.CMS_CORS_ORIGINS);
  if (configuredCors.length) {
    for (const item of configuredCors) corsOrigins.add(item);
  } else if (!isProduction) {
    corsOrigins.add('http://127.0.0.1:1340');
    corsOrigins.add('http://localhost:1340');
  }
  for (const origin of [originFromUrl(publicUrl), originFromUrl(readerPublicUrl)]) {
    if (origin) corsOrigins.add(origin);
  }
  if (env.RAILWAY_PUBLIC_DOMAIN) {
    corsOrigins.add(`https://${env.RAILWAY_PUBLIC_DOMAIN.trim()}`);
  }

  const uploadOrigins = new Set<string>(['http://localhost:1340', 'http://127.0.0.1:1340']);
  for (const item of csv(env.CMS_UPLOAD_ORIGINS)) {
    const origin = originFromUrl(item);
    if (origin) uploadOrigins.add(origin);
  }
  for (const origin of [originFromUrl(publicUrl), originFromUrl(readerPublicUrl)]) {
    if (origin) uploadOrigins.add(origin);
  }
  for (const adminHost of adminHosts) {
    uploadOrigins.add(`https://${adminHost}`);
  }
  if (env.RAILWAY_PUBLIC_DOMAIN) {
    uploadOrigins.add(`https://${env.RAILWAY_PUBLIC_DOMAIN.trim()}`);
  }

  return {
    isProduction,
    host,
    port,
    publicUrl,
    readerPublicUrl,
    trustProxy,
    allowedHosts,
    adminHosts,
    corsOrigins: [...corsOrigins],
    uploadOrigins: [...uploadOrigins],
  };
}

const adminPathPattern =
  /^\/(?:admin|content-manager|content-type-builder|users-permissions|upload|i18n|mcp|draft-preview|local-review|api)(?:\/|$)/i;

export function isAdminPath(path: string) {
  return adminPathPattern.test(path);
}

export function isHealthPath(path: string, method: string) {
  return path === '/_health' && (method === 'GET' || method === 'HEAD');
}

export function isHostAllowed(host: string, config: RuntimeConfig) {
  const normalized = (host || '').trim().toLowerCase();
  if (!normalized) return false;
  if (config.allowedHosts.has(normalized)) return true;
  // Railway / reverse proxies may strip or append default port
  const bare = normalized.replace(/:(?:80|443)$/, '');
  return config.allowedHosts.has(bare);
}

export function isAdminAllowed(host: string, config: RuntimeConfig) {
  if (!config.adminHosts.size) return true;
  const normalized = (host || '').trim().toLowerCase();
  const bare = normalized.replace(/:(?:80|443)$/, '');
  return config.adminHosts.has(normalized) || config.adminHosts.has(bare);
}

export const runtime = resolveRuntime();
