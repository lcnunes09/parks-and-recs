import { isDeviceName } from "@parks-and-recs/core";
import { sealKeys, type WorkingKeys } from "./seal.ts";

/** A request waits this long for an answer, then ends (the relay lets it lapse at the same time). */
export const JOIN_LAPSE_MS = 24 * 3_600_000;
/** Ask the relay for new requests this often (a request shows within about a minute), and rarely with a line open. */
export const JOINS_POLL_MS = 60_000;

const ID = /^[0-9a-f]{32}$/;
const KEY = /^[A-Za-z0-9_-]{43}$/;

export interface JoinDeskDeps {
  readonly now: () => number;
  /** The read and computer keys of this office, or undefined when it has none (then nobody can be let in). */
  readonly keys: () => WorkingKeys | undefined;
  readonly fetchJoins: (after: number) => Promise<unknown>;
  /** The owner's answer, to the relay (the computer key). Rejects when the relay cannot be reached. */
  readonly answer: (
    id: string,
    body: { status: "approved"; sealed: string } | { status: "refused" },
  ) => Promise<void>;
  /** "Ask me before a computer joins": kept between runs. Starts on. */
  readonly approval: { isOn: () => boolean; set: (on: boolean) => void };
  /** Windows read the list again. */
  readonly changed: () => void;
}

interface Request {
  readonly id: string;
  readonly name: string;
  readonly publicKey: string;
  readonly at: number;
}

/** What the office's windows read. Nothing here is a key, a code or sealed text. */
export interface JoinsView {
  readonly approval: boolean;
  readonly waiting: readonly { readonly id: string; readonly name: string; readonly at: number }[];
  /** Computers that joined without being asked (approval off), newest first, for one quiet information line. */
  readonly joined: readonly { readonly name: string; readonly at: number }[];
}

export type JoinAnswer = "ok" | "not-found" | "no-keys" | "relay-failed";

/**
 * The owner's side of joining (join-with-office-code). The relay is not trusted: every request is checked again here.
 * A request is only ever answered by the owner's press (or, with approval off, by the owner's own earlier choice),
 * and without the working keys the office answers nothing (fail closed).
 */
export class JoinDesk {
  private readonly deps: JoinDeskDeps;
  private readonly waiting = new Map<string, Request>();
  private readonly joined: { name: string; at: number }[] = [];
  private cursor = 0;

  constructor(deps: JoinDeskDeps) {
    this.deps = deps;
  }

  view(): JoinsView {
    const now = this.deps.now();
    return {
      approval: this.deps.approval.isOn(),
      waiting: [...this.waiting.values()]
        .filter((request) => now - request.at < JOIN_LAPSE_MS)
        .sort((a, b) => a.at - b.at)
        .map(({ id, name, at }) => ({ id, name, at })),
      joined: [...this.joined].reverse().slice(0, 5),
    };
  }

  setApproval(on: boolean): void {
    this.deps.approval.set(on);
    this.deps.changed();
  }

  /** One ask to the relay. Resolves to how long to wait before the next, in milliseconds. */
  async pollOnce(): Promise<number> {
    let page: unknown;
    try {
      page = await this.deps.fetchJoins(this.cursor);
    } catch {
      return JOINS_POLL_MS * 2;
    }
    const entries = (
      typeof page === "object" && page !== null && "joins" in page && Array.isArray(page.joins)
        ? page.joins
        : []
    ) as unknown[];
    let changed = false;
    for (const entry of entries) {
      const seq = (entry as { seq?: unknown }).seq;
      if (typeof seq === "number" && Number.isSafeInteger(seq)) this.cursor = Math.max(this.cursor, seq);
      const request = readRequest(entry);
      if (request === undefined) continue;
      if (request.status !== "waiting") {
        changed = this.waiting.delete(request.id) || changed;
        continue;
      }
      if (this.deps.now() - request.at >= JOIN_LAPSE_MS || this.waiting.has(request.id)) continue;
      this.waiting.set(request.id, request);
      changed = true;
      if (!this.deps.approval.isOn()) {
        if ((await this.approve(request.id)) === "ok")
          this.joined.push({ name: request.name, at: this.deps.now() });
      }
    }
    if (changed) this.deps.changed();
    return JOINS_POLL_MS;
  }

  async approve(id: string): Promise<JoinAnswer> {
    const request = this.open(id);
    if (request === undefined) return "not-found";
    const keys = this.deps.keys();
    if (keys === undefined) return "no-keys";
    try {
      await this.deps.answer(id, { status: "approved", sealed: sealKeys(keys, request.publicKey) });
    } catch {
      return "relay-failed";
    }
    this.waiting.delete(id);
    this.deps.changed();
    return "ok";
  }

  async refuse(id: string): Promise<JoinAnswer> {
    if (this.open(id) === undefined) return "not-found";
    try {
      await this.deps.answer(id, { status: "refused" });
    } catch {
      return "relay-failed";
    }
    this.waiting.delete(id);
    this.deps.changed();
    return "ok";
  }

  private open(id: string): Request | undefined {
    const request = this.waiting.get(id);
    return request !== undefined && this.deps.now() - request.at < JOIN_LAPSE_MS ? request : undefined;
  }
}

/** One entry of the relay's list, checked as strictly as the relay checks a knock. */
function readRequest(entry: unknown): (Request & { status: string }) | undefined {
  const join = (entry as { join?: unknown } | null)?.join;
  if (typeof join !== "object" || join === null) return undefined;
  const fields = join as Record<string, unknown>;
  const { id, name, publicKey, status, at } = fields;
  if (typeof id !== "string" || !ID.test(id)) return undefined;
  if (typeof name !== "string" || !isDeviceName(name)) return undefined;
  if (typeof publicKey !== "string" || !KEY.test(publicKey)) return undefined;
  if (typeof status !== "string" || typeof at !== "number" || !Number.isFinite(at)) return undefined;
  return { id, name, publicKey, status, at };
}
