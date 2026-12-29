#!/usr/bin/env node
/**
 * Run a search from the terminal.
 *
 *   pnpm research --company acme.com --team engineering
 *   pnpm research --person "linkedin.com/in/someone"
 *   pnpm research --person "Ava Example" --company acme.com --json
 */
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { createEngine } from './create-engine';
import { loadConfig } from './config';
import { ResearchError, runResearch } from './pipeline/runner';
import { NoCache } from './providers/memory-cache';
import {
  STEPS,
  TEAMS,
  type ResearchRequestInput,
  type RunEvent,
  type Seniority,
  type Team,
} from './types';

const HELP = `Usage:
  pnpm research --company <name or website> --team <${TEAMS.join('|')}> [--seniority leaders|senior|any] [--region <place>]
  pnpm research --person <name or LinkedIn link> [--company <name or website>]
Options:
  --json   print the full result as JSON
  --help   show this message`;

function loadEnv() {
  for (const dir of [
    process.cwd(),
    resolve(process.cwd(), '..'),
    resolve(process.cwd(), '../..'),
  ]) {
    const file = resolve(dir, '.env');
    if (existsSync(file)) {
      process.loadEnvFile(file);
      return file;
    }
  }
  return null;
}

async function main() {
  const { values } = parseArgs({
    options: {
      company: { type: 'string' },
      team: { type: 'string', default: 'engineering' },
      seniority: { type: 'string', default: 'leaders' },
      region: { type: 'string' },
      person: { type: 'string' },
      json: { type: 'boolean', default: false },
      help: { type: 'boolean', default: false },
    },
  });
  if (values.help || (!values.company && !values.person)) {
    console.log(HELP);
    process.exit(values.help ? 0 : 1);
  }

  const envFile = loadEnv();
  const engine = createEngine(loadConfig(), new NoCache());
  const { status } = engine;
  log(
    `Gemini ${status.gemini ? `on (${status.model})` : 'off'} · LurkAPI ${status.lurkapi ? 'on' : 'off'}${envFile ? '' : ' · no .env found'}`,
  );

  const request: ResearchRequestInput = values.person
    ? { mode: 'person', person: values.person, company: values.company }
    : {
        mode: 'team',
        company: values.company!,
        team: values.team as Team,
        seniority: values.seniority as Seniority,
        region: values.region,
      };

  const controller = new AbortController();
  process.on('SIGINT', () => controller.abort());

  try {
    const result = await runResearch(request, engine.depsForRun(), {
      signal: controller.signal,
      onEvent: values.json ? undefined : printEvent,
    });
    if (values.json) {
      console.log(JSON.stringify(result, null, 2));
      return;
    }
    console.log('');
    if (result.habit.best)
      console.log(`Habit: ${result.habit.best.example} (${result.habit.strength})`);
    console.table(
      result.people.map((p) => ({
        name: p.name,
        title: p.title ?? '',
        email: p.email.primary ?? '',
        confidence: p.email.label,
      })),
    );
    for (const w of result.warnings) console.log(`note: ${w}`);
    const s = result.stats;
    console.log(
      `${s.pagesRead} pages, ${s.profilesChecked} profiles, ${s.lurkCredits} LurkAPI credits, ${(s.durationMs / 1000).toFixed(1)}s`,
    );
  } catch (error) {
    if (error instanceof ResearchError) {
      console.error(`\nStopped: ${error.message}`);
      process.exit(2);
    }
    throw error;
  }
}

function printEvent(event: RunEvent) {
  const name = (id: string) => STEPS.find((s) => s.id === id)?.name ?? id;
  switch (event.type) {
    case 'step.started':
      log(`▸ ${name(event.step)}`);
      break;
    case 'step.line': {
      const l = event.line;
      log(`    ${[l.key, l.value, l.tag].filter(Boolean).join('  ')}`);
      break;
    }
    case 'step.finished':
      log(
        `  ${event.status === 'done' ? '✓' : event.status === 'skipped' ? '–' : '✕'} ${event.summary} (${(event.ms / 1000).toFixed(1)}s)`,
      );
      break;
    default:
      break;
  }
}

function log(message: string) {
  process.stderr.write(`${message}\n`);
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
