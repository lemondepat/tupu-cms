import { runtime } from '../src/runtime';

export default [
  'strapi::errors',
  'strapi::security',
  { name: 'strapi::cors', config: { origin: runtime.corsOrigins } },
  'strapi::poweredBy',
  'strapi::query',
  { name: 'strapi::body', config: { formidable: { maxFileSize: 250 * 1024 * 1024 } } },
  'global::local-access',
  'global::reader-pages',
  'strapi::session',
  'strapi::favicon',
  'strapi::public',
];
