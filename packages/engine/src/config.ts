import { z } from 'zod';

const int = (fallback: number, min: number, max: number) =>
  z.coerce.number().int().min(min).max(max).catch(fallback).default(fallback);

const EnvSchema = z.object({
  GEMINI_API_KEY: z.string().trim().optional(),
  GEMINI_MODEL: z
    .string()
    .trim()
    .min(1)
    .catch('gemini-3.5-flash-lite')
    .default('gemini-3.5-flash-lite'),
  LURKAPI_API_KEY: z.string().trim().optional(),
  LURKAPI_MAX_CREDITS_PER_PAGE: int(5, 1, 30),
  LURKAPI_MAX_PROFILES: int(15, 0, 40),
  RESEARCH_MAX_PAGES: int(30, 5, 80),
  RESEARCH_TIMEOUT_MS: int(150_000, 20_000, 600_000),
  CRAWLER_USER_AGENT: z
    .string()
    .trim()
    .min(1)
    .catch('DakiyaBot/0.1 (+https://github.com/amit429/dakiya)')
    .default('DakiyaBot/0.1 (+https://github.com/amit429/dakiya)'),
  BLOCKED_DOMAINS: z.string().optional(),
});

export interface EngineConfig {
  gemini: { apiKey: string | null; model: string };
  lurk: { apiKey: string | null; maxCreditsPerPage: number; maxProfiles: number };
  research: { maxPages: number; timeoutMs: number; userAgent: string };
  blockedDomains: string[];
}

/** Read engine settings from environment variables, with safe defaults. */
export function loadConfig(env: Record<string, string | undefined> = process.env): EngineConfig {
  const e = EnvSchema.parse(env);
  return {
    gemini: { apiKey: e.GEMINI_API_KEY || null, model: e.GEMINI_MODEL },
    lurk: {
      apiKey: e.LURKAPI_API_KEY || null,
      maxCreditsPerPage: e.LURKAPI_MAX_CREDITS_PER_PAGE,
      maxProfiles: e.LURKAPI_MAX_PROFILES,
    },
    research: {
      maxPages: e.RESEARCH_MAX_PAGES,
      timeoutMs: e.RESEARCH_TIMEOUT_MS,
      userAgent: e.CRAWLER_USER_AGENT,
    },
    blockedDomains: (e.BLOCKED_DOMAINS ?? '')
      .split(',')
      .map((d) => d.trim().toLowerCase())
      .filter(Boolean),
  };
}
