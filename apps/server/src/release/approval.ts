import { createHash } from "node:crypto";

/** What the owner approved. Exactly these four, so a changed version, commit or note text is a new question. */
export interface ReleaseDetails {
  readonly repo: string;
  readonly version: string;
  readonly sha: string;
  readonly notes: string;
}

export interface ApprovalRecord {
  readonly repo: string;
  readonly version: string;
  readonly sha: string;
  readonly notesHash: string;
  readonly approvedBy: "owner";
  readonly via: "card" | "thread";
  readonly at: number;
}

export const notesHash = (notes: string): string => createHash("sha256").update(notes, "utf8").digest("hex");

const ONE_HOUR = 60 * 60 * 1000;

/** Who sent a thread message, as the harness labels it. Only a person speaking for themselves is "principal". */
export interface ThreadSpeaker {
  readonly trust: string;
  readonly author: string;
}

/**
 * The owner's approvals, in memory only (a restart forgets them, which fails closed). A record is written by two
 * doors only: the press on the card (the server's authenticated route calls `approveFromCard`) and the owner's own
 * thread request (`approveFromThread`, refused for anyone else). Taking a record uses it up.
 */
export class ApprovalLedger {
  readonly #now: () => number;
  readonly #records: ApprovalRecord[] = [];

  constructor(now: () => number) {
    this.#now = now;
  }

  approveFromCard(details: ReleaseDetails): void {
    this.#add(details, "card");
  }

  approveFromThread(speaker: ThreadSpeaker, details: ReleaseDetails): boolean {
    if (speaker.trust !== "principal") return false;
    this.#add(details, "thread");
    return true;
  }

  /** Uses up the matching record, if there is one that is still fresh. */
  takeRecord(details: ReleaseDetails): ApprovalRecord | undefined {
    const hash = notesHash(details.notes);
    const index = this.#records.findIndex(
      (r) =>
        r.repo === details.repo &&
        r.version === details.version &&
        r.sha === details.sha &&
        r.notesHash === hash &&
        this.#now() - r.at < ONE_HOUR,
    );
    if (index === -1) return undefined;
    return this.#records.splice(index, 1)[0];
  }

  take(details: ReleaseDetails): boolean {
    return this.takeRecord(details) !== undefined;
  }

  records(): readonly ApprovalRecord[] {
    return [...this.#records];
  }

  #add(details: ReleaseDetails, via: "card" | "thread"): void {
    this.#records.push({
      repo: details.repo,
      version: details.version,
      sha: details.sha,
      notesHash: notesHash(details.notes),
      approvedBy: "owner",
      via,
      at: this.#now(),
    });
  }
}
