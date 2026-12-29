import { secrets } from '../src/local';

export default {
  connection: {
    client: 'postgres',
    connection: {
      host: '127.0.0.1',
      port: 5432,
      database: 'tupu_cms_rebuild',
      user: 'tupu_cms_rebuild',
      password: secrets.password,
      schema: 'public',
    },
    pool: { min: 0, max: 6 },
  },
};
