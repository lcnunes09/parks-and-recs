import { z } from "zod";
import { oneLine } from "../hires/introduction.ts";
import { ROLE_KEYS } from "../work/thread-role.ts";

/** "owner/name" with plain GitHub characters only, so a request can never smuggle a path into a call. */
export const RELEASE_REPO = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})\/[A-Za-z0-9._-]{1,100}$/;
/** A plain version, such as v1.4.0. No pre-release suffix in the first build. */
export const RELEASE_VERSION = /^v\d{1,4}\.\d{1,4}\.\d{1,4}$/;
const SESSION_ID = /^[A-Za-z0-9._:-]{1,128}$/;

/** A request is at most about a kilobyte, so it can never be a way to carry a document. */
export const MAX_RELEASE_REQUEST_BYTES = 1024;

/** The limits the relay and the office share: how many wait, and how long a request lives. */
export const RELEASE_REQUEST_LIMITS = {
  waiting: 5,
  lapseMs: 24 * 60 * 60 * 1_000,
  /** The same version the owner answered Not now is not asked again for this long. */
  notNowMs: 24 * 60 * 60 * 1_000,
  /** The held list keeps this many; the oldest is dropped (with a count). */
  held: 20,
} as const;

/** What the asker may read back, a closed list of words. */
export const RELEASE_REQUEST_STATUSES = [
  "waiting",
  "card-open",
  "released",
  "not-now",
  "held",
  "dismissed",
  "stopped",
  "expired",
  "refused",
  "replaced",
  "superseded",
  "already-published",
  /** A project that was not connected finished connecting, and its request went on to a card. */
  "accepted",
] as const;
export type ReleaseRequestStatus = (typeof RELEASE_REQUEST_STATUSES)[number];

// Plain z.object drops fields it does not know; `.strict()` below refuses them instead, so nothing extra is kept.
const requestSchema = z
  .object({
    repo: z.string().regex(RELEASE_REPO),
    version: z.string().regex(RELEASE_VERSION).optional(),
    sessionId: z.string().regex(SESSION_ID),
    role: z.enum(ROLE_KEYS),
    line: oneLine(140).optional(),
  })
  .strict();

export type ReleaseRequest = z.infer<typeof requestSchema>;

export interface ReleaseRequestError {
  /** The field that failed, such as "version". Empty when the whole input is wrong. */
  readonly field: string;
  /** Fixed words only: never the submitted value. */
  readonly reason: string;
}

export type ReleaseRequestResult =
  | { readonly ok: true; readonly request: ReleaseRequest }
  | { readonly ok: false; readonly errors: readonly ReleaseRequestError[] };

/**
 * The one door for a release request (untrusted input), used by the relay and again by the office, because the relay
 * is not trusted by the office. Refuses anything beyond the allowed fields; errors name fields, never values.
 */
export function parseReleaseRequest(raw: unknown): ReleaseRequestResult {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw))
    return { ok: false, errors: [{ field: "", reason: "the request must be a JSON object" }] };
  if (JSON.stringify(raw).length > MAX_RELEASE_REQUEST_BYTES)
    return { ok: false, errors: [{ field: "", reason: "the request is too long" }] };
  const result = requestSchema.safeParse(raw);
  if (result.success) return { ok: true, request: result.data };
  return {
    ok: false,
    errors: result.error.issues.map((issue) => {
      const field = issue.path.map(String).join(".");
      return { field, reason: field === "" ? "the request is not valid" : `${field} is not valid` };
    }),
  };
}
