import { secrets } from '../src/local';

export default {
  'users-permissions': { config: { jwtSecret: secrets.userSecret } },
  upload: {
    config: {
      sizeLimit: 250 * 1024 * 1024,
      security: {
        allowedTypes: ['image/png','image/jpeg','image/webp','image/avif','image/gif','video/mp4','video/webm','video/quicktime'],
      },
    },
  },
};
