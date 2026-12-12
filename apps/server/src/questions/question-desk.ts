import type { AgentEvent, QuestionAsk } from "@parks-and-recs/core";

/** The two answers Claude Code accepts from a PermissionRequest hook. */
export type Behavior = "allow" | "deny";

/** What the page needs to show an open question in Needs you: never stored, logged or relayed. */
export interface QuestionView {
  readonly id: string;
  readonly agentId: string;
  /** The thread that asked: an agent can run several, and an answer must reach only the one that asked. */
  readonly sessionId: string;
  readonly tool: string;
  /** The command or file the agent wants to use, cut to 300 characters and checked for secrets by the hook. */
  readonly preview: string;
}

/** How a wait ended: an answer, still open (try again), or closed for good (fall back to Claude Code). */
export type WaitOutcome = Behavior | "open" | "closed";

interface Open extends QuestionView {
  readonly expiresAt: number;
  answer?: Behavior;
}

export interface QuestionDeskDeps {
  /** A new unguessable id (128 bits). */
  readonly newId: () => string;
  readonly now: () => number;
  /** How long a question stays open; Claude Code gives the hook 10 minutes. */
  readonly ttlMs?: number;
}

/** Notes that show a session moved on, so its question was answered in Claude Code (or no longer matters). */
const MOVED_ON: ReadonlySet<AgentEvent["type"]> = new Set([
  "tool_finished",
  "prompt_received",
  "reply_ready",
  "session_finished",
]);

const TEN_MINUTES = 10 * 60 * 1000;

/**
 * The approvals waiting for an answer from the office. In memory only: a restart forgets every question, and each
 * waiting hook then falls back to Claude Code's own prompt (fail closed). An answer is taken once, only for an open
 * question; everything else is ignored.
 */
export class QuestionDesk {
  readonly #deps: QuestionDeskDeps;
  readonly #ttlMs: number;
  readonly #open = new Map<string, Open>();
  readonly #listeners = new Set<(questions: readonly QuestionView[]) => void>();
  readonly #waiters = new Map<string, Set<() => void>>();

  constructor(deps: QuestionDeskDeps) {
    this.#deps = deps;
    this.#ttlMs = deps.ttlMs ?? TEN_MINUTES;
  }

  /** Opens a question. A session asks one thing at a time, so its earlier question closes. */
  open(ask: QuestionAsk): QuestionView {
    for (const question of [...this.#open.values()]) {
      if (question.agentId === ask.agentId && question.sessionId === ask.sessionId) this.#close(question.id);
    }
    const view: QuestionView = {
      id: this.#deps.newId(),
      agentId: ask.agentId,
      sessionId: ask.sessionId,
      tool: ask.tool,
      preview: ask.preview,
    };
    this.#open.set(view.id, { ...view, expiresAt: this.#deps.now() + this.#ttlMs });
    this.#changed();
    return view;
  }

  /** Your press of Approve or Deny. True only when the question was open and had no answer yet. */
  answer(id: string, behavior: Behavior): boolean {
    this.#expire();
    const question = this.#open.get(id);
    if (question === undefined || question.answer !== undefined) return false;
    question.answer = behavior;
    this.#wake(id);
    // The buttons go from every window at once.
    this.#changed();
    return true;
  }

  /**
   * Waits up to `ms` for the answer. The answer is handed over once; the question then closes. An unknown,
   * expired or closed question is "closed", so the hook stops asking and Claude Code asks you instead.
   */
  async wait(id: string, ms: number): Promise<WaitOutcome> {
    const now = this.#take(id);
    if (now !== "open") return now;
    await new Promise<void>((resolve) => {
      const done = () => {
        clearTimeout(timer);
        this.#waiters.get(id)?.delete(done);
        resolve();
      };
      const timer = setTimeout(done, ms);
      const waiting = this.#waiters.get(id) ?? new Set();
      waiting.add(done);
      this.#waiters.set(id, waiting);
    });
    return this.#take(id);
  }

  /** A later note from the same session: the question was answered in Claude Code, so the buttons go. */
  noteSeen(event: Pick<AgentEvent, "type" | "agentId" | "sessionId">): void {
    if (!MOVED_ON.has(event.type)) return;
    for (const question of [...this.#open.values()]) {
      if (question.agentId === event.agentId && question.sessionId === event.sessionId)
        this.#close(question.id);
    }
  }

  /** The open questions, oldest first, for a window's first picture. */
  questions(): QuestionView[] {
    this.#expire();
    return [...this.#open.values()]
      .filter((question) => question.answer === undefined)
      .map(({ id, agentId, sessionId, tool, preview }) => ({ id, agentId, sessionId, tool, preview }));
  }

  /** Tells `listener` the open questions after every change; returns how to stop. */
  subscribe(listener: (questions: readonly QuestionView[]) => void): () => void {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  }

  #take(id: string): WaitOutcome {
    this.#expire();
    const question = this.#open.get(id);
    if (question === undefined) return "closed";
    if (question.answer === undefined) return "open";
    this.#close(id);
    return question.answer;
  }

  #expire(): void {
    const now = this.#deps.now();
    for (const question of [...this.#open.values()]) if (question.expiresAt <= now) this.#close(question.id);
  }

  #close(id: string): void {
    if (!this.#open.delete(id)) return;
    this.#wake(id);
    this.#changed();
  }

  #wake(id: string): void {
    for (const done of [...(this.#waiters.get(id) ?? [])]) done();
    this.#waiters.delete(id);
  }

  #changed(): void {
    const questions = this.questions();
    for (const listener of this.#listeners) listener(questions);
  }
}
