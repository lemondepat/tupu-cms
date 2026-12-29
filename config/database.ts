import { secrets } from '../src/local';

const databaseUrl = (process.env.DATABASE_URL || '').trim();
const useSsl = process.env.DATABASE_SSL === 'true';

export default {
  connection: {
    client: 'postgres',
    connection: databaseUrl
      ? {
          connectionString: databaseUrl,
          ssl: useSsl ? { rejectUnauthorized: false } : false,
          schema: process.env.DATABASE_SCHEMA || 'public',
        }
      : {
          host: process.env.DATABASE_HOST || '127.0.0.1',
          port: Number(process.env.DATABASE_PORT || 5432),
          database: process.env.DATABASE_NAME || 'tupu_cms_rebuild',
          user: process.env.DATABASE_USERNAME || 'tupu_cms_rebuild',
          password: secrets.password,
          schema: process.env.DATABASE_SCHEMA || 'public',
        },
    pool: { min: 0, max: databaseUrl ? 10 : 6 },
  },
};
