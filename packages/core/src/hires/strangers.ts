/** Notes from a name nobody introduced are held aside for this long, then forgotten. */
export const STRANGER_HOLD_MS = 24 * 3_600_000;

/** A flood of unknown names or notes can never grow the hold without end. */
export const STRANGER_LIMITS = { names: 20, notesEach: 50 } as const;

/**
 * Where notes from unknown agents wait (new-agents-join-office, "Strangers are held, not drawn"). Nothing here
 * reaches the team: the owner is asked once per name, and if she hires it the held notes join its history.
 * Generic over the note so the hold stays free of any storage or event shape.
 */
export class StrangerHold<Note extends { readonly agentId: string }> {
  private readonly held = new Map<string, { at: number; notes: Note[] }>();
  private readonly ignored = new Set<string>();

  hold(note: Note, nowMs: number): void {
    this.expire(nowMs);
    if (this.ignored.has(note.agentId)) return;
    const existing = this.held.get(note.agentId);
    if (existing === undefined) {
      if (this.held.size >= STRANGER_LIMITS.names) return;
      this.held.set(note.agentId, { at: nowMs, notes: [note] });
      return;
    }
    if (existing.notes.length < STRANGER_LIMITS.notesEach) existing.notes.push(note);
  }

  /** The names waiting to be asked about, oldest first. */
  names(nowMs: number): string[] {
    this.expire(nowMs);
    return [...this.held.entries()].sort(([, a], [, b]) => a.at - b.at).map(([name]) => name);
  }

  /** Hands the held notes over (once), so they can join the history of a hire. */
  take(agentId: string, nowMs: number): Note[] {
    this.expire(nowMs);
    const found = this.held.get(agentId);
    this.held.delete(agentId);
    return found?.notes ?? [];
  }

  /** The owner said ignore: forget what is held and do not ask about this name again. */
  ignore(agentId: string): void {
    this.held.delete(agentId);
    this.ignored.add(agentId);
  }

  private expire(nowMs: number): void {
    for (const [name, entry] of this.held) if (nowMs - entry.at > STRANGER_HOLD_MS) this.held.delete(name);
  }
}
