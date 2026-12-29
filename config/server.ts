import { secrets } from '../src/local';
import { runtime } from '../src/runtime';

export default {
  host: runtime.host,
  port: runtime.port,
  ...(runtime.publicUrl ? { url: runtime.publicUrl } : {}),
  proxy: runtime.trustProxy,
  app: { keys: secrets.appKeys },
  mcp: { enabled: true },
  cron: { enabled: false },
};
