'use client';

import { z } from 'zod';
import { GoalSchema, SenioritySchema, TeamSchema } from '@dakiya/engine/types';
import { createLocalStore } from '@/lib/local-store';

export const RETENTION_DAYS = [0, 30, 7, 1] as const;

export const SettingsSchema = z.object({
  goal: GoalSchema.catch('other'),
  team: TeamSchema.catch('engineering'),
  seniority: SenioritySchema.catch('leaders'),
  region: z.string().max(60).catch(''),
  showGuesses: z.boolean().catch(true),
  showBackups: z.boolean().catch(true),
  copyWithNames: z.boolean().catch(false),
  saveHistory: z.boolean().catch(true),
  /** 0 keeps searches until cleared. */
  retentionDays: z.number().int().min(0).max(365).catch(30),
  skipDomains: z.array(z.string().max(253)).max(50).catch([]),
});

export type Settings = z.infer<typeof SettingsSchema>;

export const DEFAULT_SETTINGS: Settings = {
  goal: 'other',
  team: 'engineering',
  seniority: 'leaders',
  region: '',
  showGuesses: true,
  showBackups: true,
  copyWithNames: false,
  saveHistory: true,
  retentionDays: 30,
  skipDomains: [],
};

export const settingsStore = createLocalStore(
  'dakiya.settings.v1',
  SettingsSchema,
  DEFAULT_SETTINGS,
);

export const useSettings = () => settingsStore.use();
