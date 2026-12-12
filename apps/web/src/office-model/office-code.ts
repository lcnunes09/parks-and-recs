import { isDeviceName } from "@parks-and-recs/core";

/**
 * What the window knows about the office code (join-with-office-code). The code itself is never part of this:
 * it reaches the page only when you press Show or Copy, and is never kept in the store.
 */
export interface OfficeCodeView {
  /** no-relay: this office does not share. no-code: it shares but has no code. ready: it has a code. */
  readonly state: "no-relay" | "no-code" | "ready";
  /** "Ask me before a computer joins" is on. */
  readonly approval: boolean;
  /** Computers that asked to join and wait for your answer. */
  readonly waiting: readonly { readonly id: string; readonly name: string; readonly at: number }[];
  /** Computers that joined without asking (approval was off), newest last. */
  readonly joined: readonly { readonly name: string; readonly at: number }[];
}

export const NO_OFFICE_CODE: OfficeCodeView = { state: "no-relay", approval: true, waiting: [], joined: [] };

/** The answer to a "Make a new code" or "Change the keys" press. */
export interface CodeResult {
  readonly what: "new" | "change-keys";
  readonly ok: boolean;
  readonly why?: string;
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null;

/** Reads the office's view with a strict shape check; anything else is dropped, never trusted. */
export function parseOfficeCodeView(value: unknown): OfficeCodeView | undefined {
  if (!isObject(value)) return undefined;
  const { state, approval, waiting, joined } = value;
  if (state !== "no-relay" && state !== "no-code" && state !== "ready") return undefined;
  if (typeof approval !== "boolean" || !Array.isArray(waiting) || !Array.isArray(joined)) return undefined;
  const named = (v: unknown): v is { name: string; at: number } =>
    isObject(v) && typeof v.name === "string" && isDeviceName(v.name) && Number.isFinite(v.at);
  return {
    state,
    approval,
    waiting: waiting
      .filter(named)
      .filter((w) => typeof (w as { id?: unknown }).id === "string")
      .slice(0, 5)
      .map((w) => ({ id: (w as unknown as { id: string }).id, name: w.name, at: w.at })),
    joined: joined
      .filter(named)
      .slice(-5)
      .map((j) => ({ name: j.name, at: j.at })),
  };
}

export function parseCodeResult(message: Record<string, unknown>): CodeResult | undefined {
  if ((message.what !== "new" && message.what !== "change-keys") || typeof message.ok !== "boolean")
    return undefined;
  return {
    what: message.what,
    ok: message.ok,
    ...(typeof message.why === "string" ? { why: message.why.slice(0, 200) } : {}),
  };
}

/** "Asked 3 minutes ago", for a request. */
export function askedWords(at: number, now: number): string {
  const minutes = Math.max(0, Math.floor((now - at) / 60_000));
  if (minutes < 1) return "Asked just now";
  if (minutes === 1) return "Asked 1 minute ago";
  if (minutes < 60) return `Asked ${String(minutes)} minutes ago`;
  const hours = Math.floor(minutes / 60);
  return hours === 1 ? "Asked 1 hour ago" : `Asked ${String(hours)} hours ago`;
}
