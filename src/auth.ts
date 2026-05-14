/**
 * Supabase magic-link bypass for the QA agent.
 *
 * Exposes a single in-process MCP tool, `mcp__kalmio-auth__get_login_link`, which
 * mints a magic-link URL via the Supabase admin API. The agent navigates to that
 * URL with Playwright to land authenticated — no email is ever sent.
 *
 * Why this exists: kalmio.hu uses Supabase email-magic-link login. A browser
 * agent can't read its own inbox, so we use Supabase's `auth/v1/admin/generate_link`
 * endpoint with the service-role key to get the URL directly.
 *
 * Security note: the service-role key MUST stay server-side. This module is
 * only loaded by the local Node runner, never by the agent or the browser.
 * The agent only sees the resulting URL.
 */

import { createSdkMcpServer, tool } from "@anthropic-ai/claude-agent-sdk";
import { z } from "zod";

type GenerateLinkType = "magiclink" | "signup";

interface SupabaseGenerateLinkResponse {
  action_link?: string;
  properties?: { action_link?: string };
  // Errors come back with msg/error fields; we don't strictly type them.
  [k: string]: unknown;
}

async function callSupabaseGenerateLink(
  baseUrl: string,
  serviceKey: string,
  email: string,
  type: GenerateLinkType,
): Promise<{ ok: true; url: string } | { ok: false; status: number; body: string }> {
  const res = await fetch(`${baseUrl.replace(/\/$/, "")}/auth/v1/admin/generate_link`, {
    method: "POST",
    headers: {
      apikey: serviceKey,
      Authorization: `Bearer ${serviceKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ type, email }),
  });

  const text = await res.text();
  if (!res.ok) {
    return { ok: false, status: res.status, body: text };
  }

  let data: SupabaseGenerateLinkResponse;
  try {
    data = JSON.parse(text);
  } catch {
    return { ok: false, status: res.status, body: `non-JSON response: ${text.slice(0, 300)}` };
  }

  const url = data.action_link ?? data.properties?.action_link;
  if (!url) {
    return { ok: false, status: res.status, body: `no action_link in response: ${text.slice(0, 300)}` };
  }
  return { ok: true, url };
}

/**
 * Build the in-process MCP server that exposes the auth helper to the agent.
 * Returns null if Supabase env vars are missing — the runner will surface a
 * warning and the agent will be told to stay anonymous.
 */
export function buildAuthMcpServer(): {
  server: ReturnType<typeof createSdkMcpServer>;
  configured: boolean;
} {
  const supabaseUrl = process.env.SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const configured = Boolean(supabaseUrl && serviceKey);

  const server = createSdkMcpServer({
    name: "kalmio-auth",
    version: "0.1.0",
    tools: [
      tool(
        "get_login_link",
        [
          "Mint a Supabase magic-link URL for the given email and return it as text. ",
          "The URL logs the user in when opened. Use this when your charter requires ",
          "an authenticated session: call this tool, then navigate Playwright to the ",
          "returned URL. If the email is not yet registered, this tool falls back to ",
          "a signup link so a brand-new account can be created. Treat the returned URL ",
          "as sensitive — do not paste it into your report.",
        ].join(""),
        {
          email: z.string().email().describe("Email address to mint a magic link for."),
        },
        async ({ email }) => {
          if (!supabaseUrl || !serviceKey) {
            return {
              content: [
                {
                  type: "text" as const,
                  text:
                    "ERROR: Supabase admin credentials not configured for this run. " +
                    "SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are missing. " +
                    "You cannot log in via magic-link bypass. Stay on anonymous/signup-form flows.",
                },
              ],
              isError: true,
            };
          }

          // Try existing-user magic link first; fall back to signup for new addresses.
          let result = await callSupabaseGenerateLink(supabaseUrl, serviceKey, email, "magiclink");
          if (!result.ok) {
            // 400 with "User not found" → try signup instead.
            const looksLikeMissingUser =
              result.status === 400 || result.status === 422 || /not found|does not exist/i.test(result.body);
            if (looksLikeMissingUser) {
              const signup = await callSupabaseGenerateLink(supabaseUrl, serviceKey, email, "signup");
              if (signup.ok) {
                return {
                  content: [
                    {
                      type: "text" as const,
                      text: `Signup link for new user ${email}:\n${signup.url}\n\nNavigate to this URL with browser_navigate to complete signup.`,
                    },
                  ],
                };
              }
              return {
                content: [
                  {
                    type: "text" as const,
                    text:
                      `Failed to mint signup link for ${email}: HTTP ${signup.status}.\n` +
                      `Body: ${signup.body.slice(0, 400)}`,
                  },
                ],
                isError: true,
              };
            }
            return {
              content: [
                {
                  type: "text" as const,
                  text:
                    `Failed to mint magic link for ${email}: HTTP ${result.status}.\n` +
                    `Body: ${result.body.slice(0, 400)}`,
                },
              ],
              isError: true,
            };
          }

          return {
            content: [
              {
                type: "text" as const,
                text: `Magic-link URL for ${email}:\n${result.url}\n\nNavigate to this URL with browser_navigate to land authenticated.`,
              },
            ],
          };
        },
      ),
    ],
  });

  return { server, configured };
}
