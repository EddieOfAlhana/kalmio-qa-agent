/**
 * Build the final markdown report from a session's findings.jsonl.
 *
 * Deterministic: same input → same output. Tolerates partial sessions where
 * the turn budget was exhausted before the agent called `set_session_summary`.
 */

import fs from "node:fs";
import type {
  CoverageRecord,
  FindingRecord,
  ObservationRecord,
  RecordingEvent,
  Severity,
  SummaryRecord,
  ToneViolationRecord,
} from "./recording.js";

interface BuildArgs {
  persona: string;
  personaTitle: string;
  baseUrl: string;
  model: string;
  findingsPath: string;
  /** Sticky note: was the session truncated by the runner (maxTurns hit)? */
  truncated: boolean;
}

function readJsonl(p: string): RecordingEvent[] {
  if (!fs.existsSync(p)) return [];
  const raw = fs.readFileSync(p, "utf-8");
  const out: RecordingEvent[] = [];
  for (const line of raw.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    try {
      out.push(JSON.parse(trimmed) as RecordingEvent);
    } catch {
      // Skip malformed lines silently — partial writes can produce them.
    }
  }
  return out;
}

const SEVERITY_ORDER: Severity[] = ["blocker", "major", "minor", "cosmetic", "recommendation"];
const SEVERITY_HEADERS: Record<Severity, string> = {
  blocker: "Blockers",
  major: "Major issues",
  minor: "Minor issues",
  cosmetic: "Cosmetic / polish",
  recommendation: "Recommendations",
};
const SEVERITY_PREFIX: Record<Severity, string> = {
  blocker: "B",
  major: "M",
  minor: "m",
  cosmetic: "c",
  recommendation: "r",
};

function fmtFinding(f: FindingRecord, idx: number, sev: Severity): string {
  const id = `${SEVERITY_PREFIX[sev]}${idx}`;
  return [
    `#### ${id}. ${f.title}`,
    "",
    `- **Where:** ${f.where}`,
    `- **Repro:**`,
    indent(f.repro, "  "),
    `- **Expected:** ${f.expected}`,
    `- **Actual:** ${f.actual}`,
    `- **Why this matters:** ${f.whyItMatters}`,
    f.suggestedFix ? `- **Suggested fix:** ${f.suggestedFix}` : "",
    f.screenshotPath ? `- **Screenshot:** \`${f.screenshotPath}\`` : "",
  ]
    .filter(Boolean)
    .join("\n");
}

function indent(text: string, prefix: string): string {
  return text
    .split("\n")
    .map((line) => (line.length ? prefix + line : line))
    .join("\n");
}

function fmtToneTable(violations: ToneViolationRecord[]): string {
  if (violations.length === 0) return "No tone violations observed.";
  const lines = [
    "| Page | Exact string | Why it fails | Suggested rewrite |",
    "|---|---|---|---|",
  ];
  for (const v of violations) {
    const cells = [v.page, v.exactString, v.whyItFails, v.suggestedRewrite].map((s) =>
      s.replace(/\|/g, "\\|").replace(/\n/g, " "),
    );
    lines.push(`| ${cells.join(" | ")} |`);
  }
  return lines.join("\n");
}

function fmtCoverage(c: CoverageRecord | undefined): string {
  if (!c) {
    return "_The agent did not record a coverage note — likely the session ran out of turns before the wrap-up step._";
  }
  const out: string[] = [];
  if (c.covered.length) {
    out.push("**Covered:**", "");
    for (const item of c.covered) out.push(`- ${item}`);
    out.push("");
  }
  if (c.notCovered.length) {
    out.push("**Not covered:**", "");
    for (const item of c.notCovered) out.push(`- ${item}`);
    out.push("");
  }
  if (c.suggestedFollowup) {
    out.push("**Suggested follow-up:** " + c.suggestedFollowup);
  }
  return out.join("\n");
}

function fmtObservations(obs: ObservationRecord[]): string {
  if (obs.length === 0) return "_None recorded._";
  return obs.map((o, i) => `${i + 1}. ${o.note}`).join("\n\n");
}

export function buildReport(args: BuildArgs): string {
  const events = readJsonl(args.findingsPath);

  const findings = events.filter((e): e is FindingRecord => e.type === "finding");
  const tones = events.filter((e): e is ToneViolationRecord => e.type === "tone");
  const obs = events.filter((e): e is ObservationRecord => e.type === "observation");
  const coverages = events.filter((e): e is CoverageRecord => e.type === "coverage");
  const summaries = events.filter((e): e is SummaryRecord => e.type === "summary");

  // If multiple summaries were recorded (it shouldn't happen but the schema allows
  // overwrite), the latest one wins.
  const summary: SummaryRecord | undefined = summaries[summaries.length - 1];
  const coverage: CoverageRecord | undefined = coverages[coverages.length - 1];

  const findingsBySeverity = new Map<Severity, FindingRecord[]>();
  for (const sev of SEVERITY_ORDER) findingsBySeverity.set(sev, []);
  for (const f of findings) findingsBySeverity.get(f.severity)?.push(f);

  const totalFindings = findings.length;
  const blockerCount = findingsBySeverity.get("blocker")?.length ?? 0;
  const majorCount = findingsBySeverity.get("major")?.length ?? 0;

  const header = [
    `# Exploratory test report — ${args.personaTitle}`,
    "",
    `**Date (UTC):** ${new Date().toISOString()}`,
    `**Tester model:** ${args.model}`,
    `**Base URL:** ${args.baseUrl}`,
    `**Viewport:** ${summary?.viewport ?? "(not recorded)"}`,
    `**Session length:** ${summary?.sessionMinutes ? `${summary.sessionMinutes} min` : "(not recorded)"}`,
    `**Charter:** ${summary?.charter ?? "(not recorded — session likely truncated)"}`,
    `**Findings:** ${totalFindings} total · ${blockerCount} blocker${blockerCount === 1 ? "" : "s"} · ${majorCount} major`,
    args.truncated
      ? "\n> **⚠ Session truncated.** The runner hit its turn budget before the agent finished. Coverage is partial; findings recorded so far are below."
      : "",
  ]
    .filter(Boolean)
    .join("\n");

  const tldr = summary?.tldr
    ? summary.tldr
    : "_The agent did not record a TL;DR — likely the session ran out of turns before the wrap-up step. See findings below for what was captured._";

  const narrative = summary?.narrative
    ? summary.narrative
    : "_The agent did not record a narrative — likely the session ran out of turns before the wrap-up step._";

  const findingsSections: string[] = [];
  for (const sev of SEVERITY_ORDER) {
    const list = findingsBySeverity.get(sev) ?? [];
    findingsSections.push(`### ${SEVERITY_HEADERS[sev]}`);
    findingsSections.push("");
    if (list.length === 0) {
      findingsSections.push("None observed.");
    } else {
      list.forEach((f, i) => {
        findingsSections.push(fmtFinding(f, i + 1, sev));
        findingsSections.push("");
      });
    }
    findingsSections.push("");
  }

  return [
    header,
    "",
    "## TL;DR",
    "",
    tldr,
    "",
    "## Persona-eye narrative",
    "",
    narrative,
    "",
    "## Findings",
    "",
    findingsSections.join("\n").trimEnd(),
    "",
    "## Tone-of-voice violations",
    "",
    fmtToneTable(tones),
    "",
    "## Coverage notes",
    "",
    fmtCoverage(coverage),
    "",
    "## Observations (non-findings)",
    "",
    fmtObservations(obs),
    "",
  ].join("\n");
}
