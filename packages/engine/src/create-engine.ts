import { loadConfig, type EngineConfig } from './config';
import { GeminiResearchModel } from './providers/gemini/gemini-model';
import { LurkApiClient } from './providers/lurkapi';
import { MemoryCache } from './providers/memory-cache';
import type { Cache } from './providers/types';
import { WebFetcher } from './providers/web-fetcher';
import type { EngineDeps } from './pipeline/context';

export interface EngineStatus {
  gemini: boolean;
  lurkapi: boolean;
  model: string;
}

/**
 * Wire the real providers from configuration.
 * A LurkAPI client is created per search so its credit count belongs to that search.
 */
export function createEngine(
  config: EngineConfig = loadConfig(),
  cache: Cache = new MemoryCache(),
) {
  const model = config.gemini.apiKey
    ? new GeminiResearchModel({ apiKey: config.gemini.apiKey, model: config.gemini.model })
    : null;

  const depsForRun = (): EngineDeps => {
    const lurk = config.lurk.apiKey
      ? new LurkApiClient({
          apiKey: config.lurk.apiKey,
          maxCreditsPerPage: config.lurk.maxCreditsPerPage,
        })
      : null;
    const fetcher = new WebFetcher({ userAgent: config.research.userAgent, fallback: lurk });
    return { config, model, lurk, fetcher, cache };
  };

  const status: EngineStatus = {
    gemini: !!model,
    lurkapi: !!config.lurk.apiKey,
    model: config.gemini.model,
  };
  return { config, status, depsForRun };
}

export type Engine = ReturnType<typeof createEngine>;
