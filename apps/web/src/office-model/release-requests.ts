import { ROLE_NAMES } from "@parks-and-recs/core";
import type { ReleasesView } from "./releases.ts";

/**
 * The words for a release asked for through the relay (release-requests). Pure and plain: the office only reports a
 * match with what a thread claimed, so nothing here says verified, trusted or suspicious.
 */

/** Why a request was held, as one of three codes the office sends. */
export type HeldReason =
  | { readonly code: "never-heard" }
  | { readonly code: "role-differs"; readonly reported?: string }
  | { readonly code: "project-differs" };

/** One request in the "Asked, not recognised" list. */
export interface HeldRequest {
  readonly id: string;
  readonly repo: string;
  readonly version?: string;
  /** The session id the request claims to come from. */
  readonly thread: string;
  /** The role it claims, as the thread wrote it ("release keeper"). */
  readonly role: string;
  readonly at: number;
  readonly reason: HeldReason;
  /** What the thread wrote about itself. Unchecked. */
  readonly line?: string;
}

/** Who asked for a card that came through the relay. Left out on a card opened on this computer. */
export interface AskedBy {
  readonly thread: string;
  readonly role: string;
  /** When the thread asked, in milliseconds since the epoch. */
  readonly at: number;
  /** When this office picked it up. */
  readonly pickedUpAt: number;
  /** False for a card opened anyway for an asker the office did not recognise. */
  readonly recognised: boolean;
  readonly threadLink?: string;
  readonly version?: string;
  /** What the thread wrote about itself. Unchecked. */
  readonly line?: string;
}

const MIN = 60_000;
const DAY = 24 * 60 * MIN;
const clock = (at: number): string =>
  new Date(at).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
const startOfDay = (at: number): number => {
  const day = new Date(at);
  day.setHours(0, 0, 0, 0);
  return day.getTime();
};

/** "Today 10:41 AM", "Yesterday 9:12 AM", then the weekday and time, then the date. Your local time. */
export function askedWhen(at: number, now: number): string {
  const days = Math.round((startOfDay(now) - startOfDay(at)) / DAY);
  if (days <= 0) return `Today ${clock(at)}`;
  if (days === 1) return `Yesterday ${clock(at)}`;
  const day =
    days < 7
      ? new Date(at).toLocaleDateString(undefined, { weekday: "short" })
      : new Date(at).toLocaleDateString(undefined, { month: "short", day: "numeric" });
  return `${day} ${clock(at)}`;
}

/** The short form for a row: just the time for today ("10:41 AM"), else the day and time. */
export function askedShort(at: number, now: number): string {
  const when = askedWhen(at, now);
  return when.startsWith("Today ") ? when.slice("Today ".length) : when;
}

/** How long a request waited for the owner's computer, after five minutes: minutes, then hours. */
export function waitedWords(askedAt: number, pickedUpAt: number): string | undefined {
  const waited = pickedUpAt - askedAt;
  if (waited <= 5 * MIN) return undefined;
  const text =
    waited < 60 * MIN
      ? `${String(Math.floor(waited / MIN))} min`
      : `${String(Math.floor(waited / (60 * MIN)))} h`;
  return `Waited ${text} for your computer`;
}

/** "Asked for v0.17.0", or "Asked for any version", then how long it waited when that is worth saying. */
export function askedLineWords(version: string | undefined, waited: string | undefined): string {
  const asked = version === undefined ? "Asked for any version" : `Asked for ${version}`;
  return waited === undefined ? asked : `${asked} · ${waited}`;
}

/** The first six characters of a thread id, enough to match it with what the agent said. */
export const shortThreadId = (id: string): string => id.slice(0, 6);

/** The title of a held row. */
export const heldTitle = (version: string | undefined): string =>
  version === undefined ? "Release, any version" : `Release ${version}`;

const KEEPER = ROLE_NAMES.get("release-keeper") ?? "Release keeper";

/** One plain sentence for each of the three reasons. A role the office does not know is not repeated. */
export function heldReasonWords(reason: HeldReason): string {
  if (reason.code === "never-heard") return "Your office has never heard from a thread with this id.";
  if (reason.code === "project-differs") return "This thread reported in another project.";
  const reported = reason.reported === undefined ? undefined : ROLE_NAMES.get(reason.reported);
  return reported === undefined
    ? `This thread did not report as ${KEEPER}.`
    : `This thread reported as ${reported}, not ${KEEPER}.`;
}

/** A quiet line in the board's history for a request that never became a card. */
export interface RequestLine {
  readonly at: number;
  readonly kind: "expired" | "dismissed";
  readonly repo: string;
  readonly version?: string;
  /** When the thread asked. */
  readonly askedAt?: number;
  /** What the request claimed ("claimed Release keeper · thread 7f3a91"), for a dismissed one. */
  readonly claim?: string;
}

/** The expired and dismissed requests in the history, newest first. */
export function requestHistoryLines(view: ReleasesView): readonly RequestLine[] {
  const lines: RequestLine[] = [];
  for (const row of view.history) {
    if (row.action !== "request" || (row.result !== "expired" && row.result !== "dismissed")) continue;
    if (typeof row.at !== "number" || typeof row.repo !== "string") continue;
    lines.push({
      at: row.at,
      kind: row.result,
      repo: row.repo.slice(0, 140),
      ...(typeof row.version === "string" ? { version: row.version.slice(0, 40) } : {}),
      ...(typeof row.askedAt === "number" ? { askedAt: row.askedAt } : {}),
      ...(row.result === "dismissed" && typeof row.reason === "string"
        ? { claim: row.reason.slice(0, 140) }
        : {}),
    });
  }
  return lines.sort((a, b) => b.at - a.at);
}
