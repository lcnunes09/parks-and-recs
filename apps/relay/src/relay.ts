import {
  AGENT_SLUG,
  parseAgentEvent,
  parseLibraryRecord,
  plainRulesText,
  parseHireRecord,
  parseIntroduction,
  parseLifeNote,
  parseReleaseRequest,
  readRulesDocument,
  RELEASE_REQUEST_STATUSES,
  type AgentEvent,
} from "@parks-and-recs/core";
import { bearerKey, keyMatches } from "./keys.ts";
import { OFFICE_RELEASE_STATUSES, type Mailbox } from "./mailbox.ts";

export interface RelayDeps {
  readonly mailbox: Mailbox;
  /** Held only by cloud environments (as a network secret); lets a cloud note in. */
  readonly writeKey: string;
  /** Held only by your offices; lets notes out. */
  readonly readKey: string;
  /** Held only by your offices; lets each computer's own notes in, in batches (one-office). */
  readonly computerKey: string;
  /**
   * Opens the line an office listens on (cloud-status-in-real-time): the Cloudflare side of the upgrade, kept out of
   * here so the rules (who may listen) are tested without Cloudflare. Left out, the relay has no line.
   */
  readonly listen?: (request: Request) => Response;
  /**
   * Held by the office that owns the office code and carried inside that code (join-with-office-code). It lets a
   * computer ask to join and read its own answer, and nothing else. Left out (or empty), nobody may ask to join.
   */
  readonly joinKey?: string;
  /** A plain fingerprint of the relay's files, stamped when it was put online (automatic-updates). */
  readonly build?: string;
}

/** A note is a few hundred bytes; a full batch is far below this. */
const MAX_BODY_BYTES = 32 * 1_024;
/** Notes a computer may send in one request. */
export const MAX_BATCH = 20;
const CURSOR = /^\d{1,15}$/;

const text = (status: number, body: string) =>
  new Response(body, { status, headers: { "content-type": "text/plain; charset=utf-8" } });
const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
const NOT_ALLOWED = () => text(401, "not allowed");

/** Who is sending decides what a note may say about where it came from. */
type Sender = "cloud" | "computer";

/**
 * The relay's whole surface: `POST /notes` (cloud key: one note; computer key: a list of up to 20),
 * `GET /notes?after=N` (read key), `GET /listen` (read key in the header, a WebSocket upgrade: the line that says
 * "there is news"), `GET /seed` (read key: the seed today's office life is played from, the same
 * for all your computers), `GET /health`. Everything else is 404. Answers never repeat what was sent,
 * so they are always safe to show or log. `PUT`/`GET /reporter/<checksum>` keeps and serves the single-file cloud
 * reporter (computer key to put; anyone who names the checksum may get it).
 */
export async function handle(request: Request, deps: RelayDeps): Promise<Response> {
  const url = new URL(request.url);
  const key = bearerKey(request.headers.get("authorization"));

  if (url.pathname === "/health" && request.method === "GET") return json(200, buildStamp(deps.build));
  if (url.pathname === "/seed" && request.method === "GET") {
    if (!(await keyMatches(key, deps.readKey))) return NOT_ALLOWED();
    return json(200, { seed: deps.mailbox.seed() });
  }
  if (url.pathname === "/listen" && request.method === "GET" && deps.listen !== undefined) {
    // The key only ever travels in the header: an address ends up in logs.
    if (!(await keyMatches(key, deps.readKey))) return NOT_ALLOWED();
    if (request.headers.get("upgrade")?.toLowerCase() !== "websocket") return text(426, "upgrade required");
    return deps.listen(request);
  }
  if (url.pathname === "/reporter/current") return currentNoteRoute(request, key, deps);
  if (url.pathname === "/rules/current") return rulesRoute(request, key, deps);
  if (url.pathname === "/join" || url.pathname.startsWith("/join/"))
    return joinRoute(request, url, key, deps);
  if (url.pathname === "/hires" || url.pathname.startsWith("/hires/"))
    return hiresRoute(request, url, key, deps);
  if (url.pathname === "/library" || url.pathname.startsWith("/library/"))
    return libraryRoute(request, url, key, deps);
  if (url.pathname.startsWith("/l/")) return sharedLibraryRoute(request, url, deps);
  if (url.pathname === "/release-requests" || url.pathname.startsWith("/release-requests/"))
    return releaseRequestsRoute(request, url, key, deps);
  const wanted = /^\/reporter\/([0-9a-f]{64})$/.exec(url.pathname)?.[1];
  if (wanted !== undefined) return reporterRoute(request, wanted, key, deps);
  if (url.pathname !== "/notes") return text(404, "not found");

  if (request.method === "POST") {
    const sender = await senderOf(key, deps);
    if (sender === undefined) return NOT_ALLOWED();
    return takeNotes(request, sender, deps.mailbox);
  }
  if (request.method === "GET") {
    if (!(await keyMatches(key, deps.readKey))) return NOT_ALLOWED();
    const after = url.searchParams.get("after") ?? "";
    if (!CURSOR.test(after)) return text(400, "after: must be a whole number");
    return json(200, { notes: deps.mailbox.after(Number(after)).map(({ seq, note }) => ({ seq, note })) });
  }
  return text(404, "not found");
}

const BUILD = /^[0-9a-f]{6,64}$/;
/** Health says which build is online only when the stamp is a plain fingerprint: nothing else is ever echoed. */
const buildStamp = (build: string | undefined) =>
  build !== undefined && BUILD.test(build) ? { status: "ok", build } : { status: "ok" };

/** A signed note is two short pieces of text. */
const MAX_NOTE_BYTES = 2_048;
const BASE64 = /^[A-Za-z0-9+/]+={0,2}$/;

/** The parts of a signed note's text the relay may look at; it does not check the signature, it has no say in trust. */
function readSignedNote(body: string): { n: number; sha256: string } | undefined {
  try {
    const { manifest, signature } = JSON.parse(body) as Record<string, unknown>;
    if (typeof manifest !== "string" || typeof signature !== "string" || !BASE64.test(signature))
      return undefined;
    const { v, n, sha256 } = JSON.parse(manifest) as Record<string, unknown>;
    if (v !== 1 || typeof n !== "number" || !Number.isInteger(n) || n < 0) return undefined;
    if (typeof sha256 !== "string" || !/^[0-9a-f]{64}$/.test(sha256)) return undefined;
    return { n, sha256 };
  } catch {
    return undefined;
  }
}

/**
 * The signed note that says which kept file is the current cloud reporter (automatic-updates). Your computer's key
 * puts it in; anyone may read it with no key (setup runs before any key arrives, and the note holds nothing secret).
 * The relay refuses a note that names a file it does not hold or whose number does not go up, but it never
 * decides trust: a cloud thread checks the signature itself, with a key that is not on the relay.
 */
async function currentNoteRoute(request: Request, key: string, deps: RelayDeps): Promise<Response> {
  if (request.method === "GET") {
    const kept = deps.mailbox.currentReporterNote();
    return kept === undefined
      ? text(404, "not found")
      : new Response(kept, { status: 200, headers: { "content-type": "application/json" } });
  }
  if (request.method !== "PUT") return text(404, "not found");
  if (!(await keyMatches(key, deps.computerKey))) return NOT_ALLOWED();
  const body = await request.text();
  if (new TextEncoder().encode(body).length > MAX_NOTE_BYTES) return text(413, "too big");
  const fields = readSignedNote(body);
  if (fields === undefined) return text(400, "the note is not a signed note");
  if (deps.mailbox.reporter(fields.sha256) === undefined)
    return text(400, "the relay does not hold that file");
  const kept = deps.mailbox.currentReporterNote();
  const have = kept === undefined ? undefined : readSignedNote(kept);
  if (have !== undefined && fields.n <= have.n) return text(409, "the number must go up");
  deps.mailbox.keepCurrentReporterNote(body);
  return text(201, "");
}

/** A rules document is under 8 KB (the core's own bound); the note around it adds a signature. */
const MAX_RULES_NOTE_BYTES = 12 * 1_024;

/**
 * The owner's signed rules (projects-fetch-rules-themselves). `PUT` needs the owner's computer key and only takes a
 * well-formed, newer document; `GET` needs a key (the cloud key, which the cloud network adds, or the read or computer
 * key) because the text carries the library address. The relay never decides trust: a reader checks the signature
 * itself with a public key that is not on the relay.
 */
async function rulesRoute(request: Request, key: string, deps: RelayDeps): Promise<Response> {
  if (request.method === "GET") {
    const allowed =
      (await keyMatches(key, deps.writeKey)) ||
      (await keyMatches(key, deps.readKey)) ||
      (await keyMatches(key, deps.computerKey));
    if (!allowed) return NOT_ALLOWED();
    const kept = deps.mailbox.currentRules();
    return kept === undefined
      ? text(404, "not found")
      : new Response(kept, {
          status: 200,
          headers: { "content-type": "application/json", "cache-control": "no-store" },
        });
  }
  if (request.method !== "PUT") return text(404, "not found");
  if (!(await keyMatches(key, deps.computerKey))) return NOT_ALLOWED();
  const body = await request.text();
  if (new TextEncoder().encode(body).length > MAX_RULES_NOTE_BYTES) return text(413, "too big");
  const fields = readSignedRules(body);
  if (fields === undefined) return text(400, "the rules are not a signed document");
  const kept = deps.mailbox.currentRules();
  const have = kept === undefined ? undefined : readSignedRules(kept);
  if (have !== undefined && fields.n <= have.n) return text(409, "the number must go up");
  deps.mailbox.keepCurrentRules(body);
  return text(201, "");
}

/** The number in a signed rules note, or undefined when it is not a note around a well-formed document. */
function readSignedRules(body: string): { n: number } | undefined {
  try {
    const { manifest, signature } = JSON.parse(body) as { manifest?: unknown; signature?: unknown };
    if (typeof manifest !== "string" || typeof signature !== "string" || signature === "") return undefined;
    const document = readRulesDocument(manifest);
    return document === undefined ? undefined : { n: document.n };
  } catch {
    return undefined;
  }
}

/** An introduction is about 2 KB; this leaves room for the owner's answer (name, look, desk) too. */
const MAX_HIRE_BODY_BYTES = 4_096;

/**
 * New agents joining the office (new-agents-join-office). `POST /hires` takes an introduction from the cloud key or a
 * computer's key and only ever makes a waiting request. `PUT /hires/<id>` is the owner's answer and needs the
 * computer key, so a cloud session can never approve itself. `GET /hires?after=N` (read key) lists what changed.
 */
async function hiresRoute(request: Request, url: URL, key: string, deps: RelayDeps): Promise<Response> {
  const { mailbox } = deps;
  if (url.pathname === "/hires" && request.method === "GET") {
    if (!(await keyMatches(key, deps.readKey))) return NOT_ALLOWED();
    const after = url.searchParams.get("after") ?? "";
    if (!CURSOR.test(after)) return text(400, "after: must be a whole number");
    return json(200, {
      hires: mailbox.hiresAfter(Number(after)).map(({ seq, record }) => ({ seq, record })),
    });
  }
  const isPost = url.pathname === "/hires" && request.method === "POST";
  const id = /^\/hires\/([a-z0-9][a-z0-9-]{0,63})$/.exec(url.pathname)?.[1];
  const isPut = id !== undefined && request.method === "PUT";
  if (!isPost && !isPut) return text(404, "not found");
  // Fails closed: without the right key nothing is read, kept or approved.
  const allowed = isPost
    ? (await senderOf(key, deps)) !== undefined
    : await keyMatches(key, deps.computerKey);
  if (!allowed) return NOT_ALLOWED();

  const body = await request.text();
  if (new TextEncoder().encode(body).length > MAX_HIRE_BODY_BYTES) return text(413, "too big");
  let raw: unknown;
  try {
    raw = JSON.parse(body);
  } catch {
    return text(400, "the body must be JSON");
  }
  if (isPost) {
    const parsed = parseIntroduction(raw);
    if (!parsed.ok) return json(400, { errors: parsed.errors.map((error) => error.reason) });
    const result = mailbox.introduce(parsed.introduction);
    if (result === "taken") return text(202, "");
    if (result === "too-many-waiting") return text(429, "too many waiting introductions");
    if (result === "too-fast") return text(429, "try again shortly");
    return text(409, "this agent is already known");
  }
  const parsed = parseHireRecord(raw);
  if (!parsed.ok || parsed.record.agentId !== id) return text(400, "the answer is not valid");
  const result = mailbox.answer(parsed.record);
  if (result === "saved") return text(200, "");
  return result === "not-found" ? text(404, "not found") : text(409, "that answer is not allowed");
}

/** One agent is at most 8 KB of rules plus its short fields. */
const MAX_LIBRARY_BODY_BYTES = 12 * 1_024;
const ADDRESS_WORD = /^[0-9a-f]{32}$/;
const makeAddressWord = (): string =>
  [...crypto.getRandomValues(new Uint8Array(16))].map((byte) => byte.toString(16).padStart(2, "0")).join("");

/**
 * The owner's agent library (shared-agent-library). `PUT /library/<slug>` (computer key only) keeps one agent, the
 * newest change winning. `GET /library?after=N` (read key) lists what changed for the owner's other computers.
 * `GET /library/address` (read or computer key) gives the unlisted address word; `POST /library/address` (computer
 * key) replaces it. A cloud thread has no way in here.
 */
async function libraryRoute(request: Request, url: URL, key: string, deps: RelayDeps): Promise<Response> {
  const { mailbox } = deps;
  if (url.pathname === "/library" && request.method === "GET") {
    if (!(await keyMatches(key, deps.readKey))) return NOT_ALLOWED();
    const after = url.searchParams.get("after") ?? "";
    if (!CURSOR.test(after)) return text(400, "after: must be a whole number");
    return json(200, {
      agents: mailbox.libraryAfter(Number(after)).map(({ seq, record }) => ({ seq, record })),
    });
  }
  if (url.pathname === "/library/address") {
    if (request.method === "GET") {
      const allowed = (await keyMatches(key, deps.readKey)) || (await keyMatches(key, deps.computerKey));
      return allowed ? json(200, { id: mailbox.libraryAddress(makeAddressWord) }) : NOT_ALLOWED();
    }
    if (request.method !== "POST") return text(404, "not found");
    if (!(await keyMatches(key, deps.computerKey))) return NOT_ALLOWED();
    return json(200, { id: mailbox.libraryAddress(makeAddressWord, true) });
  }
  const slug = /^\/library\/([a-z0-9][a-z0-9-]{0,63})$/.exec(url.pathname)?.[1];
  if (slug === undefined || request.method !== "PUT") return text(404, "not found");
  if (!(await keyMatches(key, deps.computerKey))) return NOT_ALLOWED();
  const body = await request.text();
  if (new TextEncoder().encode(body).length > MAX_LIBRARY_BODY_BYTES) return text(413, "too big");
  let raw: unknown;
  try {
    raw = JSON.parse(body);
  } catch {
    return text(400, "the body must be JSON");
  }
  const parsed = parseLibraryRecord(raw);
  if (!parsed.ok || parsed.record.slug !== slug) return text(400, "the agent is not valid");
  const result = mailbox.keepLibraryAgent(parsed.record);
  return result === "too-many" ? text(429, "forty agents are kept already") : text(200, "");
}

/**
 * The read-only shared address (`/l/<word>/index?project=<name>` and `/l/<word>/<agent>`). No key: the unlisted word is
 * the capability. Only shared agents are served, as plain text; every miss is the same plain "not found", so nothing
 * says whether a word, an agent or its sharing was the problem.
 */
async function sharedLibraryRoute(request: Request, url: URL, deps: RelayDeps): Promise<Response> {
  const response = await sharedLibraryAnswer(request, url, deps);
  // Plain text only, never cached or sniffed, and the address never travels on to another site.
  response.headers.set("x-content-type-options", "nosniff");
  response.headers.set("cache-control", "no-store");
  response.headers.set("referrer-policy", "no-referrer");
  return response;
}

async function sharedLibraryAnswer(request: Request, url: URL, deps: RelayDeps): Promise<Response> {
  const notFound = () => text(404, "not found");
  const match = /^\/l\/([0-9a-f]{32})\/([A-Za-z0-9-]{1,64})$/.exec(url.pathname);
  const word = deps.mailbox.knownLibraryAddress();
  if (request.method !== "GET" || match === null || word === undefined) return notFound();
  const [, given = "", name = ""] = match;
  if (!ADDRESS_WORD.test(given) || !(await keyMatches(given, word))) return notFound();
  const shared = deps.mailbox.sharedLibrary();
  if (name === "index") {
    const project = (url.searchParams.get("project") ?? "").slice(0, 60).toLowerCase();
    const lines = shared.map(
      (a) =>
        `${a.slug} | ${a.name} | v${String(a.version)} | ${a.short}` +
        (project !== "" && a.projects.some((p) => p.toLowerCase() === project) ? " | recommended" : ""),
    );
    return text(200, `${lines.join("\n")}\n`);
  }
  const agent = AGENT_SLUG.test(name) ? shared.find((a) => a.slug === name) : undefined;
  return agent === undefined ? notFound() : text(200, plainRulesText(agent));
}

/** A release request is about a kilobyte; the owner's answer is a word, a short reason and a link. */
const MAX_RELEASE_BODY_BYTES = 1_024;
const RELEASE_REQUEST_ID = /^[0-9a-f]{32}$/;
const RELEASE_LINK = /^https:\/\/github\.com\/[A-Za-z0-9._/-]{1,200}$/;
// Control characters (including line breaks) are not allowed in the one-line reason.
// eslint-disable-next-line no-control-regex
const CONTROL = /[\u0000-\u001f\u007f<>]/;

/**
 * Asking for a release (release-requests). `POST /release-requests` (cloud or computer key) only ever makes a waiting
 * request: it cannot open a card, approve or publish. `GET /release-requests?after=N` (read key) lists what changed
 * for the owner's office; `PUT /release-requests/<id>` (computer key only) writes back what became of it;
 * `GET /release-requests/<id>` (cloud or read key) tells the asker the status word, reason and link, and nothing the
 * caller sent.
 */
async function releaseRequestsRoute(
  request: Request,
  url: URL,
  key: string,
  deps: RelayDeps,
): Promise<Response> {
  const { mailbox } = deps;
  const id = /^\/release-requests\/([^/]+)$/.exec(url.pathname)?.[1];
  const idOk = id !== undefined && RELEASE_REQUEST_ID.test(id);

  if (url.pathname === "/release-requests" && request.method === "GET") {
    if (!(await keyMatches(key, deps.readKey))) return NOT_ALLOWED();
    const after = url.searchParams.get("after") ?? "";
    if (!CURSOR.test(after)) return text(400, "after: must be a whole number");
    return json(200, {
      requests: mailbox.releaseRequestsAfter(Number(after)).map(({ seq, id: rowId, status, record }) => ({
        seq,
        id: rowId,
        status,
        at: record.at,
        request: record.request,
      })),
    });
  }
  if (url.pathname === "/release-requests" && request.method === "POST") {
    if ((await senderOf(key, deps)) === undefined) return NOT_ALLOWED();
    const raw = await readJson(request, MAX_RELEASE_BODY_BYTES);
    if (raw instanceof Response) return raw;
    const parsed = parseReleaseRequest(raw);
    if (!parsed.ok) return json(400, { errors: parsed.errors.map((error) => error.reason) });
    const asked = mailbox.askRelease(parsed.request);
    return asked.result === "taken"
      ? json(202, { id: asked.id })
      : text(429, "five requests are waiting already");
  }
  if (id !== undefined && request.method === "GET") {
    const allowed = (await keyMatches(key, deps.writeKey)) || (await keyMatches(key, deps.readKey));
    if (!allowed) return NOT_ALLOWED();
    const row = idOk ? mailbox.releaseRequestStatus(id) : undefined;
    if (row === undefined) return text(404, "not found");
    return json(200, {
      status: row.status,
      ...(row.record.reason !== undefined ? { reason: row.record.reason } : {}),
      ...(row.record.link !== undefined ? { link: row.record.link } : {}),
    });
  }
  if (id !== undefined && request.method === "PUT") {
    if (!(await keyMatches(key, deps.computerKey))) return NOT_ALLOWED();
    const raw = await readJson(request, MAX_RELEASE_BODY_BYTES);
    if (raw instanceof Response) return raw;
    const { status, reason, link, ...rest } = (typeof raw === "object" && raw !== null ? raw : {}) as Record<
      string,
      unknown
    >;
    const word = RELEASE_REQUEST_STATUSES.find((one) => one === status);
    const valid =
      word !== undefined &&
      (OFFICE_RELEASE_STATUSES as readonly string[]).includes(word) &&
      Object.keys(rest).length === 0 &&
      (reason === undefined ||
        (typeof reason === "string" && reason.length > 0 && reason.length <= 140 && !CONTROL.test(reason))) &&
      (link === undefined || (typeof link === "string" && RELEASE_LINK.test(link)));
    if (!valid) return text(400, "the answer is not valid");
    if (!idOk) return text(404, "not found");
    const result = mailbox.answerReleaseRequest(id, word, {
      ...(reason !== undefined ? { reason: reason } : {}),
      ...(link !== undefined ? { link: link } : {}),
    });
    if (result === "saved") return text(200, "");
    return result === "not-found" ? text(404, "not found") : text(409, "that request has lapsed");
  }
  return text(404, "not found");
}

/** The body as JSON, or the plain refusal to send back (too big, not JSON). */
async function readJson(request: Request, maxBytes: number): Promise<unknown> {
  const body = await request.text();
  if (new TextEncoder().encode(body).length > maxBytes) return text(413, "too big");
  try {
    return JSON.parse(body) as unknown;
  } catch {
    return text(400, "the body must be JSON");
  }
}

/** A request to join is a name and a public key; an answer holds the sealed keys. */
const MAX_JOIN_BODY_BYTES = 2_048;
const JOIN_ID = /^[0-9a-f]{32}$/;
const KEY_TEXT = /^[A-Za-z0-9_-]{43}$/;
const SEALED = /^[A-Za-z0-9_-]{60,1200}$/;
// A short plain name; the same shape the core accepts. The two optional parts are bounded (no runaway matching).
// eslint-disable-next-line security/detect-unsafe-regex -- fixed small bounds on a 24-character name
const DEVICE_NAME = /^[A-Za-z0-9](?:[A-Za-z0-9 -]{0,22}[A-Za-z0-9])?$/;

/**
 * Joining an office with its code (join-with-office-code). `POST /join` (join key) makes a waiting request, never a
 * key. `GET /join/<id>` (join key) tells the asker its own answer: the sealed keys, which only its private key opens.
 * `GET /join?after=N` (read key) lists requests for the owner's office; `PUT /join/<id>` (computer key) is the owner's
 * answer. Nothing a caller sent is ever repeated in an answer.
 */
async function joinRoute(request: Request, url: URL, key: string, deps: RelayDeps): Promise<Response> {
  const { mailbox } = deps;
  const joinKey = deps.joinKey ?? "";
  const id = /^\/join\/([0-9a-f]{32})$/.exec(url.pathname)?.[1];

  if (url.pathname === "/join" && request.method === "GET") {
    if (!(await keyMatches(key, deps.readKey))) return NOT_ALLOWED();
    const after = url.searchParams.get("after") ?? "";
    if (!CURSOR.test(after)) return text(400, "after: must be a whole number");
    return json(200, {
      joins: mailbox.joinsAfter(Number(after)).map((row) => {
        const now = mailbox.joinStatus(row.id) ?? row;
        return {
          seq: row.seq,
          join: {
            id: row.id,
            name: row.record.name,
            publicKey: row.record.publicKey,
            status: now.status,
            at: row.record.at,
          },
        };
      }),
    });
  }
  if (url.pathname === "/join" && request.method === "POST") {
    if (!(await keyMatches(key, joinKey))) return NOT_ALLOWED();
    const body = await request.text();
    if (new TextEncoder().encode(body).length > MAX_JOIN_BODY_BYTES) return text(413, "too big");
    let raw: unknown;
    try {
      raw = JSON.parse(body);
    } catch {
      return text(400, "the body must be JSON");
    }
    const {
      id: asked,
      name,
      publicKey,
    } = (typeof raw === "object" && raw !== null ? raw : {}) as Record<string, unknown>;
    if (typeof asked !== "string" || !JOIN_ID.test(asked)) return text(400, "the request is not valid");
    if (typeof name !== "string" || !DEVICE_NAME.test(name)) return text(400, "the request is not valid");
    if (typeof publicKey !== "string" || !KEY_TEXT.test(publicKey))
      return text(400, "the request is not valid");
    const result = mailbox.knock(asked, name, publicKey);
    if (result === "taken") return text(202, "");
    return result === "known"
      ? text(409, "this request is known already")
      : text(429, "five requests are waiting already");
  }
  if (id !== undefined && request.method === "GET") {
    if (!(await keyMatches(key, joinKey))) return NOT_ALLOWED();
    const row = mailbox.joinStatus(id);
    if (row === undefined) return text(404, "not found");
    return json(200, {
      status: row.status,
      ...(row.record.sealed !== undefined ? { sealed: row.record.sealed } : {}),
    });
  }
  if (id !== undefined && request.method === "PUT") {
    if (!(await keyMatches(key, deps.computerKey))) return NOT_ALLOWED();
    const body = await request.text();
    if (new TextEncoder().encode(body).length > MAX_JOIN_BODY_BYTES) return text(413, "too big");
    let raw: unknown;
    try {
      raw = JSON.parse(body);
    } catch {
      return text(400, "the body must be JSON");
    }
    const { status, sealed } = (typeof raw === "object" && raw !== null ? raw : {}) as Record<
      string,
      unknown
    >;
    if (status === "approved" && typeof sealed === "string" && SEALED.test(sealed)) {
      return joinAnswer(mailbox.answerJoin(id, "approved", sealed));
    }
    if (status === "refused" && sealed === undefined) return joinAnswer(mailbox.answerJoin(id, "refused"));
    return text(400, "the answer is not valid");
  }
  return text(404, "not found");
}

const joinAnswer = (result: "saved" | "not-found" | "not-allowed"): Response =>
  result === "saved"
    ? text(200, "")
    : result === "not-found"
      ? text(404, "not found")
      : text(409, "that request was answered or has lapsed");

/** The cloud reporter is one file, a little over half a megabyte; this leaves room to grow. */
const MAX_REPORTER_BYTES = 1_500_000;

const sha256Hex = async (body: string): Promise<string> =>
  [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(body)))]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");

/**
 * The single-file cloud reporter, kept under its own checksum (one-teammate-per-thread). Your office's computer key
 * puts one in (the relay checks the file really has that checksum); anyone who names the checksum may read it, so a
 * cloud computer in any repository can fetch it during setup and check it against the checksum pinned in its line.
 */
async function reporterRoute(
  request: Request,
  hash: string,
  key: string,
  deps: RelayDeps,
): Promise<Response> {
  if (request.method === "PUT") {
    if (!(await keyMatches(key, deps.computerKey))) return NOT_ALLOWED();
    const body = await request.text();
    if (new TextEncoder().encode(body).length > MAX_REPORTER_BYTES) return text(413, "too big");
    // A checksum is not a secret, so an ordinary comparison is right here.
    // eslint-disable-next-line security/detect-possible-timing-attacks
    if ((await sha256Hex(body)) !== hash) return text(400, "the file does not have that checksum");
    deps.mailbox.keepReporter(hash, body);
    return text(201, "");
  }
  if (request.method === "GET") {
    // No key: the cloud computer's setup script runs before its environment's network secret is added to requests,
    // so a key could never arrive. The 64-digit checksum is the address, and the file holds no secret.
    const body = deps.mailbox.reporter(hash);
    return body === undefined ? text(404, "not found") : text(200, body);
  }
  return text(404, "not found");
}

async function senderOf(key: string, deps: RelayDeps): Promise<Sender | undefined> {
  if (await keyMatches(key, deps.writeKey)) return "cloud";
  if (await keyMatches(key, deps.computerKey)) return "computer";
  return undefined;
}

type Stamped =
  { readonly ok: true; readonly note: object } | { readonly ok: false; readonly errors: string[] };

/**
 * The same rules as the office, then the origin the key allows: the topic (your words) never travels; a cloud
 * note is always cloud work and cannot name a computer; a computer's note must name its computer and office,
 * and cannot claim to be cloud work (nor a cloud environment or start code). A computer may also share life:
 * your walks and its fun-token lines (continuous-office), rebuilt from the fields such a note may have. The cloud
 * never may, so a cloud session can neither move you nor put words in anyone's mouth.
 */
function stamp(raw: unknown, sender: Sender): Stamped {
  if (sender === "computer" && typeof raw === "object" && raw !== null && "kind" in raw) {
    const life = parseLifeNote(raw);
    return life === undefined
      ? { ok: false, errors: ["kind: is not a life note a computer may share"] }
      : { ok: true, note: life };
  }
  const parsed = parseAgentEvent(raw);
  if (!parsed.ok) return { ok: false, errors: parsed.errors.map((error) => error.reason) };
  const { topic: _topic, device, installId, runsIn, cloudEnv, startedFrom, threadId, ...note } = parsed.event;
  if (sender === "cloud") {
    const origin = {
      ...(cloudEnv !== undefined ? { cloudEnv } : {}),
      ...(startedFrom !== undefined ? { startedFrom } : {}),
      ...(threadId !== undefined ? { threadId } : {}),
    };
    return { ok: true, note: { ...note, ...origin, runsIn: "cloud" } };
  }
  if (device === undefined) return { ok: false, errors: ["device: is required from a computer"] };
  if (installId === undefined) return { ok: false, errors: ["installId: is required from a computer"] };
  const place: Partial<AgentEvent> = runsIn === undefined || runsIn === "cloud" ? {} : { runsIn };
  return { ok: true, note: { ...note, ...place, device, installId } };
}

async function takeNotes(request: Request, sender: Sender, mailbox: Mailbox): Promise<Response> {
  const body = await request.text();
  if (new TextEncoder().encode(body).length > MAX_BODY_BYTES) return text(413, "too big");
  let raw: unknown;
  try {
    raw = JSON.parse(body);
  } catch {
    return text(400, "the note must be JSON");
  }
  if (sender === "computer") {
    if (!Array.isArray(raw) || raw.length === 0 || raw.length > MAX_BATCH)
      return text(400, `a computer sends a list of 1 to ${String(MAX_BATCH)} notes`);
  } else if (Array.isArray(raw)) {
    return text(400, "the cloud sends one note at a time");
  }

  const stamped = (Array.isArray(raw) ? raw : [raw]).map((one) => stamp(one, sender));
  const errors = stamped.flatMap((one) => (one.ok ? [] : one.errors));
  if (errors.length > 0) return json(400, { errors });
  const notes = stamped.flatMap((one) => (one.ok ? [one.note] : []));
  return mailbox.add(...notes) === "added" ? text(202, "") : text(429, "too fast");
}
