/**
 * Rebuild a markdown report from an existing findings.jsonl.
 *
 * Useful when a session crashed mid-run: findings are appended to disk as
 * the agent records them, but the runner may not have reached the report-
 * assembly step. This CLI takes any run directory (or a direct path to a
 * findings.jsonl) and writes a fresh markdown report to kalmio-backend/docs/qa/exploratory/.
 *
 * Usage:
 *   npm run rebuild-report -- runs/2026-05-14-2013-eszter
 *   npm run rebuild-report -- runs/2026-05-14-2013-eszter/findings.jsonl
 *   npm run rebuild-report -- --all                       # rebuild every run
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildReport } from "./report.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, "..");
const KALMIO_REPO_ROOT = path.resolve(PROJECT_ROOT, "..");
const REPORT_DIR = path.join(KALMIO_REPO_ROOT, "kalmio-backend", "docs", "qa", "exploratory");
const RUNS_DIR = path.join(PROJECT_ROOT, "runs");

const PERSONA_TITLES: Record<string, string> = {
  maria: "Mária (58) — day-1 user",
  eszter: "Eszter (34) — busy working parent",
  david: "Dávid (21) — budget-conscious student",
  reka: "Réka (29) — multi-restriction (vegetarian + nut allergy)",
  adam: "Ádám (42) — fitness power user",
  tomi: "Tomi (45) — skeptical breaker",
};

interface ParsedRun {
  runDir: string;
  findingsPath: string;
  persona: string;
  stamp: string;
}

/**
 * Parse a run directory of the form `runs/<YYYY-MM-DD-HHMM>-<persona>/` (or a
 * direct findings.jsonl path inside one) into its constituent parts.
 */
function parseRun(target: string): ParsedRun {
  const abs = path.resolve(target);
  let runDir: string;
  let findingsPath: string;

  const stat = fs.existsSync(abs) ? fs.statSync(abs) : null;
  if (stat?.isDirectory()) {
    runDir = abs;
    findingsPath = path.join(runDir, "findings.jsonl");
  } else if (stat?.isFile() && path.basename(abs) === "findings.jsonl") {
    findingsPath = abs;
    runDir = path.dirname(abs);
  } else {
    throw new Error(`Not a run directory or findings.jsonl: ${target}`);
  }

  if (!fs.existsSync(findingsPath)) {
    throw new Error(`No findings.jsonl found at: ${findingsPath}`);
  }

  // <stamp>-<persona> — stamp is YYYY-MM-DD-HHMM, persona is the final segment.
  const dirName = path.basename(runDir);
  const m = dirName.match(/^(\d{4}-\d{2}-\d{2}-\d{4})-(\w+)$/);
  if (!m) {
    throw new Error(
      `Run directory name does not match \`<YYYY-MM-DD-HHMM>-<persona>\`: ${dirName}`,
    );
  }
  const [, stamp, persona] = m;

  return { runDir, findingsPath, persona, stamp };
}

function rebuild(target: string): string {
  const { runDir, findingsPath, persona, stamp } = parseRun(target);
  const title = PERSONA_TITLES[persona] ?? `${persona[0].toUpperCase() + persona.slice(1)}`;

  // If a crash.txt exists in the run dir, treat the session as truncated.
  const crashed = fs.existsSync(path.join(runDir, "crash.txt"));
  const truncated = crashed || !sessionSummaryWasRecorded(findingsPath);

  // Best-effort metadata recovery: pull base URL and model from the saved
  // system-prompt.md if it's there. Otherwise fall back to placeholders.
  let baseUrl = "(unknown — recovered from crashed session)";
  let model = "(unknown — recovered from crashed session)";
  const sysPrompt = path.join(runDir, "system-prompt.md");
  if (fs.existsSync(sysPrompt)) {
    const txt = fs.readFileSync(sysPrompt, "utf-8");
    const urlMatch = txt.match(/live Kalmio app at `([^`]+)`/);
    if (urlMatch) baseUrl = urlMatch[1];
    // The system prompt does not include the model name; leave the placeholder.
  }

  const report = buildReport({
    persona,
    personaTitle: title,
    baseUrl,
    model,
    findingsPath,
    truncated,
  });

  fs.mkdirSync(REPORT_DIR, { recursive: true });
  const outPath = path.join(REPORT_DIR, `${stamp}-${persona}.md`);
  fs.writeFileSync(outPath, report);
  return outPath;
}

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
      /* skip */
    }
  }
  return false;
}

function listAllRuns(): string[] {
  if (!fs.existsSync(RUNS_DIR)) return [];
  return fs
    .readdirSync(RUNS_DIR)
    .map((name) => path.join(RUNS_DIR, name))
    .filter((p) => fs.statSync(p).isDirectory())
    .filter((p) => fs.existsSync(path.join(p, "findings.jsonl")));
}

function main() {
  const args = process.argv.slice(2);
  if (args.length === 0) {
    console.error("Usage: npm run rebuild-report -- <run-dir-or-findings-path>");
    console.error("       npm run rebuild-report -- --all");
    console.error("");
    console.error("Available runs:");
    for (const r of listAllRuns()) {
      console.error("  " + path.relative(PROJECT_ROOT, r));
    }
    process.exit(1);
  }

  const targets = args[0] === "--all" ? listAllRuns() : args;
  for (const t of targets) {
    try {
      const out = rebuild(t);
      console.log(`✓ ${path.relative(PROJECT_ROOT, t)}`);
      console.log(`  → ${path.relative(KALMIO_REPO_ROOT, out)}`);
    } catch (err) {
      console.error(`✗ ${t}: ${(err as Error).message}`);
    }
  }
}

main();
