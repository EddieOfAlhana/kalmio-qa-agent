# Kalmio exploratory QA agent

An LLM-driven exploratory tester for kalmio.hu. It does **not** know the code. It logs in as a chosen persona, runs a real browser via Playwright, follows a session charter, and writes a markdown report with findings, tone-of-voice violations, and recommendations.

Designed to bypass the Zscaler-blocked Chrome extension by using a self-contained browser binary that Playwright manages.

## What's in here

```
qa-agent/
├── personas/           # one .md per persona (profile + charter)
│   ├── maria.md        # day-1 user: 58, Hungarian, tech-skeptic
│   ├── eszter.md       # busy working parent
│   ├── david.md        # budget-conscious student
│   ├── reka.md         # multi-restriction (vegetarian, nut allergy)
│   ├── adam.md         # fitness power user
│   └── tomi.md         # skeptical breaker
├── prompts/
│   └── system-base.md  # shared methodology, heuristics, output template
├── src/run.ts          # the runner — Claude Agent SDK + Playwright MCP
├── runs/               # per-session artifacts (transcripts, screenshots)
└── .env.example
```

Reports are written to `<repo>/kalmio-backend/docs/qa/exploratory/<YYYY-MM-DD-HHMM>-<persona>.md`.

## How it works

1. **Persona profile** + **shared methodology prompt** are concatenated into one system prompt per run.
2. The runner spawns Microsoft's [`@playwright/mcp`](https://github.com/microsoft/playwright-mcp) server as a child process — this ships its own Chromium and never touches the user's Chrome install, so Zscaler / browser-extension restrictions don't apply.
3. The Claude Agent SDK drives the session: the model gets the system prompt, can call Playwright MCP tools (navigate, click, type, snapshot, screenshot), and runs the session within a turn budget.
4. The final assistant message is captured verbatim and saved as the markdown report. Tool calls and intermediate messages are logged to `runs/<stamp>-<persona>/transcript.jsonl`. Screenshots land in the same directory.

## Setup

Prereqs: Node 20+, and one of:
- A **Claude Max or Pro subscription** with the Claude Code CLI installed (recommended — no per-token billing).
- An **Anthropic API key** (per-request billing).

```bash
cd qa-agent
npm install
npx playwright install chromium    # browser binary used by Playwright MCP
cp .env.example .env
```

### Auth — Claude subscription (recommended)

If you have Claude Max or Pro, you can avoid per-token API charges entirely by reusing the Claude Code CLI's OAuth credentials:

```bash
# one-time install if you don't have it
npm install -g @anthropic-ai/claude-code   # or follow https://docs.claude.com/en/docs/claude-code/setup

claude login    # authenticate with your Pro/Max Anthropic account
```

The runner auto-detects credentials at `~/.claude/.credentials.json` and uses them as long as `ANTHROPIC_API_KEY` is unset. If you have an API key lying around in your shell, set `KALMIO_QA_USE_SUBSCRIPTION=true` in `.env` (or pass `--use-subscription`) to force subscription mode.

**Caveat:** subscription auth is rate-limited per your plan. A full `--all` run with `claude-opus-4-6` can eat into that quota meaningfully. If you start seeing throttling errors, drop to `claude-sonnet-4-6` (default) or split the runs over a few hours. Anthropic's [usage policy](https://www.anthropic.com/legal/usage-policy) also expects subscription usage to be "interactive use by a human"; running `--all` six times a day is fine, but don't put this on a CI cron.

### Auth — API key

Put `ANTHROPIC_API_KEY=sk-ant-…` in `.env` (and leave `KALMIO_QA_USE_SUBSCRIPTION` unset). The runner will use the API directly.

## Run

```bash
# single persona — headed browser so you can watch
npm test -- --persona maria

# all six personas, sequentially
npm test -- --all

# headless, against staging
npm test -- --persona eszter --headless --base-url https://staging.kalmio.hu

# higher-budget run with Opus for harder findings
npm test -- --persona adam --model claude-opus-4-6 --max-turns 100
```

### Configuration

All flags can also come from `.env`. Flags override env.

| Flag             | Env var               | Default                      |
| ---------------- | --------------------- | ---------------------------- |
| `--persona`      | —                     | required (or `--all`)        |
| `--all`          | —                     | `false`                      |
| `--base-url`     | `KALMIO_BASE_URL`     | `https://kalmio.hu`          |
| `--model`        | `KALMIO_QA_MODEL`     | `claude-sonnet-4-6`          |
| `--max-turns`    | `KALMIO_QA_MAX_TURNS` | `60`                         |
| `--headless`     | `KALMIO_QA_BROWSER`   | `headed`                     |

### Authenticated personas — magic-link bypass

Kalmio uses Supabase email magic-link login. A browser agent can't read its own inbox, so we bypass email entirely using the Supabase admin API.

Set in `.env`:

```
SUPABASE_URL=https://<project>.supabase.co
SUPABASE_SERVICE_ROLE_KEY=<service-role-key>   # Supabase Studio → Settings → API
```

The runner exposes a single in-process MCP tool to the agent: `mcp__kalmio-auth__get_login_link`. The agent calls it with an email, gets back a magic-link URL, and navigates to it with Playwright. No email is sent. The tool auto-falls-back to a signup link if the email isn't registered yet.

If you also set `KALMIO_TEST_EMAIL` / `KALMIO_TEST_PASSWORD`, the agent uses that shared test account; otherwise it generates a synthetic `teszt+kalmio-qa-<persona>-<timestamp>@example.com` per run.

**Security:**

- The service-role key has full admin rights. Treat it like a production secret.
- It is only read by the local Node runner — never exposed to the agent, never sent to the browser.
- Use a Supabase **staging** project for this, not production.
- Never commit `.env`. The repo's `.gitignore` already excludes it.

If `SUPABASE_URL` / `SUPABASE_SERVICE_ROLE_KEY` are not set, the agent still runs — it just stops at the "we sent you an email" screen and notes the limitation in its coverage section.

## Reading the reports

Each report follows a fixed template:

- **TL;DR** — would this persona keep using Kalmio? Single biggest issue?
- **Persona-eye narrative** — the session as a 4–8 paragraph first-person story.
- **Findings** — graded blocker / major / minor / cosmetic / recommendation, each with repro steps.
- **Tone-of-voice violations** — every Hungarian string that fails the billionaire's-assistant test (PRD §7).
- **Coverage notes** — what was tested, what was skipped.
- **Observations** — non-finding signal worth knowing.

Each session's raw transcript and screenshots stay in `runs/`. Useful when a finding is ambiguous and you want to see exactly what the agent saw and clicked.

## Adding a new persona

1. Drop a new `personas/<slug>.md` modeled on the existing ones. Include both the profile **and** the session charter — the runner concatenates the whole file.
2. Add the slug to the `PERSONAS` array in `src/run.ts`.
3. Run it: `npm test -- --persona <slug>`.

## Tweaking methodology

The shared methodology, heuristics, and output template live in `prompts/system-base.md`. Edit that file — every persona run picks up the change next time.

`{{KALMIO_BASE_URL}}` and `{{persona}}` are simple string substitutions performed at runtime.

## Known limitations

- The agent sees the page through Playwright's accessibility snapshot. If a finding depends on visual rendering (e.g., a color contrast issue, a misaligned border), the agent has to look at a screenshot and may miss subtle defects.
- The agent is one model running once. Different models / different seeds will surface different findings. Run the same persona twice and you'll get partially different reports — that's a feature, not a bug, for exploratory testing.
- Hungarian-language nuance: the model handles HU well but may miss very subtle tone issues a native speaker would catch. Treat the tone audit as a starting point, not a final verdict.
- There is no automatic deduplication across personas. Two personas may find the same bug — that's actually useful signal (more witnesses = higher confidence), but you'll want to merge before filing tickets.
