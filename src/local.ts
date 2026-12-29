import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

export const secrets = JSON.parse(readFileSync(join(homedir(), '.config', 'tupu-cms-rebuild', 'local.json'), 'utf8'));
