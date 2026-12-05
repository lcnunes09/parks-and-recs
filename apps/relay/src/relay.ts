import { parseAgentEvent } from "@parks-and-recs/core";
import { bearerKey, keyMatches } from "./keys.ts";
import type { Mailbox } from "./mailbox.ts";

export interface RelayDeps {
  readonly mailbox: Mailbox;
  /** Held only by cloud environments (as a network secret); lets a note in. */
  readonly writeKey: string;
  /** Held only by your office; lets notes out. */
  readonly readKey: string;
}

/** A note is a few hundred bytes; anything far bigger is not a note. */
const MAX_BODY_BYTES = 16 * 1_024;
const CURSOR = /^\d{1,15}$/;

const text = (status: number, body: string) =>
  new Response(body, { status, headers: { "content-type": "text/plain; charset=utf-8" } });
const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
const NOT_ALLOWED = () => text(401, "not allowed");

/**
 * The relay's whole surface: `POST /notes` (write key), `GET /notes?after=N` (read key), `GET /health`.
 * Everything else is 404. Answers never repeat what was sent, so they are always safe to show or log.
 */
export async function handle(request: Request, deps: RelayDeps): Promise<Response> {
  const url = new URL(request.url);
  const key = bearerKey(request.headers.get("authorization"));

  if (url.pathname === "/health" && request.method === "GET") return json(200, { status: "ok" });
  if (url.pathname !== "/notes") return text(404, "not found");

  if (request.method === "POST") {
    if (!(await keyMatches(key, deps.writeKey))) return NOT_ALLOWED();
    return takeNote(request, deps.mailbox);
  }
  if (request.method === "GET") {
    if (!(await keyMatches(key, deps.readKey))) return NOT_ALLOWED();
    const after = url.searchParams.get("after") ?? "";
    if (!CURSOR.test(after)) return text(400, "after: must be a whole number");
    return json(200, { notes: deps.mailbox.after(Number(after)).map(({ seq, note }) => ({ seq, note })) });
  }
  return text(404, "not found");
}

async function takeNote(request: Request, mailbox: Mailbox): Promise<Response> {
  const body = await request.text();
  if (new TextEncoder().encode(body).length > MAX_BODY_BYTES) return text(413, "too big");
  let raw: unknown;
  try {
    raw = JSON.parse(body);
  } catch {
    return text(400, "the note must be JSON");
  }
  // The same rules as the office; the topic (your words) never travels, and everything here is cloud work.
  const parsed = parseAgentEvent(raw);
  if (!parsed.ok) return json(400, { errors: parsed.errors.map((error) => error.reason) });
  const { topic: _topic, ...note } = parsed.event;
  return mailbox.add({ ...note, runsIn: "cloud" }) === "added" ? text(202, "") : text(429, "too fast");
}
