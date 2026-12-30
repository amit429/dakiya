# Dakiya

**Reach a person, not info@.** Name a company and a team. Dakiya reads the company's public
pages, learns how it writes email addresses, finds the people on that team, checks who still
works there and gives you the ten worth writing to, each with their most likely work email.

Free and open source. No accounts, no credits, no database.

> Dakiya (डाकिया) is Hindi for postman.

---

## How a search works

Every search runs nine steps. Each one streams its progress to the browser, so you watch the
workflow cards fill in as it goes.

| #   | Step             | What happens                                                                                          | Uses            |
| --- | ---------------- | ----------------------------------------------------------------------------------------------------- | --------------- |
| 1   | Input            | Check the request against the blocked and skip lists.                                                 |                 |
| 2   | Discover         | Turn a name, website or LinkedIn company link into a website and mail domain.                         | Gemini, LurkAPI |
| 3   | Read pages       | Read up to 30 public pages: team, blog, press, talks, papers, docs. Respects `robots.txt`.            | Gemini, fetch   |
| 4   | Pull addresses   | Pull every address off those pages, split personal from shared (info@, press@), match owners by name. |                 |
| 5   | Learn the habit  | Vote on the address format (first.last, flast, …) from the published addresses.                       | Gemini (hint)   |
| 6   | Find the team    | Collect named people and roles for the team you asked for.                                            | Gemini          |
| 7   | Check who stayed | Read their public profiles and drop anyone who has moved on.                                          | LurkAPI         |
| 8   | Rank             | Score by team fit, seniority, your goal, region and how fresh the evidence is.                        |                 |
| 9   | Ten emails       | Build each address from the habit, with a confidence level and two backups.                           |                 |

Confidence levels:

- **Published**: the address itself was found on a public page.
- **Very likely**: a clear habit and a confirmed current job.
- **Likely**: a clear habit, but older job evidence.
- **Guess**: no clear habit, or the job couldn't be confirmed.

Addresses are the most probable ones, built from public evidence. They are not mailbox-checked.

Every step degrades gracefully. Without a Gemini key, people come only from published addresses.
Without a LurkAPI key, nobody is checked against their profile. The run still finishes and says
what it skipped.

## Architecture

```
dakiya/
├─ apps/web/                 Next.js 16 app: landing page, UI and API routes
│  ├─ src/app/               Routes: /, /search, /research, /history, /settings, /api/*
│  ├─ src/components/        ui/ · layout/ · run/ (workflow cards) · results/ · landing/
│  ├─ src/features/          research/ (stream hook, reducer) · history/ · settings/
│  ├─ src/server/            Engine singleton and per-visitor rate limit (server only)
│  └─ src/lib/               Small shared helpers
├─ packages/engine/          The research pipeline, framework-free TypeScript
│  ├─ src/domain/            Pure logic: names, emails, URLs, patterns, roles, scoring
│  ├─ src/providers/         Ports and adapters: Gemini, LurkAPI, web fetcher, cache
│  ├─ src/pipeline/          Runner and the nine steps
│  └─ src/cli.ts             Run a search from the terminal
└─ packages/config/          Shared TypeScript and ESLint config
```

- **Ports and adapters.** Steps talk to `ResearchModel`, `PublicDataApi`, `PageFetcher` and
  `Cache` interfaces. Gemini, LurkAPI and the fetcher are swappable, and tests use fakes.
- **Streaming.** `POST /api/research` returns newline-delimited JSON `RunEvent`s. Closing the
  request stops the search.
- **No database.** Settings and search history live in the visitor's own browser
  (`localStorage`). The server keeps only an in-memory cache and rate-limit counters.
- **Keys stay on the server.** API keys are read from the environment by the engine and never
  reach the browser.

## Getting started

Needs Node 22.12+ and pnpm 10 (`corepack enable`).

```bash
pnpm install
cp .env.example .env     # then add your keys
pnpm dev                 # http://localhost:3000
```

### Environment

All settings live in one `.env` at the repo root, read by both the web app and the CLI.

| Variable                       | Required    | Default                     | What it does                                     |
| ------------------------------ | ----------- | --------------------------- | ------------------------------------------------ |
| `GEMINI_API_KEY`               | recommended |                             | Finds the company, its pages and its people.     |
| `GEMINI_MODEL`                 |             | `gemini-3.5-flash-lite`     | Any Gemini model that supports Google Search.    |
| `LURKAPI_API_KEY`              | recommended |                             | Company pages, profile checks, blocked pages.    |
| `LURKAPI_MAX_CREDITS_PER_PAGE` |             | `5`                         | Most credits one blocked page may cost.          |
| `LURKAPI_MAX_PROFILES`         |             | `15`                        | Most profiles checked per search.                |
| `RESEARCH_MAX_PAGES`           |             | `30`                        | Pages read per search.                           |
| `RESEARCH_TIMEOUT_MS`          |             | `150000`                    | A search stops after this long.                  |
| `CRAWLER_USER_AGENT`           |             | `DakiyaBot/0.1 (+repo URL)` | Sent with every page request.                    |
| `RATE_LIMIT_PER_HOUR`          |             | `10`                        | Searches per visitor per hour. `0` turns it off. |
| `BLOCKED_DOMAINS`              |             |                             | Comma-separated domains that are never searched. |

Google Search grounding needs billing turned on for the Gemini key's project.
`GET /api/health` reports which keys are set, never their values.

### Scripts

```bash
pnpm dev          # web app in development mode
pnpm build        # production build
pnpm check        # lint, typecheck and tests across the repo
pnpm research --company acme.com --team engineering
pnpm research --person "linkedin.com/in/someone" --json
```

### Vercel

1. Import the repo on Vercel and set **Root Directory** to `apps/web`. Vercel detects Next.js
   and pnpm on its own; leave the build and install commands empty.
2. Under **Settings → Environment Variables**, add `GEMINI_API_KEY` and `LURKAPI_API_KEY`
   (and any of the optional variables above). Select Production, Preview and Development.
3. Deploy. If you add or change a variable later, redeploy so new functions pick it up.

Every variable is listed under `build.env` in `turbo.json`. Turborepo hides variables that
aren't listed there, and Vercel warns about any that are missing. Add new ones there too.

A search can take a couple of minutes. The research route sets `maxDuration = 300`, which is
within the limit on every Vercel plan with Fluid compute (on by default).

### Docker

```bash
docker build -t dakiya .
docker run -p 3000:3000 --env-file .env dakiya
```

The image runs the Next.js standalone server and suits Cloud Run, Render or Railway.

## Privacy and fair use

- Reads public pages only and respects `robots.txt`. It never fetches linkedin.com directly.
- Never sends an email, never checks a mailbox, never stores what it finds on the server.
- Companies can be kept out with `BLOCKED_DOMAINS`.
- Use it for one-to-one outreach you'd be happy to explain, and follow the anti-spam laws where
  you and the recipient live.

## Licence

[MIT](LICENSE) © 2026 Amit Pile
