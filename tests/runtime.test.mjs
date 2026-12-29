import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  isAdminAllowed,
  isAdminPath,
  isHealthPath,
  isHostAllowed,
  resolveRuntime,
} from '../src/runtime.ts';
import { upload } from '../src/preview.ts';

test('默认本机模式保留 127.0.0.1:1340 与 localhost:1340 并开放全部本地路由', () => {
  const cfg = resolveRuntime({});
  assert.equal(cfg.isProduction, false);
  assert.equal(cfg.host, '127.0.0.1');
  assert.equal(cfg.port, 1340);
  assert.equal(isHostAllowed('127.0.0.1:1340', cfg), true);
  assert.equal(isHostAllowed('localhost:1340', cfg), true);
  assert.equal(isHostAllowed('outside.example', cfg), false);
  assert.equal(isAdminAllowed('127.0.0.1:1340', cfg), true);
});

test('Railway 生产模式支持双主站域名访问读者页，并将后台与 MCP 隔离在管理子域', () => {
  const cfg = resolveRuntime({
    DATABASE_URL: 'postgresql://postgres:pw@postgres.railway.internal:5432/railway',
    PORT: '8080',
    RAILWAY_ENVIRONMENT: 'production',
    RAILWAY_PRIVATE_DOMAIN: 'tupu-cms.railway.internal',
    PUBLIC_URL: 'https://cms.tupu.design',
    READER_PUBLIC_URL: 'https://tupu.design',
    CMS_ALLOWED_HOSTS: 'cms.tupu.design,tupu.design,tupudesign.cn',
    CMS_ADMIN_HOSTS: 'cms.tupu.design',
    CMS_CORS_ORIGINS: 'https://cms.tupu.design,https://tupu.design,https://tupudesign.cn',
  });

  assert.equal(cfg.isProduction, true);
  assert.equal(cfg.host, '0.0.0.0');
  assert.equal(cfg.port, 8080);
  assert.equal(cfg.trustProxy, true);

  for (const host of ['tupu.design', 'tupudesign.cn', 'cms.tupu.design', 'tupu-cms.railway.internal:8080']) {
    assert.equal(isHostAllowed(host, cfg), true, host);
  }
  assert.equal(isHostAllowed('127.0.0.1:1340', cfg), false);
  assert.equal(isHostAllowed('evil.example', cfg), false);

  assert.equal(isAdminAllowed('cms.tupu.design', cfg), true);
  assert.equal(isAdminAllowed('tupu.design', cfg), false);
  assert.equal(isAdminAllowed('tupudesign.cn', cfg), false);

  for (const path of ['/admin', '/admin/editorial', '/mcp', '/api/articles', '/draft-preview/abc', '/content-manager/x']) {
    assert.equal(isAdminPath(path), true, path);
  }
  for (const path of ['/help', '/faq', '/academy', '/reader-api/articles', '/uploads/a.png', '/reader/app.js']) {
    assert.equal(isAdminPath(path), false, path);
  }

  assert.equal(isHealthPath('/_health', 'GET'), true);
  assert.equal(isHealthPath('/_health', 'POST'), false);
  assert.equal(isHealthPath('/admin', 'GET'), false);

  // 生产富文本插图只剥离允许的管理/主站源地址，仍拒绝外站
  assert.equal(upload('https://cms.tupu.design/uploads/guide.png', cfg.uploadOrigins), '/uploads/guide.png');
  assert.equal(upload('https://tupu.design/uploads/guide.png', cfg.uploadOrigins), '/uploads/guide.png');
  assert.equal(upload('https://outside.example/uploads/guide.png', cfg.uploadOrigins), '');
});
