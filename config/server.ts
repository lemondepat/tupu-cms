import { secrets } from '../src/local';

export default {
  host: '127.0.0.1',
  port: 1340,
  app: { keys: secrets.appKeys },
  mcp: { enabled: true },
  cron: { enabled: false },
};
