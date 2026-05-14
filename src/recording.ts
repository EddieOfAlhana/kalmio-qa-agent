/**
 * Structured-recording MCP server.
 *
 * Replaces the old "agent writes one big markdown report at the end" pattern,
 * which fails whenever the turn budget is exhausted mid-session.
 *
 * Instead, the agent calls these tools throughout the session as findings
 * accumulate. Each call appends a JSON line to findings.jsonl in the run
 * directory. At session end the runner deterministically assembles the
 * markdown report from this file — even if the agent's final message never
 * arrived.
 *
 * Each record type has a `type` discriminator that the report builder reads.
 */

import { createSdkMcpServer, tool } from "@anthropic-ai/claude-agent-sdk";
import fs from "node:fs";
import path from "node:path";
import { z } from "zod";

export type Severity = "blocker" | "major" | "minor" | "cosmetic" | "recommendation";

export interface FindingRecord {
  type: "finding";
  ts: string;
  severity: Severity;
  title: string;
  where: string;
  repro: string;
  expected: string;
  actual: string;
  whyItMatters: string;
  suggestedFix?: string;
  screenshotPath?: string;
}

export interface ToneViolationRecord {
  type: "tone";
  ts: string;
  page: string;
  exactString: string;
  whyItFails: string;
  suggestedRewrite: string;
}

export interface ObservationRecord {
  type: "observation";
  ts: string;
  note: string;
}

export interface CoverageRecord {
  type: "coverage";
  ts: string;
  covered: string[];
  notCovered: string[];
  suggestedFollowup: string;
}

export interface SummaryRecord {
  type: "summary";
  ts: string;
  tldr: string;
  narrative: string;
  viewport: string;
  sessionMinutes: number;
  charter: string;
}

export type RecordingEvent =
  | FindingRecord
  | ToneViolationRecord
  | ObservationRecord
  | CoverageRecord
  | SummaryRecord;

const SEVERITY = z.enum(["blocker", "major", "minor", "cosmetic", "recommendation"]);

function ack(text: string) {
  return { content: [{ type: "text" as const, text }] };
}

/**
 * Builds an in-process MCP server that writes structured records to the
 * given JSONL path. The runner reads this file at session end to build the
 * final report.
 */
export function buildRecordingMcpServer(findingsPath: string) {
  // Ensure parent directory exists; create empty file so absence vs. empty
  // is unambiguous later.
  fs.mkdirSync(path.dirname(findingsPath), { recursive: true });
  if (!fs.existsSync(findingsPath)) fs.writeFileSync(findingsPath, "");

  const append = (event: RecordingEvent) => {
    fs.appendFileSync(findingsPath, JSON.stringify(event) + "\n");
  };
  const now = () => new Date().toISOString();

  return createSdkMcpServer({
    name: "kalmio-qa-record",
    version: "0.1.0",
    tools: [
      tool(
        "record_finding",
        [
          "Record one finding from your session. Call this AS SOON AS YOU FIND THE ISSUE — ",
          "do not batch them for the end of the session, the turn budget may run out. ",
          "One call per finding. Severity guide: ",
          "blocker = persona cannot complete the mission and would quit forever; ",
          "major = significant trust loss or major workaround required; ",
          "minor = annoying or confusing but not a quit trigger; ",
          "cosmetic = visual / wording polish; ",
          "recommendation = NOT a bug — a suggested upgrade grounded in the persona's needs.",
        ].join(""),
        {
          severity: SEVERITY.describe("Severity grade."),
          title: z
            .string()
            .min(8)
            .describe('Short specific headline. e.g. "Onboarding step 3 validation error is English-only".'),
          where: z
            .string()
            .describe("Full URL + the exact element / string. Include viewport if relevant."),
          repro: z
            .string()
            .describe("Numbered, terse steps to reproduce. Deterministic — another tester should land in the same state."),
          expected: z.string().describe("What the persona expected."),
          actual: z.string().describe("What actually happened. Use exact UI strings, quoted."),
          whyItMatters: z
            .string()
            .describe("One sentence tying the issue back to this persona's specific needs / pain points."),
          suggestedFix: z
            .string()
            .optional()
            .describe("Concrete fix idea if obvious. Leave empty if it needs more thought."),
          screenshotPath: z
            .string()
            .optional()
            .describe("Relative path to a screenshot you took for this finding, if any."),
        },
        async (input) => {
          append({ type: "finding", ts: now(), ...input });
          return ack(`✓ Recorded ${input.severity} finding: ${input.title}`);
        },
      ),

      tool(
        "record_tone_violation",
        [
          "Record a Hungarian copy string that fails the billionaire's-assistant test ",
          "(cheerleading, shaming, infantilizing, anglicisms, decorative emoji, exclamation ",
          "marks in dashboard prompts). One call per offending string.",
        ].join(""),
        {
          page: z.string().describe("URL + element ref where the string appears."),
          exactString: z.string().describe("The offending Hungarian string, verbatim, in quotes if useful."),
          whyItFails: z.string().describe("Which tone rule does it break and why."),
          suggestedRewrite: z.string().describe("A proposed rewrite that would pass the test."),
        },
        async (input) => {
          append({ type: "tone", ts: now(), ...input });
          return ack(`✓ Recorded tone violation on ${input.page}`);
        },
      ),

      tool(
        "record_observation",
        [
          "Record a non-finding observation: a moment of delight, a surprising design ",
          "choice, a pattern worth attention, anything notable that isn't itself a bug.",
        ].join(""),
        {
          note: z.string().min(10).describe("Single-paragraph note. Reference URLs/strings where applicable."),
        },
        async ({ note }) => {
          append({ type: "observation", ts: now(), note });
          return ack("✓ Recorded observation");
        },
      ),

      tool(
        "record_coverage_note",
        [
          "Record what you did and did not cover this session. Call this exactly once, ",
          "near the end of your session.",
        ].join(""),
        {
          covered: z
            .array(z.string())
            .describe("Bulleted list of charter items / surfaces you exercised."),
          notCovered: z
            .array(z.string())
            .describe("Bulleted list of charter items / surfaces you did not get to. Be honest."),
          suggestedFollowup: z
            .string()
            .describe("One paragraph: what a useful follow-up session would focus on."),
        },
        async (input) => {
          append({ type: "coverage", ts: now(), ...input });
          return ack("✓ Recorded coverage notes");
        },
      ),

      tool(
        "set_session_summary",
        [
          "Set the session's TL;DR and persona-eye narrative. Call this EXACTLY ONCE, ",
          "as the last action of your session. The narrative is the most important ",
          "output of the entire session — it gives engineering a story, not a checklist. ",
          "Write 4–8 short paragraphs in first person as the persona. ",
          "If you call this multiple times the latest one wins.",
        ].join(""),
        {
          tldr: z
            .string()
            .describe(
              "2–3 sentences. Would the persona keep using Kalmio? Why or why not? Single biggest issue.",
            ),
          narrative: z
            .string()
            .describe(
              "4–8 short paragraphs in first person as the persona. Reference URLs and exact strings.",
            ),
          viewport: z
            .string()
            .describe('Viewport you used, e.g. "375x812" or "1280x800".'),
          sessionMinutes: z.number().describe("Approximate minutes spent in-session."),
          charter: z.string().describe("One-sentence summary of the mission you pursued."),
        },
        async (input) => {
          append({ type: "summary", ts: now(), ...input });
          return ack("✓ Session summary recorded. You may end the session now.");
        },
      ),
    ],
  });
}
