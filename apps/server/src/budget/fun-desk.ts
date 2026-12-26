import {
  BANTER_LINES,
  INVITE_LINE,
  LIMITS,
  REFLECTION_CHARS,
  banterPrompt,
  dayPartAt,
  invitePrompt,
  checkLines,
  funCharge,
  localDay,
  reflectionFacts,
  reflectionPrompt,
  room,
  speechPrompt,
  type StarFacts,
  split,
  usedTokens,
  type Charge,
  type LineLimits,
  type Persona,
  type Prompt,
  type SaidLine,
  type Spent,
  type Usage,
} from "@parks-and-recs/core";
import type { SpendLedger, SpendRow } from "./spend-ledger.ts";

/** What the model sent back: the parsed `lines` (unchecked), what it used, and whether it finished normally. */
export interface WriterAnswer {
  readonly lines: unknown;
  readonly usage: Usage;
  /** False when the answer was cut off or refused; it is charged but never said. */
  readonly complete: boolean;
  /** True when the answer came from the model on this computer: it costs nothing and moves no purse. */
  readonly free?: boolean;
}

/** Who writes the next line: the paid model, the model on this computer, or nobody (written lines). */
export type Route = "paid" | "local" | "none";

export interface WriteOptions {
  /** Whether the paid purses have room for this call. A writer must not use the paid model without it. */
  readonly paidRoom: boolean;
}

/**
 * The one thing that talks to the model (see `anthropic-writer.ts`). Throws when the call fails. A writer that
 * chooses between models also has `plan`, which says who would write given the paid room; a plain writer has none
 * and is used exactly when the paid purses have room, as before.
 */
export interface Writer {
  write(prompt: Prompt, maxTokens: number, options?: WriteOptions): Promise<WriterAnswer>;
  plan?(paidRoom: boolean): Route;
}

export interface BanterRequest {
  /** Roster ids, in speaking order. */
  readonly speakers: readonly string[];
  readonly moods: readonly string[];
  readonly place: string;
  /**
   * An invite: the first speaker invites the second to join them. One line, paid only by the inviter. The time
   * of day is never asked for: the office reads it from this computer's clock.
   */
  readonly invite?: true;
}

export interface DayCounts {
  readonly turns: number;
  readonly tools: readonly string[];
  readonly projects: readonly string[];
  readonly minutesWorked: number;
}

export interface FunDeskDeps {
  readonly writer: Writer;
  readonly ledger: SpendLedger;
  /** Roster name, title and role; undefined for anyone not on the roster. */
  readonly persona: (agentId: string) => Persona | undefined;
  readonly now: () => number;
  /** This week's star and the Monday its bonus started, if there is one. */
  readonly star: () => { readonly agent: string; readonly since: string } | undefined;
  /** Called after spending was recorded, so windows can show the new numbers. */
  readonly onSpent?: () => void;
}

/** Nothing to hold: a line written on this computer costs no purse anything. */
const NO_CHARGE: Charge = { fun: new Map(), growth: 0, bonus: new Map() };

const BANTER_TOKENS = 120;
const LONG_TOKENS = 200;
const BANTER_EVERY_MS = 60_000;
const ONE_LINE: LineLimits = { min: 1, max: 1, chars: REFLECTION_CHARS };

/**
 * Room kept on top of the guess for what the API adds that we cannot see (message framing, unusual characters),
 * so a wallet is not pushed past its limit by a real count a little above the guess.
 */
const SAFETY_TOKENS = 100;
/** A cautious guess at a call's input tokens: characters ÷ 3 (over-counts English) plus a fixed safety margin. */
const estimate = (prompt: Prompt) =>
  Math.ceil((prompt.system.length + prompt.user.length) / 3) + SAFETY_TOKENS;

function plus(a: Spent, b: Charge): Spent {
  const merge = (x: ReadonlyMap<string, number>, y: ReadonlyMap<string, number>) => {
    const out = new Map(x);
    for (const [k, v] of y) out.set(k, (out.get(k) ?? 0) + v);
    return out;
  };
  return { fun: merge(a.fun, b.fun), growth: a.growth + b.growth, bonus: merge(a.bonus, b.bonus) };
}

/**
 * The only place the office calls a model. Each call follows the same steps: check every purse has room for the
 * worst case, hold that room while the call runs, call, check the lines, and record what the model reported it
 * used. A failed call records nothing; every refusal means nobody speaks (fail safe).
 */
export class FunDesk {
  readonly #deps: FunDeskDeps;
  readonly #held = new Set<Charge>();
  #lastBanter = Number.NEGATIVE_INFINITY;

  constructor(deps: FunDeskDeps) {
    this.#deps = deps;
  }

  /**
   * Two to four lines for free agents chatting, or one invite line, or undefined: then nobody says anything
   * (the office holds no written lines).
   */
  async banter(request: BanterRequest): Promise<SaidLine[] | undefined> {
    const personas = request.speakers.map((id) => this.#deps.persona(id));
    if (personas.length < 2 || personas.some((p) => p === undefined)) return undefined;
    if (request.invite === true && personas.length !== 2) return undefined;
    if (this.#deps.now() - this.#lastBanter < BANTER_EVERY_MS) return undefined;
    const known = personas as Persona[];
    const part = dayPartAt(new Date(this.#deps.now()));
    const mood = (i: number) => request.moods.at(i) ?? "fine";
    const [inviter, invited] = known;
    const invite = request.invite === true && inviter !== undefined && invited !== undefined;
    const prompt = invite
      ? invitePrompt({ inviter: { ...inviter, mood: mood(0) }, invited, place: request.place, part })
      : banterPrompt({
          speakers: known.map((p, i) => ({ ...p, mood: mood(i) })),
          place: request.place,
          part,
          said: [],
        });
    // An invite is the inviter's own choice, so only the inviter pays for it.
    const payers = invite ? request.speakers.slice(0, 1) : request.speakers;
    const routed = this.#route(
      funCharge(
        this.#spent(),
        split(estimate(prompt) + BANTER_TOKENS, payers),
        LIMITS,
        this.#deps.star()?.agent,
      ),
    );
    if (routed === undefined) return undefined;
    const { charge, paidRoom } = routed;
    this.#lastBanter = this.#deps.now();
    const called = await this.#call(prompt, BANTER_TOKENS, charge, paidRoom, "banter", (tokens) =>
      [...split(tokens, payers)].map(([agent, share]) => ({
        purse: charge.bonus.has(agent) ? ("bonus" as const) : ("fun" as const),
        agent,
        tokens: share,
      })),
    );
    const names = invite ? known.slice(0, 1).map((p) => p.name) : known.map((p) => p.name);
    const checked =
      called === undefined ? undefined : checkLines(called.lines, names, invite ? INVITE_LINE : BANTER_LINES);
    return checked?.map((line) => ({
      speaker: request.speakers.at(names.indexOf(line.speaker)) ?? "",
      text: line.text,
      ...(called?.free === true ? { source: "local" as const } : {}),
    }));
  }

  /** Today's thought for an agent, from the growth pool. */
  async reflection(agentId: string, day: DayCounts): Promise<string | undefined> {
    const persona = this.#deps.persona(agentId);
    if (persona === undefined) return undefined;
    return this.#oneLine(
      agentId,
      persona.name,
      reflectionPrompt(reflectionFacts(persona, day)),
      "reflection",
    );
  }

  /** The Agent of the Week's thank-you, from the growth pool. */
  async speech(agentId: string, facts: StarFacts): Promise<string | undefined> {
    const persona = this.#deps.persona(agentId);
    if (persona === undefined) return undefined;
    return this.#oneLine(agentId, persona.name, speechPrompt({ agent: persona, ...facts }), "speech");
  }

  async #oneLine(
    agentId: string,
    name: string,
    prompt: Prompt,
    activity: SpendRow["activity"],
  ): Promise<string | undefined> {
    const wanted: Charge = { fun: new Map(), growth: estimate(prompt) + LONG_TOKENS, bonus: new Map() };
    const routed = this.#route(room(this.#spent(), wanted) ? wanted : undefined);
    if (routed === undefined) return undefined;
    const called = await this.#call(
      prompt,
      LONG_TOKENS,
      routed.charge,
      routed.paidRoom,
      activity,
      (tokens) => [{ purse: "growth", agent: agentId, tokens }],
    );
    return called === undefined ? undefined : checkLines(called.lines, [name], ONE_LINE)?.at(0)?.text;
  }

  /**
   * Decides whether a call goes ahead and what to hold for it. A plain writer needs the paid room (`charge`). A
   * writer that chooses (`plan`) may also write for free on this computer when the paid purses are used up: then
   * nothing is held. No route, no call: written lines.
   */
  #route(charge: Charge | undefined): { charge: Charge; paidRoom: boolean } | undefined {
    const plan = this.#deps.writer.plan?.(charge !== undefined);
    if (plan === undefined) return charge === undefined ? undefined : { charge, paidRoom: true };
    if (plan === "none") return undefined;
    return { charge: charge ?? NO_CHARGE, paidRoom: charge !== undefined };
  }

  /**
   * Holds the charge, calls the model, records the reported use. Undefined when the call failed or was cut off.
   * An answer from the model on this computer is free: it is never recorded against any purse.
   */
  async #call(
    prompt: Prompt,
    maxTokens: number,
    charge: Charge,
    paidRoom: boolean,
    activity: SpendRow["activity"],
    rows: (tokens: number) => Pick<SpendRow, "purse" | "agent" | "tokens">[],
  ): Promise<{ lines: unknown; free: boolean } | undefined> {
    this.#held.add(charge);
    try {
      const answer = await this.#deps.writer.write(prompt, maxTokens, { paidRoom });
      if (answer.free !== true) {
        const at = new Date(this.#deps.now());
        const base = { at: at.toISOString(), day: localDay(at), activity };
        this.#deps.ledger.record(rows(usedTokens(answer.usage)).map((row) => ({ ...base, ...row })));
        this.#deps.onSpent?.();
      }
      return answer.complete ? { lines: answer.lines, free: answer.free === true } : undefined;
    } catch {
      // A failed call is not charged by the API, so nothing is recorded; the page keeps its written lines.
      return undefined;
    } finally {
      this.#held.delete(charge);
    }
  }

  /** What has been spent today, plus everything held for calls still running. */
  #spent(): Spent {
    const today = localDay(new Date(this.#deps.now()));
    const recorded = this.#deps.ledger.spentOn(today, this.#deps.star()?.since ?? today);
    return [...this.#held].reduce(plus, recorded);
  }
}
