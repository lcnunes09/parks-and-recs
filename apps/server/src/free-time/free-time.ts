import {
  FREE_TIME,
  actOnRequest,
  addToDiary,
  addWant,
  categoryOf,
  chatPaused,
  chatPausedUntil,
  chatLeft,
  checkChatLine,
  clearDiary,
  closeAllWants,
  closeMetWants,
  dayPartAt,
  diarySummary,
  expireWants,
  fileRequest,
  localDay,
  parseWish,
  recordChat,
  requestLine,
  resolveWish,
  screenWish,
  sharedWants,
  spotById,
  tickRequests,
  wishPrompt,
  type Diary,
  type LocalFunSettings,
  type Needs,
  type Persona,
  type Point,
  type Prompt,
  type Request,
  type RequestAction,
  type RequestState,
  type SpotId,
  type Want,
  type WishPlan,
} from "@parks-and-recs/core";
import { type FreeChoice, type FreeTimeState, type FreeTimeStore } from "./free-time-store.ts";

/** What the local model is asked for. It only ever returns JSON text; nothing here runs, opens or sends it. */
export interface WishAsker {
  ask(prompt: Prompt, maxTokens: number): Promise<unknown>;
}

/** The part of `LocalFun` this service uses: the switches, whether a call may start, and the one-slot runner. */
export interface Gate {
  settings(): LocalFunSettings;
  available(): boolean;
  run<T>(call: () => Promise<T>, usable?: (result: T) => boolean): Promise<T>;
}

export interface FreeTimeDeps {
  readonly gate: Gate;
  readonly asker: WishAsker;
  readonly store: FreeTimeStore;
  /** Roster name and job; undefined for anyone not on the roster. */
  readonly persona: (agentId: string) => Persona | undefined;
  readonly now: () => number;
  readonly newId: () => string;
  /** Injected, seeded at the composition root: the same seed gives the same choices. */
  readonly random: () => number;
  /** Tells every window something changed (a request, a want, a log row). */
  readonly changed: () => void;
  /** A fixed written line from an agent after the owner answers a request. Never a model call. */
  readonly tell?: (agent: string, line: string) => void;
}

/** What a page tells the office when a free agent is ready for a break. Facts only. */
export interface WishRequest {
  readonly agent: string;
  readonly needs: Needs;
  readonly mood: string;
  readonly at: Point;
  readonly occupants: ReadonlyMap<SpotId, number>;
  readonly floorTaken: readonly Point[];
  /** Free teammates (not working), by roster id and name. */
  readonly free: readonly { readonly id: string; readonly name: string }[];
}

/** One row of the Free-time log, as a window shows it: words and a time, never a prompt or a model answer. */
export interface FreeTimeLogRow {
  readonly agent: string;
  readonly label: string;
  readonly treatment: FreeChoice["treatment"];
  readonly place: string;
  readonly at: number;
  /** Set when the wish was filed as a request, so the log can point to it. */
  readonly requestId?: string;
}

/** One request for the owner, as a window shows it: the agent's words and what became of it. */
export interface FreeTimeRequestRow {
  readonly id: string;
  readonly agent: string;
  readonly text: string;
  readonly state: RequestState;
  /** When it was filed. */
  readonly at: number;
  /** When it last became open (a returned snooze starts a fresh seven days). */
  readonly openedAt: number;
  /** When the owner answered it, if she did. */
  readonly answeredAt?: number;
  /** True once it has been snoozed: the office allows only one snooze, so a window offers no second. */
  readonly snoozedBefore?: true;
}

/** One open want of an agent, in its own words. */
export interface FreeTimeWantRow {
  readonly agent: string;
  readonly text: string;
  /** The last time the agent said it. */
  readonly at: number;
}

/** One diary entry of an agent; `favourite` is true for something it has done more than once. */
export interface FreeTimeDiaryRow {
  readonly agent: string;
  readonly label: string;
  readonly count: number;
  readonly lastAt: number;
  readonly favourite: boolean;
}

/** What a window is told about free-time choices. */
export interface FreeTimeView {
  /** The last fifty choices, newest first. */
  readonly log: readonly FreeTimeLogRow[];
  /** Wishes the office did not show today (refused): only a count, never the words. */
  readonly notShownToday: number;
  /** Open requests and those answered or expired in the last two days, oldest first. */
  readonly requests: readonly FreeTimeRequestRow[];
  /** Each agent's open wants, at most three per agent. */
  readonly wants: readonly FreeTimeWantRow[];
  /** Each agent's diary, newest first. */
  readonly diary: readonly FreeTimeDiaryRow[];
  /** While the hour's chat lines are used up: when the pause ends. */
  readonly chatPausedUntil?: number;
}

export interface WishMade {
  readonly agent: string;
  readonly plan: WishPlan;
}

const WISH_TOKENS = 120;
const KEPT_CHOICES = 50;
const KEPT_ANSWERED_MS = 2 * 24 * 3_600_000;
const WANTS_SHOWN = 3;
const same = (a: readonly string[]) => a.length === 3 && a.every((label) => label === a[0]);

/**
 * Free-time choices on this computer. The model only writes one short sentence; this class asks for it (one at a
 * time, with pauses and caps), lets the office decide how to show it, and keeps the diary, wants, requests and the
 * log. Everything it keeps is cleaned text. A request is a note for the owner: nothing here, or anywhere, carries
 * one out. It never touches the paid model or any purse: its only way to a model is `WishAsker`, which is local.
 */
export class FreeTime {
  readonly #deps: FreeTimeDeps;
  #state: FreeTimeState;
  readonly #lastAskedAt = new Map<string, number>();
  readonly #askedToday = new Map<string, { day: string; count: number }>();
  readonly #recentLabels = new Map<string, string[]>();

  constructor(deps: FreeTimeDeps) {
    this.#deps = deps;
    this.#state = deps.store.read();
  }

  /** Both switches on, and Local fun is the one that is on. */
  #choicesOn(): boolean {
    const settings = this.#deps.gate.settings();
    return settings.on && settings.choices;
  }

  /** Whether free-time choices are switched on, so office life knows whether to ask at all. */
  on(): boolean {
    return this.#choicesOn();
  }

  #save(next: FreeTimeState): void {
    this.#state = next;
    this.#deps.store.write(next);
    this.#deps.changed();
  }

  #day(): string {
    return localDay(new Date(this.#deps.now()));
  }

  diaryOf(agent: string): Diary {
    return this.#state.diaries.find(([id]) => id === agent)?.[1] ?? [];
  }

  #withDiary(agent: string, diary: Diary): FreeTimeState["diaries"] {
    return [...this.#state.diaries.filter(([id]) => id !== agent), [agent, diary]];
  }

  wantsOf(agent: string): readonly Want[] {
    return this.#state.wants.filter((want) => want.agent === agent && want.closedAt === undefined);
  }

  requests(): readonly Request[] {
    return this.#state.requests;
  }

  choices(): readonly FreeChoice[] {
    return this.#state.choices;
  }

  /** The Free-time log and its quiet count, for the windows. */
  view(): FreeTimeView {
    const log = [...this.#state.choices]
      .reverse()
      .map(({ agent, label, treatment, place, at, requestId }): FreeTimeLogRow => ({
        agent,
        label,
        treatment,
        place,
        at,
        ...(requestId === undefined ? {} : { requestId }),
      }));
    const now = this.#deps.now();
    const until = chatPausedUntil(this.#state.chat, now);
    return {
      log,
      notShownToday: this.refusedToday(),
      requests: this.#requestRows(now),
      wants: this.#wantRows(),
      diary: this.#diaryRows(),
      ...(until === undefined ? {} : { chatPausedUntil: until }),
    };
  }

  #requestRows(now: number): readonly FreeTimeRequestRow[] {
    return this.#state.requests
      .filter((r) => {
        if (r.state === "open") return true;
        const settled = r.answeredAt ?? (r.openedAt ?? r.createdAt) + FREE_TIME.requestExpiryMs;
        return now - settled < KEPT_ANSWERED_MS;
      })
      .map((r) => ({
        id: r.id,
        agent: r.agent,
        text: r.text,
        state: r.state,
        at: r.createdAt,
        openedAt: r.openedAt ?? r.createdAt,
        ...(r.answeredAt === undefined ? {} : { answeredAt: r.answeredAt }),
        ...(r.wasSnoozed === true ? { snoozedBefore: true as const } : {}),
      }));
  }

  #wantRows(): readonly FreeTimeWantRow[] {
    const open = this.#state.wants.filter((want) => want.closedAt === undefined);
    const agents = [...new Set(open.map((want) => want.agent))];
    return agents.flatMap((agent) =>
      open
        .filter((want) => want.agent === agent)
        .sort((a, b) => b.lastMentionAt - a.lastMentionAt)
        .slice(0, WANTS_SHOWN)
        .map((want) => ({ agent, text: want.text, at: want.lastMentionAt })),
    );
  }

  #diaryRows(): readonly FreeTimeDiaryRow[] {
    return this.#state.diaries.flatMap(([agent, diary]) =>
      [...diary]
        .sort((a, b) => b.lastAt - a.lastAt)
        .map((entry) => ({
          agent,
          label: entry.label,
          count: entry.count,
          lastAt: entry.lastAt,
          favourite: entry.count > 1,
        })),
    );
  }

  /** How many wishes the office refused today, a count only. */
  refusedToday(): number {
    return this.#state.refused.day === this.#day() ? this.#state.refused.count : 0;
  }

  /**
   * A free agent is ready for a break: ask the model what it feels like doing and decide how to show it. Returns
   * a plan for the page, or undefined, and then the usual dice decide (no answer, not available, a request filed,
   * a refusal, the switches turned off while waiting). Never throws.
   */
  async wanted(request: WishRequest): Promise<WishMade | undefined> {
    const { gate, now } = this.#deps;
    const persona = this.#deps.persona(request.agent);
    if (persona === undefined || !this.#choicesOn() || !gate.available()) return undefined;
    const at = now();
    const day = this.#day();
    const before = this.#lastAskedAt.get(request.agent);
    if (before !== undefined && at - before < FREE_TIME.agentPauseMs) return undefined;
    const used = this.#askedToday.get(request.agent);
    const count = used?.day === day ? used.count : 0;
    if (count >= FREE_TIME.perAgentPerDay) return undefined;
    this.#lastAskedAt.set(request.agent, at);
    this.#askedToday.set(request.agent, { day, count: count + 1 });

    // Names come from the roster, never from the window: an id the roster does not know is dropped.
    const free = request.free.flatMap((mate) => {
      const known = this.#deps.persona(mate.id);
      return known === undefined ? [] : [{ id: mate.id, name: known.name }];
    });
    const names = new Map(free.map((mate) => [mate.id, mate.name] as const));
    const recent = this.#recentLabels.get(request.agent) ?? [];
    const prompt = wishPrompt({
      persona,
      mood: request.mood,
      part: dayPartAt(new Date(at)),
      needs: request.needs,
      diary: diarySummary(this.diaryOf(request.agent)),
      teammatesWants: sharedWants(this.#state.wants, request.agent, names),
      tryDifferent: same(recent),
    });

    let answer: unknown;
    try {
      answer = await gate.run(
        () => this.#deps.asker.ask(prompt, WISH_TOKENS),
        (made) => made !== undefined,
      );
    } catch {
      return undefined;
    }
    // Turned off while the model was thinking: the late answer is dropped.
    if (!this.#choicesOn()) return undefined;
    const fields = typeof answer === "object" && answer !== null ? (answer as Record<string, unknown>) : {};
    const wish = parseWish(fields.wish);
    if (wish === undefined) return undefined;
    this.#keepWant(request.agent, fields.want);

    const outcome = resolveWish(
      wish,
      {
        at: request.at,
        occupants: request.occupants,
        floorTaken: request.floorTaken,
        freeTeammates: free.filter((mate) => mate.id !== request.agent),
        diary: this.diaryOf(request.agent),
      },
      this.#deps.random,
    );
    if (outcome.kind === "refused") {
      const refused = { day, count: this.refusedToday() + 1 };
      this.#save({ ...this.#state, refused });
      return undefined;
    }
    if (outcome.kind === "request") {
      this.#fileRequest(request.agent, outcome.text, "filed_as_request");
      return undefined;
    }
    return this.#show(request, outcome.plan, names);
  }

  /** A "want" the agent added: kept if it can be done in the office, filed as a request if it cannot. */
  #keepWant(agent: string, raw: unknown): void {
    const text = parseWish(raw);
    if (text === undefined) return;
    const screened = screenWish(text);
    if (screened === "refuse") return;
    if (screened === "outside") {
      this.#fileRequest(agent, text, undefined);
      return;
    }
    const wants = addWant(this.#state.wants, agent, text, this.#deps.now(), this.#deps.newId);
    if (wants !== this.#state.wants) this.#save({ ...this.#state, wants });
  }

  #fileRequest(agent: string, text: string, log: FreeChoice["treatment"] | undefined): void {
    const now = this.#deps.now();
    const filed = fileRequest(this.#state.requests, { agent, text }, now, this.#deps.newId);
    if (!filed.filed) return;
    const request = filed.requests.at(-1);
    const choices =
      log === undefined || request === undefined
        ? this.#state.choices
        : this.#addChoice({
            agent,
            label: text,
            category: categoryOf(text),
            treatment: log,
            place: "outside the office",
            at: now,
            source: "local",
            requestId: request.id,
          });
    this.#save({ ...this.#state, requests: filed.requests, choices });
  }

  #addChoice(choice: FreeChoice): readonly FreeChoice[] {
    return [...this.#state.choices, choice].slice(-KEPT_CHOICES);
  }

  #show(request: WishRequest, plan: WishPlan, names: ReadonlyMap<string, string>): WishMade {
    const now = this.#deps.now();
    const place =
      plan.kind === "spot"
        ? spotById(plan.spot).words
        : plan.kind === "teammate"
          ? `with ${names.get(plan.teammate) ?? "a teammate"}`
          : "on the floor";
    const shown = plan.treatment === "as_written";
    const diary = shown
      ? addToDiary(this.diaryOf(request.agent), { label: plan.label, category: plan.category }, now)
      : this.diaryOf(request.agent);
    this.#recentLabels.set(
      request.agent,
      [...(this.#recentLabels.get(request.agent) ?? []), plan.label].slice(-3),
    );
    this.#save({
      ...this.#state,
      diaries: this.#withDiary(request.agent, diary),
      wants: closeMetWants(this.#state.wants, request.agent, plan.category, now),
      choices: this.#addChoice({
        agent: request.agent,
        label: plan.label,
        category: plan.category,
        treatment: plan.treatment,
        place,
        at: now,
        source: "local",
      }),
    });
    return { agent: request.agent, plan };
  }

  /** The owner's answer. Changes the request's state and makes the agent say one fixed line; nothing else. */
  act(id: string, action: RequestAction): void {
    const before = this.#state.requests.find((r) => r.id === id);
    if (before?.state !== "open") return;
    const requests = actOnRequest(this.#state.requests, id, action, this.#deps.now());
    this.#save({ ...this.#state, requests });
    const after = requests.find((r) => r.id === id);
    const line = after === undefined ? undefined : requestLine(after.state);
    if (line !== undefined) this.#deps.tell?.(before.agent, line);
  }

  /** The owner clears one agent's diary (after the page asked her to confirm): its open wants go too. */
  clearDiary(agent: string): void {
    this.#save({
      ...this.#state,
      diaries: this.#withDiary(agent, clearDiary(this.diaryOf(agent))),
      wants: closeAllWants(this.#state.wants, agent, this.#deps.now()),
    });
  }

  /** Called now and then: snoozes return, old requests expire, quiet wants are let go. */
  tick(): void {
    const now = this.#deps.now();
    const requests = tickRequests(this.#state.requests, now);
    const wants = expireWants(this.#state.wants, now);
    const changed =
      requests.some((r, i) => r !== this.#state.requests.at(i)) ||
      wants.some((w, i) => w !== this.#state.wants.at(i));
    if (changed) this.#save({ ...this.#state, requests, wants });
  }

  // --- chat between free agents -----------------------------------------------------------------------------

  /** How many more local lines these two may say now (12 an hour overall, 3 per pair). */
  chatLeft(a: string, b: string): number {
    return chatLeft(this.#state.chat, a, b, this.#deps.now());
  }

  /** True when the hour's lines are used up: the chat shows one quiet "paused" line. */
  chatPaused(): boolean {
    return chatPaused(this.#state.chat, this.#deps.now());
  }

  /** Counts one line that was said. */
  chatSaid(a: string, b: string): void {
    this.#save({ ...this.#state, chat: recordChat(this.#state.chat, a, b, this.#deps.now()) });
  }

  /** A local chat line, or undefined when it must be dropped (too long, unsuitable, a link, a command, a path). */
  chatLine(text: string): string | undefined {
    return checkChatLine(text);
  }
}
