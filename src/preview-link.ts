import { createHmac, timingSafeEqual } from 'node:crypto';
import { secrets } from './local';

const signature = (id: string, expires: string) =>
  createHmac('sha256', secrets.previewSecret).update(id + '.' + expires).digest('hex');

export function previewLink(id: string) {
  const expires = String(Date.now() + 15 * 60_000);
  return '/draft-preview/' + id + '?expires=' + expires + '&sig=' + signature(id, expires);
}

export function validPreview(id: string, expires: unknown, sig: unknown) {
  return /^[a-z0-9]{24}$/.test(id) && typeof expires === 'string' &&
    /^\d{13}$/.test(expires) && Number(expires) > Date.now() &&
    typeof sig === 'string' && /^[a-f0-9]{64}$/.test(sig) &&
    timingSafeEqual(Buffer.from(sig), Buffer.from(signature(id, expires)));
}

// A separate purpose and expiry prevent reuse of individual document links.
export function validReview(key: string) {
  const match = /^(\d{13})\.([a-f0-9]{64})$/.exec(key);
  return !!match && Number(match[1]) > Date.now() &&
    timingSafeEqual(Buffer.from(match[2]), Buffer.from(signature('local-reader-v1',match[1])));
}
