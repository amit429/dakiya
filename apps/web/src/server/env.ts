import 'server-only';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

let loaded = false;

/**
 * Load the one .env at the repo root, shared with the command-line runner.
 * Next.js only reads .env files inside apps/web, so this fills the gap.
 * Variables already set (by the host, Docker or Cloud Run) always win.
 */
export function loadRootEnv(): string | null {
  if (loaded) return null;
  loaded = true;
  for (const dir of [
    process.cwd(),
    resolve(process.cwd(), '..'),
    resolve(process.cwd(), '../..'),
  ]) {
    const file = resolve(dir, '.env');
    if (existsSync(file) && existsSync(resolve(dir, 'pnpm-workspace.yaml'))) {
      process.loadEnvFile(file);
      return file;
    }
  }
  return null;
}
