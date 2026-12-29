// Public API of the research engine.

export * from './types';
export { loadConfig, type EngineConfig } from './config';
export { createEngine, type Engine, type EngineStatus } from './create-engine';
export { runResearch, ResearchError, PIPELINE, type RunOptions } from './pipeline/runner';
export type { EngineDeps } from './pipeline/context';
export type * from './providers/types';
export { MemoryCache, NoCache } from './providers/memory-cache';

export { parseName, initials, nameKey } from './domain/names';
export { PATTERN_IDS, renderEmail, type PatternId } from './domain/patterns';
export { registrableDomain, looksLikeDomain, isLinkedInProfileUrl, toUrl } from './domain/urls';
