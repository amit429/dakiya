import 'server-only';
import { createEngine, loadConfig, MemoryCache, type Engine } from '@dakiya/engine';
import { loadRootEnv } from './env';

// One engine per server process. The global survives hot reloads in development.
const globalForEngine = globalThis as unknown as { dakiyaEngine?: Engine };

export function getEngine(): Engine {
  loadRootEnv();
  globalForEngine.dakiyaEngine ??= createEngine(loadConfig(process.env), new MemoryCache(500));
  return globalForEngine.dakiyaEngine;
}
