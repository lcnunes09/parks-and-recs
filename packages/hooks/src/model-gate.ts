import { randomUUID } from "node:crypto";
import {
  frontMatter,
  modelWords,
  MODEL_NAME,
  MODEL_TOOL,
  parseOfficeToken,
  parseRoster,
  tierOf,
  UNKNOWN_PROJECT,
} from "@parks-and-recs/core";
import { answersOn, WAIT_LIMIT_MS, type AnswerDeps } from "./answer-hook.ts";
import { DEFAULT_AGENT } from "./default-agent.ts";
import { portFrom } from "./reporter.ts";
import { toEvent } from "./to-event.ts";

/**
 * The gate before a bigger model (spec: Ask before a bigger model). Claude Code runs it before an agent starts a
 * helper. A helper on Sonnet or Haiku, or one that simply inherits its starter's model, goes ahead untouched. A
 * helper on Opus, Fable or a model nobody knows needs a standing approval or the owner's answer in Needs you.
 * Every other outcome (no office, answering off, no answer in time, an error) prints "ask", so Claude Code shows
 * its own prompt: the gate never lets a bigger model through on its own (fails closed).
 */

/** The helper tool's names: "Agent" today, "Task" in older Claude Code. */
export const HELPER_TOOLS: ReadonlySet<string> = new Set(["Agent", "Task"]);

const OPEN_TIMEOUT_MS = 2_000;
const WAIT_TIMEOUT_MS = 30_000;
const CONTEXT_SUFFIX = /\[[0-9a-z]{1,8}\]$/i;

export interface ModelGateDeps extends AnswerDeps {
  /** Reads a definition by its plain file name inside team/agents/. */
  readonly readDefinition: (file: string) => string;
}

/** Claude Code's own permission prompt: the safe answer whenever the office cannot decide. */
export const ASK = JSON.stringify({
  hookSpecificOutput: {
    hookEventName: "PreToolUse",
    permissionDecision: "ask",
    permissionDecisionReason:
      "This helper would use a model the owner has to approve (house rule: Sonnet 5.5).",
  },
});

/** The owner pressed Deny: the helper does not start, and the agent reads why. */
export function denial(model: string, agentId: string): string {
  return JSON.stringify({
    hookSpecificOutput: {
      hookEventName: "PreToolUse",
      permissionDecision: "deny",
      permissionDecisionReason: `The owner has not approved ${modelWords(model)} for ${agentId}. Use Sonnet 5.5, or ask the owner.`,
    },
  });
}

/**
 * The model the helper would run on: the one the agent chose, else the helper's definition's `model:`, else
 * undefined (it inherits its starter's model). A value that is not a plain model name is "unknown", which asks.
 * Only `model` and `subagent_type` are read from the tool's input; the prompt never is.
 */
export function helperModel(
  input: unknown,
  roster: readonly { readonly id: string; readonly definition?: string }[],
  readDefinition: (file: string) => string,
): string | undefined {
  const fields = typeof input === "object" && input !== null ? (input as Record<string, unknown>) : {};
  const chosen = fields.model;
  if (chosen !== undefined) {
    const plain = typeof chosen === "string" ? chosen.replace(CONTEXT_SUFFIX, "") : "";
    return MODEL_NAME.test(plain) ? plain : "unknown";
  }
  const helper = roster.find((agent) => agent.id === fields.subagent_type);
  const file = /^team\/agents\/([a-z0-9][a-z0-9-]{0,63}\.md)$/.exec(helper?.definition ?? "")?.[1];
  return file === undefined ? undefined : frontMatter(readDefinition(file)).model;
}

/**
 * The question to the office: may this teammate use this model? It also names the thread and, when known, the
 * project, so an approval for "this thread" or "this project" can apply. A project the hook cannot tell is left
 * out, never guessed, so a project approval does not apply to it and the owner is asked.
 */
function approvalPath(event: { agentId: string; sessionId: string; project: string }, model: string): string {
  const query = [
    `agent=${encodeURIComponent(event.agentId)}`,
    `model=${encodeURIComponent(model)}`,
    `session=${encodeURIComponent(event.sessionId)}`,
    ...(event.project === UNKNOWN_PROJECT ? [] : [`project=${encodeURIComponent(event.project)}`]),
  ];
  return `/model-approvals?${query.join("&")}`;
}

const behaviorOf = (body: unknown): unknown =>
  typeof body === "object" && body !== null ? (body as { behavior?: unknown }).behavior : undefined;

/** Runs once per helper start. Returns what to print, or undefined to let Claude Code carry on as usual. */
export async function runModelGate(deps: ModelGateDeps): Promise<string | undefined> {
  try {
    const payload = JSON.parse(await deps.readStdin()) as { tool_name?: unknown; tool_input?: unknown };
    if (typeof payload.tool_name !== "string" || !HELPER_TOOLS.has(payload.tool_name)) return undefined;
    const roster = parseRoster(deps.readRoster());
    const model = helperModel(payload.tool_input, roster, deps.readDefinition);
    if (model === undefined || tierOf(model) === "allowed") return undefined;

    // From here on, anything but a clear yes from the office means Claude Code asks.
    // A cloud session has no office next to it to answer.
    if (deps.env.CLAUDE_CODE_REMOTE === "true") return ASK;
    const officeEnv = deps.readOfficeEnv();
    const officeKey = parseOfficeToken(officeEnv);
    if (officeKey === undefined) return ASK;
    const event = toEvent("PreToolUse", payload, {
      defaultAgent: DEFAULT_AGENT,
      rosterIds: new Set(roster.map((agent) => agent.id)),
      now: deps.now(),
      newId: randomUUID,
      projectFor: deps.projectFor,
    });
    if (event === null) return ASK;
    const address = { port: portFrom(deps.env), token: officeKey };

    const standing = await deps.ask(
      {
        method: "GET",
        path: approvalPath(event, model),
        timeoutMs: OPEN_TIMEOUT_MS,
      },
      address,
    );
    if (standing?.status !== 200) return ASK;
    if ((standing.body as { approved?: unknown } | undefined)?.approved === true) return undefined;
    if (!answersOn(officeEnv)) return ASK;

    const opened = await deps.ask(
      {
        method: "POST",
        path: "/questions",
        body: { agentId: event.agentId, sessionId: event.sessionId, tool: MODEL_TOOL, preview: model },
        timeoutMs: OPEN_TIMEOUT_MS,
      },
      address,
    );
    const id = opened?.status === 201 ? (opened.body as { id?: unknown }).id : undefined;
    if (typeof id !== "string" || !/^[A-Za-z0-9]{1,64}$/.test(id)) return ASK;

    const deadline = deps.now().getTime() + WAIT_LIMIT_MS;
    while (deps.now().getTime() < deadline) {
      const reply = await deps.ask(
        { method: "GET", path: `/questions/${id}/answer`, timeoutMs: WAIT_TIMEOUT_MS },
        address,
      );
      if (reply?.status === 204) continue;
      const behavior = reply?.status === 200 ? behaviorOf(reply.body) : undefined;
      if (behavior === "allow") return undefined;
      if (behavior === "deny") return denial(model, event.agentId);
      return ASK;
    }
    return ASK;
  } catch {
    return ASK;
  }
}
