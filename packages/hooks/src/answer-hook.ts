import { randomUUID } from "node:crypto";
import { parseOfficeToken, parseRoster, previewOf } from "@parks-and-recs/core";
import { DEFAULT_AGENT } from "./default-agent.ts";
import { portFrom } from "./reporter.ts";
import type { OfficeAddress } from "./send.ts";
import { toEvent } from "./to-event.ts";

/**
 * The waiting hook (answer from the office). Claude Code runs it on PermissionRequest only when you switched
 * `OFFICE_ANSWERS=on`. It asks the office, waits for your press of Approve or Deny, and prints Claude Code's decision.
 * On anything else (setting off, office closed, no answer in time, an error, an odd reply) it prints nothing, so
 * Claude Code asks you as it does today: it fails closed.
 */

/** Claude Code gives the hook 610 s (see settings.ts); stop asking a little before that. */
export const WAIT_LIMIT_MS = 590_000;
/** Opening the question is quick, like a note; one wait is the office's 25 s plus a margin. */
const OPEN_TIMEOUT_MS = 2_000;
const WAIT_TIMEOUT_MS = 30_000;

export interface OfficeRequest {
  readonly method: "GET" | "POST";
  readonly path: string;
  readonly body?: object;
  readonly timeoutMs: number;
}

/** A reply from the office, or undefined when it could not be reached. Never throws. */
export type OfficeReply = { readonly status: number; readonly body: unknown } | undefined;

export interface AnswerDeps {
  readonly readStdin: () => Promise<string>;
  readonly readOfficeEnv: () => string;
  readonly readRoster: () => string;
  readonly env: NodeJS.ProcessEnv;
  readonly now: () => Date;
  readonly projectFor: (cwd: string) => string;
  readonly ask: (request: OfficeRequest, address: OfficeAddress) => Promise<OfficeReply>;
}

/** Only an exact `OFFICE_ANSWERS=on` line in office.env switches answering on. */
export function answersOn(officeEnv: string): boolean {
  return officeEnv.split(/\r?\n/).some((line) => line.trim() === "OFFICE_ANSWERS=on");
}

/** Claude Code's decision for a PermissionRequest hook. */
export function decision(behavior: "allow" | "deny"): string {
  return JSON.stringify({
    hookSpecificOutput: { hookEventName: "PermissionRequest", decision: { behavior } },
  });
}

const behaviorOf = (body: unknown): "allow" | "deny" | undefined => {
  const behavior =
    typeof body === "object" && body !== null ? (body as { behavior?: unknown }).behavior : undefined;
  return behavior === "allow" || behavior === "deny" ? behavior : undefined;
};

/** Runs once per approval. Returns what to print, or undefined to print nothing (Claude Code asks you). */
export async function runAnswerHook(deps: AnswerDeps): Promise<string | undefined> {
  try {
    // A cloud session has no office next to it to answer.
    if (deps.env.CLAUDE_CODE_REMOTE === "true") return undefined;
    const officeEnv = deps.readOfficeEnv();
    const token = parseOfficeToken(officeEnv);
    if (token === undefined || !answersOn(officeEnv)) return undefined;

    const payload = JSON.parse(await deps.readStdin()) as unknown;
    // The same rules as the reporter decide which agent and session this is.
    const event = toEvent("PermissionRequest", payload, {
      defaultAgent: DEFAULT_AGENT,
      rosterIds: new Set(parseRoster(deps.readRoster()).map((agent) => agent.id)),
      now: deps.now(),
      newId: randomUUID,
      projectFor: deps.projectFor,
    });
    if (event === null || event.tool === undefined) return undefined;
    const input = (payload as { tool_input?: unknown }).tool_input;

    const address = { port: portFrom(deps.env), token };
    const opened = await deps.ask(
      {
        method: "POST",
        path: "/questions",
        body: {
          agentId: event.agentId,
          sessionId: event.sessionId,
          tool: event.tool,
          preview: previewOf(event.tool, input),
        },
        timeoutMs: OPEN_TIMEOUT_MS,
      },
      address,
    );
    const id = opened?.status === 201 ? (opened.body as { id?: unknown }).id : undefined;
    if (typeof id !== "string" || !/^[A-Za-z0-9]{1,64}$/.test(id)) return undefined;

    const deadline = deps.now().getTime() + WAIT_LIMIT_MS;
    while (deps.now().getTime() < deadline) {
      const reply = await deps.ask(
        { method: "GET", path: `/questions/${id}/answer`, timeoutMs: WAIT_TIMEOUT_MS },
        address,
      );
      if (reply?.status === 204) continue;
      const behavior = reply?.status === 200 ? behaviorOf(reply.body) : undefined;
      return behavior === undefined ? undefined : decision(behavior);
    }
    return undefined;
  } catch {
    // Deliberately silent: Claude Code asks you as usual.
    return undefined;
  }
}
