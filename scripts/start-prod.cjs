const { existsSync } = require('node:fs');
const { join } = require('node:path');
const { createStrapi } = require('@strapi/strapi');

process.env.STRAPI_TELEMETRY_DISABLED ||= 'true';

const appDir = process.cwd();
const distDir = join(appDir, 'dist');

if (!existsSync(join(distDir, 'src', 'index.js'))) {
  console.error('[tupu-cms] 未找到 dist/src/index.js，请先运行 npm run build');
  process.exit(1);
}

const app = createStrapi({ appDir, distDir });
let stopping = false;

async function shutdown(signal) {
  if (stopping) return;
  stopping = true;
  console.log(`[tupu-cms] 收到 ${signal}，优雅关闭中…`);
  const timer = setTimeout(() => {
    console.warn('[tupu-cms] 关闭超时，强制以 0 退出');
    process.exit(0);
  }, 10_000);
  timer.unref();
  try {
    await app.destroy();
    console.log('[tupu-cms] 已优雅退出');
  } catch (error) {
    console.error('[tupu-cms] 优雅关闭时出错：', error);
  }
  process.exit(0);
}

process.on('SIGTERM', () => void shutdown('SIGTERM'));
process.on('SIGINT', () => void shutdown('SIGINT'));

app.start().catch(error => {
  console.error('[tupu-cms] 启动失败：', error);
  process.exit(1);
});
