/**
 * The queue counter, wall screen and lamps (spec: office-siren), as pure rules with no clock and no 3D library.
 * The page draws what these say; it never decides. Every number here is read from the one Needs you count, so the
 * counter, the screen, the siren and her glance can never disagree.
 */

/**
 * Where the counter stands: on the open floor just outside the glass of her corner office, facing her. The footprint
 * is the square the turned counter fits in; it is also a piece of furniture people walk round (see `life/obstacles.ts`), and a test keeps it clear of every seat.
 */
export const QUEUE_COUNTER = {
  footprint: { x: 4.6, z: 7.8, w: 2.5, d: 2.5 },
  /**
   * The turn (radians) of the counter's front. It faces mostly towards her (+x) and a little towards the camera's
   * start angle (a quarter turn towards +z), so the number and screen read from the first view of the room.
   */
  facing: Math.PI / 3,
} as const;

/** One line on the wall screen: the thread's title and the kind of ask, both short words from the office itself. */
export interface ScreenAsk {
  readonly title: string;
  readonly kind: string;
}

export interface ScreenView {
  /** True when nothing waits: the screen reads "Nothing is waiting". */
  readonly empty: boolean;
  readonly lines: readonly ScreenAsk[];
  /** How many more wait beyond the lines: "+N more". */
  readonly more: number;
}

export const SCREEN_LINES = 3;
const TITLE_LIMIT = 24;

const cut = (text: string): string =>
  text.length <= TITLE_LIMIT ? text : `${text.slice(0, TITLE_LIMIT - 1).trimEnd()}…`;

/**
 * What the screen shows: the first three asks in the order Needs you lists them, then "+N more". `count` is the
 * Needs you count; an ask with no row of its own (a model question) is still counted in "+N more", never lost.
 */
export function screenView(count: number, asks: readonly ScreenAsk[]): ScreenView {
  if (count <= 0) return { empty: true, lines: [], more: 0 };
  const lines = asks.slice(0, SCREEN_LINES).map((a) => ({ title: cut(a.title), kind: a.kind }));
  return { empty: false, lines, more: Math.max(0, count - lines.length) };
}

/** The counter and screen as one plain sentence, so the same facts reach a screen reader as the 3D picture shows. */
export function screenWords(count: number, view: ScreenView): string {
  if (view.empty) return "Nothing is waiting";
  const lines = view.lines.map((l) => `${l.title}, ${l.kind}`);
  const more = view.more > 0 ? [`+${String(view.more)} more`] : [];
  return `${String(count)} ${count === 1 ? "ask" : "asks"} waiting: ${[...lines, ...more].join("; ")}`;
}

/** The slow pulse: once a second. */
const PULSE_SECONDS = 1;

/**
 * How bright the siren lamp is, from 0 (off) to 1. Off at 0 asks. Pulsing once a second between a dim glow and full
 * brightness; with reduced motion it shines steadily at full. Silent: this is a light and nothing else.
 */
export function sirenGlow(count: number, seconds: number, reducedMotion: boolean): number {
  if (count <= 0) return 0;
  if (reducedMotion) return 1;
  return 0.65 + 0.35 * Math.sin((2 * Math.PI * seconds) / PULSE_SECONDS);
}

export interface LampInput {
  readonly count: number;
  /** How many pull requests are ready to merge, by the same rule as the top-bar pill. */
  readonly ready: number;
  readonly greenLamp: boolean;
}

/** Which lamps are lit. The green lamp reads only `ready`; it never changes the siren or the count. */
export function lampStates({ count, ready, greenLamp }: LampInput): { siren: boolean; green: boolean } {
  return { siren: count > 0, green: greenLamp && ready > 0 };
}

export const GLANCE_FIRST_SECONDS = 20;
export const GLANCE_SECONDS = 4;
const MINUTE_MS = 60_000;

/**
 * Whether she is looking at the screen, given how long asks have been waiting (milliseconds since the count went from
 * 0 up), or undefined when nothing waits. The first 20 seconds she looks; after that she glances for a few seconds at
 * the start of each minute.
 */
export function glanceLooking(waitingMs: number | undefined): boolean {
  if (waitingMs === undefined || waitingMs < 0) return false;
  if (waitingMs < GLANCE_FIRST_SECONDS * 1000) return true;
  const minutes = Math.floor(waitingMs / MINUTE_MS);
  if (minutes < 1) return false;
  return waitingMs - minutes * MINUTE_MS < GLANCE_SECONDS * 1000;
}

/** The switches the chime reads. */
export interface ChimeSettings {
  readonly chime: boolean;
  /** Quiet for 1 h: no chime until this time (milliseconds since the epoch). */
  readonly quietUntil: number | null;
}

/** The chime plays only on a rise in the count, never on the first reading, never when quiet, and only if on. */
export function shouldChime(input: {
  readonly before: number | undefined;
  readonly now: number;
  readonly settings: ChimeSettings;
  readonly at: number;
}): boolean {
  const { before, now, settings, at } = input;
  if (!settings.chime || before === undefined || now <= before) return false;
  return settings.quietUntil === null || at >= settings.quietUntil;
}
