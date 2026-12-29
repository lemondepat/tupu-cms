import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

export const base = 'http://127.0.0.1:1340';
export const dir = join(homedir(), '.config', 'tupu-cms-rebuild');
export const credentials = () => JSON.parse(readFileSync(join(dir, 'admin.json'), 'utf8'));
export async function request(path, method = 'GET', body, token) {
  const json = body && !(body instanceof FormData);
  const response = await fetch(base + path, {
    method, redirect: 'error',
    headers: {
      ...(json && { 'Content-Type': 'application/json' }),
      ...(token && { Authorization: 'Bearer ' + token }),
    },
    body: json ? JSON.stringify(body) : body,
  });
  if (!response.ok) {
    const error = (await response.json().catch(() => ({}))).error;
    throw Error([method, path, response.status, error?.message, error?.details?.errors?.map(e => e.message)].join(' '));
  }
  return response.status === 204 ? null : response.json();
}
export async function login() {
  const { data } = await request('/admin/login', 'POST', credentials());
  return (path, method, body) => request(path, method, body, data.token);
}
