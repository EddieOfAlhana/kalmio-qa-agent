/**
 * Kalmio exploratory QA agent.
 *
 * Drives a real browser (via Playwright MCP) as a chosen persona, follows
 * a session-based exploratory testing charter, and writes a markdown report
 * to `kalmio-backend/docs/qa/exploratory/`.
 *
 * Usage:
 *   npm test -- --persona maria
 *   npm test -- --all
 *   npm test -- --persona eszter --model claude-opus-4-6 --headless
 */

import { query } from "@anthropic-ai/claude-agent-sdk";
import dotenv from "dotenv";
import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import yargs from "yargs";
import { hideBin } from "yargs/helpers";
import { buildAuthMcpServer } from "./auth.js";
import { buildRecordingMcpServer } from "./recording.js";
import { buildReport } from "./report.js";

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, "..");
const KALMIO_REPO_ROOT = path.resolve(PROJECT_ROOT, "..");
const REPORT_DIR = path.join(KALMIO_REPO_ROOT, "kalmio-backend", "docs", "qa", "exploratory");

const PERSONAS = ["maria", "eszter", "david", "reka", "adam", "tomi"] as const;
type Persona = (typeof PERSONAS)[number];

const PERSONA_TITLES: Record<Persona, string> = {
  maria: "Mária (58) — day-1 user",
  eszter: "Eszter (34) — busy working parent",
  david: "Dávid (21) — budget-conscious student",
  reka: "Réka (29) — multi-restriction (vegetarian + nut allergy)",
  adam: "Ádám (42) — fitness power user",
  tomi: "Tomi (45) — skeptical breaker",
};

interface RunOptions {
  baseUrl: string;
  model: string;
  maxTurns: number;
  headless: boolean;
  credentials: { email: string; password: string } | null;
  authConfigured: boolean;
  auth: AuthResolution;
}

type AuthMode = "subscription" | "api-key";

interface AuthResolution {
  mode: AuthMode;
  /** Human-readable description for the startup banner. */
  description: string;
  /** Path to `claude` CLI when subscription mode is used (so the SDK can find it). */
  claudeCliPath?: string;
}

/**
 * Decide whether to use a Claude Max/Pro subscription (via the Claude Code
 * CLI's stored OAuth tokens) or the Anthropic API directly.
 *
 * Precedence:
 *   1. --use-subscription / KALMIO_QA_USE_SUBSCRIPTION=true  → force subscription
 *   2. ANTHROPIC_API_KEY present  → API key
 *   3. fall back to subscription if the `claude` CLI is installed
 *
 * We do not check for a credentials *file* — on macOS Claude Code stores
 * credentials in the Keychain, on Linux in a file, on Windows in the
 * Credential Manager. The CLI itself knows where to look; we just hand it
 * control and let it surface an auth error at runtime if `claude login`
 * was never run.
 *
 * In subscription mode we explicitly delete ANTHROPIC_API_KEY from the env
 * we pass to the SDK subprocess; otherwise the CLI prefers the API key.
 */
function resolveAuth(forceSubscription: boolean): AuthResolution {
  const hasApiKey = Boolean(process.env.ANTHROPIC_API_KEY);

  let claudeCliPath: string | undefined;
  try {
    claudeCliPath = execSync("command -v claude", { stdio: ["ignore", "pipe", "ignore"] })
      .toString()
      .trim();
    if (!claudeCliPath) claudeCliPath = undefined;
  } catch {
    claudeCliPath = undefined;
  }

  if (forceSubscription) {
    if (!claudeCliPath) {
      throw new Error(
        "--use-subscription was set but the `claude` CLI is not on PATH.\n" +
          "Install Claude Code: https://docs.claude.com/en/docs/claude-code/setup\n" +
          "Then run `claude login` and authenticate with your Pro/Max account.",
      );
    }
    // Make sure the SDK subprocess doesn't fall back to an API key.
    delete process.env.ANTHROPIC_API_KEY;
    return {
      mode: "subscription",
      description: "Claude Max subscription (via Claude Code CLI OAuth)",
      claudeCliPath,
    };
  }

  if (hasApiKey) {
    return {
      mode: "api-key",
      description: "Anthropic API (ANTHROPIC_API_KEY)",
    };
  }

  if (claudeCliPath) {
    return {
      mode: "subscription",
      description: "Claude Max subscription (via Claude Code CLI OAuth — auto-detected)",
      claudeCliPath,
    };
  }

  throw new Error(
    "No Claude authentication found. Either:\n" +
      "  • Set ANTHROPIC_API_KEY in .env (per-request billing), or\n" +
      "  • Install Claude Code (https://docs.claude.com/en/docs/claude-code/setup), run\n" +
      "    `claude login`, and authenticate with your Pro/Max account.\n" +
      "\n" +
      "If `claude` works from your terminal but this runner can't find it, the issue\n" +
      "is PATH: npm scripts inherit only a minimal PATH. Run `which claude` to find\n" +
      "the binary, then add its directory to PATH in your shell rc or pass it via\n" +
      "`PATH=$(dirname $(which claude)):$PATH npm test -- --persona <name>`.",
  );
}

function dateStamp(): string {
  const d = new Date();
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  const hh = String(d.getUTCHours()).padStart(2, "0");
  const mm = String(d.getUTCMinutes()).padStart(2, "0");
  return `${y}-${m}-${day}-${hh}${mm}`;
}

function readFile(p: string): string {
  return fs.readFileSync(p, "utf-8");
}

/**
 * The Agent SDK's assistant messages wrap an Anthropic Message whose `content`
 * is an array of blocks. We collect every text block, in order, and join.
 * Defensive: handles both `msg.message.content` (current SDK shape) and
 * `msg.content` (older shape), and ignores non-text blocks.
 */
function extractAssistantText(msg: unknown): string {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const m = msg as any;
  const blocks = m?.message?.content ?? m?.content ?? [];
  if (!Array.isArray(blocks)) return "";
  return blocks
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    .filter((b: any) => b && b.type === "text" && typeof b.text === "string")
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    .map((b: any) => b.text as string)
    .join("");
}

/**
 * Build the system prompt for a persona by concatenating:
 *  1. The shared methodology / heuristics / output template (system-base.md).
 *  2. The persona profile (personas/<persona>.md).
 *  3. A credentials block (real or "none provided").
 */
function buildSystemPrompt(persona: Persona, opts: RunOptions): string {
  const base = readFile(path.join(PROJECT_ROOT, "prompts", "system-base.md"))
    .replaceAll("{{KALMIO_BASE_URL}}", opts.baseUrl)
    .replaceAll("{{persona}}", persona);

  const personaProfile = readFile(
    path.join(PROJECT_ROOT, "personas", `${persona}.md`),
  );

  // Build the persona-specific login block. Kalmio uses Supabase email magic-link
  // login — the agent cannot read its own inbox, so we expose a Supabase admin
  // helper (`mcp__kalmio-auth__get_login_link`) that mints a login URL directly.
  const personaEmail =
    opts.credentials?.email ??
    `teszt+kalmio-qa-${persona}-${dateStamp()}@example.com`;

  const loginBlock = opts.authConfigured
    ? [
        "## How to log in (magic-link bypass)",
        "",
        `For this persona, use the email \`${personaEmail}\` when an authenticated `,
        "session is needed.",
        "",
        "Kalmio uses Supabase email magic-link login. You cannot read your inbox. ",
        "Instead, use the in-process tool `mcp__kalmio-auth__get_login_link` with ",
        `the email above; it returns a URL. Then call \`browser_navigate\` with that `,
        "URL to land authenticated. If the email is new to Supabase, the tool ",
        "automatically returns a signup link instead.",
        "",
        "Two important nuances:",
        "",
        "1. Your charter may still require you to **exercise the on-page login form** ",
        "   (entering the email, hitting submit, seeing the 'we sent you an email' ",
        "   confirmation screen) — that is part of the UX you are testing. Do that ",
        "   first, capture findings about the form and the confirmation copy, THEN ",
        "   bypass the email step with the tool above.",
        "2. For personas whose mission literally is the email step (e.g., Mária ",
        "   might give up while looking for the email): if the email-friction itself ",
        "   is in scope, capture that as a finding and a recommendation — do not ",
        "   pretend the bypass tool exists for real users.",
      ].join("\n")
    : [
        "## How to log in",
        "",
        "Supabase admin credentials are NOT configured for this run, so the ",
        "magic-link bypass tool is unavailable. You can still:",
        "",
        "1. Exercise the signup / login form on the page and capture findings about ",
        "   the email-collection and confirmation copy.",
        "2. Stop at the 'we sent you an email' screen — note in your report that ",
        "   the post-login surface was not covered this session.",
        "",
        "If you absolutely need to test authenticated surface, ask the operator to ",
        "set `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` in `.env` and re-run.",
      ].join("\n");

  const credentialsBlock = opts.credentials
    ? [
        loginBlock,
        "",
        "### Shared test account",
        "",
        `An operator-provided test account is available: \`${opts.credentials.email}\`. `,
        "Use the magic-link tool above to log in as this account. Do not change its ",
        "password. Sign out cleanly at the end of your session.",
      ].join("\n")
    : loginBlock;

  return [
    base,
    "\n---\n\n# Your persona for this session\n\n",
    personaProfile,
    "\n\n---\n\n",
    credentialsBlock,
  ].join("");
}

async function runPersona(persona: Persona, opts: RunOptions): Promise<void> {
  console.log(`\n=== ${persona.toUpperCase()} — starting session ===`);
  console.log(`Target:    ${opts.baseUrl}`);
  console.log(`Auth:      ${opts.auth.description}`);
  console.log(`Model:     ${opts.model}`);
  console.log(`Max turns: ${opts.maxTurns}${opts.maxTurns < 100 ? "  (low — consider 120+ for fuller sessions)" : ""}`);
  console.log(`Mode:      ${opts.headless ? "headless" : "headed (you can watch)"}\n`);

  const stamp = dateStamp();
  const runDir = path.join(PROJECT_ROOT, "runs", `${stamp}-${persona}`);
  fs.mkdirSync(runDir, { recursive: true });
  fs.mkdirSync(REPORT_DIR, { recursive: true });

  const reportPath = path.join(REPORT_DIR, `${stamp}-${persona}.md`);
  const transcriptPath = path.join(runDir, "transcript.jsonl");
  const transcriptStream = fs.createWriteStream(transcriptPath, { flags: "a" });

  const systemPrompt = buildSystemPrompt(persona, opts);
  // Save the resolved prompt next to the run for reproducibility.
  fs.writeFileSync(path.join(runDir, "system-prompt.md"), systemPrompt);

  const initialUserMessage = [
    `Begin your session as ${persona}. Start at ${opts.baseUrl}.`,
    "",
    "Follow your charter. Stay in persona but think like a tester underneath.",
    "End your session by producing ONLY the markdown report — no preamble.",
  ].join("\n");

  // Playwright MCP server invocation. We pass --output-dir so screenshots
  // land alongside the transcript in this run's directory.
  const playwrightArgs = ["-y", "@playwright/mcp@latest"];
  if (opts.headless) playwrightArgs.push("--headless");
  playwrightArgs.push("--output-dir", runDir);

  const { server: authServer } = buildAuthMcpServer();
  const findingsPath = path.join(runDir, "findings.jsonl");
  const recordingServer = buildRecordingMcpServer(findingsPath);

  let lastAssistantText = "";
  let resultText = "";
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let resultMeta: any = null;
  let crashError: unknown = null;

  // CRITICAL: the agent loop is wrapped in try/finally so the report is built
  // from whatever findings.jsonl contains, even if the SDK subprocess crashed.
  // Findings are appended incrementally throughout the session, so a partial
  // crash still produces a useful report.
  try {
    try {
      for await (const msg of query({
        prompt: initialUserMessage,
        options: {
          systemPrompt,
          model: opts.model,
          maxTurns: opts.maxTurns,
          // In subscription mode, point the SDK at the user's `claude` binary
          // so it reuses the OAuth tokens stored by `claude login` instead of
          // attempting to find an API key.
          ...(opts.auth.claudeCliPath
            ? { pathToClaudeCodeExecutable: opts.auth.claudeCliPath }
            : {}),
          // Non-interactive script — we trust the prompts we wrote. No prompts.
          permissionMode: "bypassPermissions",
          // SDK requires this explicit ack when bypassPermissions is used.
          allowDangerouslySkipPermissions: true,
          mcpServers: {
            playwright: {
              command: "npx",
              args: playwrightArgs,
            },
            "kalmio-auth": authServer,
            "kalmio-qa-record": recordingServer,
          },
          cwd: runDir,
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
        } as any,
      })) {
        transcriptStream.write(JSON.stringify(msg) + "\n");

        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const m = msg as any;
        switch (m.type) {
          case "assistant": {
            const text = extractAssistantText(m);
            if (text) {
              process.stdout.write(text + "\n");
              lastAssistantText = text;
            }
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            const toolUses = (m?.message?.content ?? []).filter(
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              (b: any) => b?.type === "tool_use",
            );
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            for (const tu of toolUses as any[]) {
              console.log(`  → ${tu.name}`);
            }
            break;
          }
          case "result": {
            resultMeta = m;
            if (typeof m.result === "string" && m.result.length > 0) {
              resultText = m.result;
            }
            break;
          }
          case "system":
          case "user":
          default:
            // Skip — already written to transcript.
            break;
        }
      }
    } catch (err) {
      crashError = err;
      console.error(`\n!! Agent loop crashed: ${(err as Error).message}`);
      console.error("   Findings recorded so far will still be assembled into a report.\n");
    } finally {
      transcriptStream.end();
    }
  } finally {
    // Always build the report from whatever findings were captured, even on crash.
    const stopReason: string | undefined = resultMeta?.stop_reason ?? resultMeta?.subtype;
    const summaryRecorded = sessionSummaryWasRecorded(findingsPath);
    const truncated =
      Boolean(crashError) ||
      stopReason === "max_turns" ||
      resultMeta?.is_error === true ||
      !summaryRecorded;

    if (crashError) {
      // Drop a crash marker alongside the run so the cause is preserved.
      fs.writeFileSync(
        path.join(runDir, "crash.txt"),
        `Crash during agent loop:\n\n${(crashError as Error).stack ?? String(crashError)}\n`,
      );
    }

    try {
      const report = buildReport({
        persona,
        personaTitle: PERSONA_TITLES[persona],
        baseUrl: opts.baseUrl,
        model: opts.model,
        findingsPath,
        truncated,
      });
      fs.writeFileSync(reportPath, report);
    } catch (reportErr) {
      console.error(`!! Report build failed: ${(reportErr as Error).message}`);
      console.error(`   Raw findings: ${path.relative(KALMIO_REPO_ROOT, findingsPath)}`);
    }

    if (lastAssistantText) {
      fs.writeFileSync(path.join(runDir, "last-assistant-text.md"), lastAssistantText);
    }
    // Suppress unused-variable warning.
    void resultText;

    const tag = crashError ? "  ⚠ crashed (partial report)" : truncated ? "  ⚠ truncated" : "";
    if (resultMeta) {
      const cost = resultMeta.total_cost_usd?.toFixed(3) ?? "?";
      const dur = resultMeta.duration_ms ? (resultMeta.duration_ms / 1000).toFixed(1) : "?";
      console.log(
        `\n=== ${persona}: ${dur}s, cost ~$${cost}${tag}.\n    Report → ${path.relative(KALMIO_REPO_ROOT, reportPath)}\n    Findings → ${path.relative(KALMIO_REPO_ROOT, findingsPath)}\n`,
      );
    } else {
      console.log(
        `\n=== ${persona}: done${tag}.\n    Report → ${path.relative(KALMIO_REPO_ROOT, reportPath)}\n    Findings → ${path.relative(KALMIO_REPO_ROOT, findingsPath)}\n`,
      );
    }
  }
}

/** True if the session's findings.jsonl contains at least one summary record. */
function sessionSummaryWasRecorded(findingsPath: string): boolean {
  if (!fs.existsSync(findingsPath)) return false;
  const raw = fs.readFileSync(findingsPath, "utf-8");
  for (const line of raw.split("\n")) {
    const t = line.trim();
    if (!t) continue;
    try {
      const obj = JSON.parse(t) as { type?: string };
      if (obj.type === "summary") return true;
    } catch {
      /* skip malformed line */
    }
  }
  return false;
}

async function main(): Promise<void> {
  const argv = await yargs(hideBin(process.argv))
    .option("persona", {
      type: "string",
      describe: "Run a single persona",
      choices: [...PERSONAS],
    })
    .option("all", {
      type: "boolean",
      default: false,
      describe: "Run every persona sequentially",
    })
    .option("model", {
      type: "string",
      default: process.env.KALMIO_QA_MODEL || "claude-sonnet-4-6",
    })
    .option("max-turns", {
      type: "number",
      default: Number(process.env.KALMIO_QA_MAX_TURNS) || 120,
    })
    .option("headless", {
      type: "boolean",
      default: process.env.KALMIO_QA_BROWSER === "headless",
    })
    .option("base-url", {
      type: "string",
      default: process.env.KALMIO_BASE_URL || "https://kalmio.hu",
    })
    .option("use-subscription", {
      type: "boolean",
      default: process.env.KALMIO_QA_USE_SUBSCRIPTION === "true",
      describe:
        "Force use of your Claude Max/Pro subscription (via the `claude` CLI's OAuth) " +
        "even if ANTHROPIC_API_KEY is set. Requires `claude login` to have been run.",
    })
    .strict()
    .help()
    .parseAsync();

  let auth: AuthResolution;
  try {
    auth = resolveAuth(argv["use-subscription"]);
  } catch (err) {
    console.error((err as Error).message);
    process.exit(1);
  }

  const targets: Persona[] = argv.all
    ? [...PERSONAS]
    : argv.persona
      ? [argv.persona as Persona]
      : [];

  if (targets.length === 0) {
    console.error("Specify --persona <name> or --all. Personas: " + PERSONAS.join(", "));
    process.exit(1);
  }

  const credentials =
    process.env.KALMIO_TEST_EMAIL && process.env.KALMIO_TEST_PASSWORD
      ? { email: process.env.KALMIO_TEST_EMAIL, password: process.env.KALMIO_TEST_PASSWORD }
      : null;

  const authConfigured = Boolean(
    process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY,
  );
  if (!authConfigured) {
    console.warn(
      "⚠ SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY not set. The agent cannot log in.\n" +
        "  It will exercise the signup / login form but stop at the 'we sent you an email' screen.\n" +
        "  Add these to .env to enable the magic-link bypass.\n",
    );
  }

  const opts: RunOptions = {
    baseUrl: argv["base-url"],
    model: argv.model,
    maxTurns: argv["max-turns"],
    headless: argv.headless,
    credentials,
    authConfigured,
    auth,
  };

  for (const persona of targets) {
    try {
      await runPersona(persona, opts);
    } catch (err) {
      console.error(`!! Persona ${persona} failed:`, err);
      // Continue to next persona rather than aborting the whole run.
    }
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
