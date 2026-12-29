import 'server-only';
import { createEngine, loadConfig, MemoryCache, type Engine } from '@dakiya/engine';

// One engine per server process. The global survives hot reloads in development.
const globalForEngine = globalThis as unknown as { dakiyaEngine?: Engine };

export function getEngine(): Engine {
  globalForEngine.dakiyaEngine ??= createEngine(loadConfig(process.env), new MemoryCache(500));
  return globalForEngine.dakiyaEngine;
}
