import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { base, dir } from './admin.mjs';

export async function rpc(method, params = {}) {
  const token = readFileSync(join(dir, 'mcp-token'), 'utf8').trim();
  const res = await fetch(base + '/mcp', {
    method: 'POST', redirect:'error',
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' },
    body: JSON.stringify({ jsonrpc:'2.0', id: 1, method, params }),
  });
  const text = await res.text();
  const { error, result } = JSON.parse(text.startsWith('{') ? text : text.split('\n').find(l => l.startsWith('data:')).slice(5));
  if (error) throw Error(error.message);
  return result;
}
export async function call(name, args = {}) {
  const result = await rpc('tools/call', { name, arguments: args });
  const raw = result.content[0].text;
  if (result.isError) throw Error(raw);
  return result.structuredContent || JSON.parse(raw);
}
