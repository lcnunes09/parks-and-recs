import { RELEASE_REQUEST_LIMITS, ROLE_TAGS, type ReleaseRequest } from "@parks-and-recs/core";
import { refusalWords, type MissingPiece } from "./connection-pieces.ts";

/** What the office has heard from a thread (never what it said): enough to compare with a request's claim. */
export interface KnownThread {
  readonly project: string;
  /** The role the thread reported, as a teammate id such as "release-keeper". */
  readonly role?: string;
  /** The address of the thread (a cloud thread's id), so the card can link to it. */
  readonly threadId?: string;
  /** When the office last heard from it, in milliseconds since the epoch. */
  readonly lastEventAt: number;
}

export interface AskFacts {
  readonly request: ReleaseRequest;
  /** When the relay took the request, in milliseconds since the epoch. */
  readonly askedAt: number;
  readonly now: number;
  /** Whether Rosa may release this project. */
  readonly connected: (repo: string) => boolean;
  /**
   * The first piece of the connection that is missing, when the office looked (connection-pieces). Left out, an
   * unlisted project reads as "not connected yet" and a listed one as connected.
   */
  readonly missingPiece?: (repo: string) => MissingPiece | undefined;
  /** What the office heard from the thread named in the request, or nothing. */
  readonly thread: (sessionId: string) => KnownThread | undefined;
  /** Whether the owner said Not now to this version of this project in the last day. */
  readonly notNow: (repo: string, version: string) => boolean;
  /** The id of the card already open for the project, if any. */
  readonly openCard: (repo: string) => string | undefined;
  /** The version on that open card. Left out, any open card answers the request. */
  readonly openCardVersion?: (repo: string) => string | undefined;
  /** Whether this version is already out in this project (release-board-cleanup). Left out, nothing is. */
  readonly settled?: (repo: string, version: string) => boolean;
}

/**
 * Why a request is held, as a code the window words itself (three reasons only, so nothing a thread wrote can
 * reach the screen as a reason). `reported` is the role the thread really reported, when it reported one.
 */
export type HeldReason =
  | { readonly code: "never-heard" }
  | { readonly code: "role-differs"; readonly reported?: string }
  | { readonly code: "project-differs" };

export type AskOutcome =
  | { readonly kind: "open" }
  | { readonly kind: "expired" }
  | { readonly kind: "refused"; readonly reason: string; readonly missing?: MissingPiece }
  | { readonly kind: "held"; readonly reason: HeldReason }
  | { readonly kind: "not-now"; readonly reason: string }
  | { readonly kind: "already-open"; readonly entryId: string }
  | { readonly kind: "already-published" };

/** Only the Release keeper may ask by itself; every other asker is held for the owner to look at. */
const ASKER_ROLE = "release-keeper";

const heldBecause = (reason: HeldReason): AskOutcome => ({ kind: "held", reason });

/**
 * The checks on a request, in order (each is a small step, so a new rule is one more step). The relay is not
 * trusted: the office runs these itself. "Known thread" is a filter against noise, not proof: the cloud key is
 * shared by every cloud thread, so the real guard is that only the owner's press publishes.
 */
export function decideAsk(facts: AskFacts): AskOutcome {
  const steps: ((facts: AskFacts) => AskOutcome | undefined)[] = [
    expiry,
    connectedProject,
    alreadyPublished,
    knownThread,
    declinedVersion,
    existingCard,
  ];
  for (const step of steps) {
    const outcome = step(facts);
    if (outcome !== undefined) return outcome;
  }
  return { kind: "open" };
}

/**
 * Whether the thread that asked is one the office knows, in the right project and role. The connect step (which adds a
 * project to the list and makes its rule) runs only for such a request, so noise from an unknown thread changes nothing.
 */
export function recognisedAsker(facts: Pick<AskFacts, "request" | "thread" | "now">): boolean {
  return knownThread(facts) === undefined;
}

function expiry({ askedAt, now }: AskFacts): AskOutcome | undefined {
  return now - askedAt > RELEASE_REQUEST_LIMITS.lapseMs ? { kind: "expired" } : undefined;
}

function connectedProject({ request, connected, missingPiece }: AskFacts): AskOutcome | undefined {
  const missing = missingPiece?.(request.repo) ?? (connected(request.repo) ? undefined : "not-connected");
  return missing === undefined ? undefined : { kind: "refused", missing, reason: refusalWords(missing) };
}

function alreadyPublished({ request, settled }: AskFacts): AskOutcome | undefined {
  if (request.version === undefined || settled === undefined || !settled(request.repo, request.version))
    return undefined;
  return { kind: "already-published" };
}

function knownThread({
  request,
  thread,
  now,
}: Pick<AskFacts, "request" | "thread" | "now">): AskOutcome | undefined {
  const seen = thread(request.sessionId);
  if (seen === undefined || now - seen.lastEventAt > RELEASE_REQUEST_LIMITS.lapseMs)
    return heldBecause({ code: "never-heard" });
  const project = request.repo.split("/")[1] ?? "";
  if (seen.project.toLowerCase() !== project.toLowerCase()) return heldBecause({ code: "project-differs" });
  const reported = seen.role === undefined ? {} : { reported: seen.role };
  if (ROLE_TAGS.get(request.role)?.skill !== ASKER_ROLE || seen.role !== ASKER_ROLE)
    return heldBecause({ code: "role-differs", ...reported });
  return undefined;
}

function declinedVersion({ request, notNow }: AskFacts): AskOutcome | undefined {
  if (request.version === undefined || !notNow(request.repo, request.version)) return undefined;
  return { kind: "not-now", reason: "the owner said not now to this version" };
}

function existingCard({ request, openCard, openCardVersion }: AskFacts): AskOutcome | undefined {
  const entryId = openCard(request.repo);
  // A different version is not a resend: it opens a new card, which replaces the older one.
  const open = openCardVersion?.(request.repo);
  if (
    entryId !== undefined &&
    request.version !== undefined &&
    open !== undefined &&
    open !== request.version
  )
    return undefined;
  return entryId === undefined ? undefined : { kind: "already-open", entryId };
}
