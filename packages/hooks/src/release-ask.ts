import { parseReleaseRequest, RELEASE_REQUEST_STATUSES, RELEASE_VERSION } from "@parks-and-recs/core";
import type { RememberedSession } from "./session-memory.ts";

/** Everything the commands touch, passed in so tests need no network and no cloud thread. */
export interface ReleaseAskDeps {
  readonly env: NodeJS.ProcessEnv;
  /** Who this cloud thread is, as its own notes said it. */
  readonly readSession: () => RememberedSession | undefined;
  readonly doFetch: (url: string, init?: RequestInit) => Promise<Response>;
}

const TIMEOUT_MS = 2_000;
const REQUEST_ID = /^[0-9a-f]{32}$/;
const RELEASE_LINK = /^https:\/\/github\.com\/[A-Za-z0-9._/-]{1,200}$/;
// Control characters (including line breaks) and angle brackets are not plain text.
// eslint-disable-next-line no-control-regex
const NOT_PLAIN = /[\u0000-\u001f\u007f<>]/;
const USAGE_ASK = 'use release-request <owner/name> [vX.Y.Z] [--line "one short line"]';
const USAGE_STATUS = "use status <request id>";
const NO_RELAY = "not sent: this is not a cloud thread with a relay";

/** The relay's address for release requests, only in a cloud thread and only over https. */
function requestsUrl(env: NodeJS.ProcessEnv): string | undefined {
  if (env.CLAUDE_CODE_REMOTE !== "true" || env.OFFICE_RELAY_URL === undefined) return undefined;
  try {
    const url = new URL(env.OFFICE_RELAY_URL);
    if (url.protocol !== "https:") return undefined;
    url.pathname = `${url.pathname.replace(/\/$/, "")}/release-requests`;
    return url.toString();
  } catch {
    return undefined;
  }
}

const WHY_NOT_SENT = new Map<number, string>([
  [429, "five requests are waiting already"],
  [400, "the request is not valid"],
  [413, "the request is not valid"],
  [401, "the relay did not accept this environment's key"],
  [404, "the relay is not updated yet"],
]);

/**
 * The cloud reporter's two release commands (release-requests). Each prints one plain line and never throws, and the
 * caller always exits 0, so a thread is never held up. It sends no key: the cloud environment's network secret is
 * added on the way out. Words from the relay are never repeated, only fixed phrases and a closed list of status words.
 * Returns nothing when the first word is not one of ours (a hook name), so the reporter carries on as before.
 */
export async function runReleaseCommand(
  argv: readonly string[],
  deps: ReleaseAskDeps,
): Promise<string | undefined> {
  if (argv[0] === "release-request") return ask(argv.slice(1), deps);
  if (argv[0] === "status") return status(argv.slice(1), deps);
  return undefined;
}

/** `<owner/name> [vX.Y.Z] [--line "text"]`, or nothing when it is not in that shape. */
function readAsk(args: readonly string[]): { repo: string; version?: string; line?: string } | undefined {
  const [repo, ...rest] = args;
  if (repo === undefined) return undefined;
  let version: string | undefined;
  if (rest[0] !== undefined && !rest[0].startsWith("--")) {
    if (!RELEASE_VERSION.test(rest[0])) return undefined;
    version = rest.shift();
  }
  let line: string | undefined;
  if (rest.length > 0) {
    if (rest.length !== 2 || rest[0] !== "--line" || rest[1] === undefined) return undefined;
    line = rest[1];
  }
  return { repo, ...(version === undefined ? {} : { version }), ...(line === undefined ? {} : { line }) };
}

async function ask(args: readonly string[], deps: ReleaseAskDeps): Promise<string> {
  const target = requestsUrl(deps.env);
  if (target === undefined) return NO_RELAY;
  const asked = readAsk(args);
  if (asked === undefined) return `not sent: ${USAGE_ASK}`;
  const session = deps.readSession();
  if (session === undefined) return "not sent: this thread has not reported to the office yet";
  const body = {
    ...asked,
    sessionId: session.sessionId,
    // The thread's own role, as it reported it: never a claim of a role it does not have.
    role: session.role ?? "generalist",
  };
  if (!parseReleaseRequest(body).ok) return `not sent: ${USAGE_ASK}`;
  try {
    const response = await deps.doFetch(target, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (response.status === 202) {
      const id = ((await response.json()) as { id?: unknown }).id;
      return typeof id === "string" && REQUEST_ID.test(id)
        ? `waiting ${id}`
        : "not sent: the relay's answer was not understood";
    }
    return `not sent: ${WHY_NOT_SENT.get(response.status) ?? "the relay is unavailable, try again later"}`;
  } catch {
    return "not sent: the relay could not be reached";
  }
}

async function status(args: readonly string[], deps: ReleaseAskDeps): Promise<string> {
  const target = requestsUrl(deps.env);
  if (target === undefined) return "unknown: this is not a cloud thread with a relay";
  const [id, ...extra] = args;
  if (id === undefined || extra.length > 0 || !REQUEST_ID.test(id)) return `not asked: ${USAGE_STATUS}`;
  try {
    const response = await deps.doFetch(`${target}/${id}`, { signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (response.status === 404) return "unknown: the relay has no such request";
    if (!response.ok) return "unknown: the relay is unavailable, try again later";
    return describe((await response.json()) as unknown);
  } catch {
    return "unknown: the relay could not be reached";
  }
}

/** One plain line from the relay's answer: a word from the closed list, then a plain reason or a GitHub link. */
function describe(answer: unknown): string {
  const {
    status: word,
    reason,
    link,
  } = (typeof answer === "object" && answer !== null ? answer : {}) as Record<string, unknown>;
  const known = RELEASE_REQUEST_STATUSES.find((one) => one === word);
  if (known === undefined) return "unknown: the relay sent an answer I do not understand";
  const plainReason =
    typeof reason === "string" && reason.length > 0 && reason.length <= 140 && !NOT_PLAIN.test(reason)
      ? reason
      : undefined;
  const plainLink = typeof link === "string" && RELEASE_LINK.test(link) ? link : undefined;
  if (plainLink !== undefined) return `${known} ${plainLink}`;
  return plainReason === undefined ? known : `${known}: ${plainReason}`;
}
