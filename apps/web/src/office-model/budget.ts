/**
 * The office's own token budget, as the page sees it: numbers only, sent by the office (never the key, never what
 * the model was sent). Pure helpers, so the Tokens tab, the card and the Board share one way to read and write them.
 */

export interface BudgetToday {
  readonly fun: number;
  readonly funTotal: number;
  readonly growth: number;
  readonly growthTotal: number;
  readonly bonus: number;
  readonly bonusTotal: number;
  readonly month: number;
}

export interface BudgetDay {
  readonly day: string;
  readonly fun: number;
  readonly growth: number;
  readonly bonus: number;
}

/** Last week's Agent of the Week contest: the numbers the choice used, or why nobody was chosen. */
export interface Contest {
  readonly winner?: string;
  readonly reason?: "one-sided" | "too-few";
  readonly tokensKnown: boolean;
  readonly rows: readonly {
    readonly agentId: string;
    readonly minutes: number;
    readonly workingTurns: number;
    readonly days: number;
    readonly tokens?: number;
    readonly percent: number;
  }[];
}

export interface Budget {
  readonly on: boolean;
  readonly today?: BudgetToday;
  readonly days?: readonly BudgetDay[];
  readonly agents?: readonly { readonly agentId: string; readonly fun: number; readonly bonus: number }[];
  readonly star?: string;
  readonly contest?: Contest;
  readonly thoughts?: readonly { readonly agentId: string; readonly text: string }[];
}

/** An evening thought or the star's thank-you, said by the office itself. */
export interface OfficeLine {
  readonly from: string;
  readonly text: string;
  readonly kind: "growth" | "star" | "notice";
}

export const BUDGET_OFF: Budget = { on: false };
export const WALLET = 10_000;

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;
const numbers = (value: unknown, keys: readonly string[]) =>
  // eslint-disable-next-line security/detect-object-injection -- keys is a fixed list of field names
  isObject(value) && keys.every((key) => typeof value[key] === "number");
const listOf = (value: unknown, check: (item: unknown) => boolean) =>
  value === undefined || (Array.isArray(value) && value.every(check));

function isContest(value: unknown): boolean {
  return (
    isObject(value) &&
    typeof value.tokensKnown === "boolean" &&
    (value.winner === undefined || typeof value.winner === "string") &&
    (value.reason === undefined || value.reason === "one-sided" || value.reason === "too-few") &&
    Array.isArray(value.rows) &&
    value.rows.every(
      (r) =>
        isObject(r) &&
        typeof r.agentId === "string" &&
        numbers(r, ["minutes", "workingTurns", "days", "percent"]) &&
        (r.tokens === undefined || typeof r.tokens === "number"),
    )
  );
}

export function isBudget(value: unknown): value is Budget {
  if (!isObject(value) || typeof value.on !== "boolean") return false;
  if (
    value.today !== undefined &&
    !numbers(value.today, ["fun", "funTotal", "growth", "growthTotal", "bonus", "bonusTotal", "month"])
  )
    return false;
  if (value.star !== undefined && typeof value.star !== "string") return false;
  if (value.contest !== undefined && !isContest(value.contest)) return false;
  return (
    listOf(
      value.days,
      (d) => isObject(d) && typeof d.day === "string" && numbers(d, ["fun", "growth", "bonus"]),
    ) &&
    listOf(
      value.agents,
      (a) => isObject(a) && typeof a.agentId === "string" && numbers(a, ["fun", "bonus"]),
    ) &&
    listOf(value.thoughts, (t) => isObject(t) && typeof t.agentId === "string" && typeof t.text === "string")
  );
}

export function isOfficeLine(value: unknown): value is OfficeLine {
  return (
    isObject(value) &&
    typeof value.from === "string" &&
    typeof value.text === "string" &&
    (value.kind === "growth" || value.kind === "star" || value.kind === "notice")
  );
}

/** "12.4k", "80k", "950", "1.2M", "1.1B": tokens the way the prototype writes them. */
export function k(tokens: number): string {
  if (tokens < 1_000) return String(tokens);
  if (tokens >= 999_500_000) return `${(tokens / 1_000_000_000).toFixed(1).replace(/\.0$/, "")}B`;
  if (tokens >= 999_500) return `${(tokens / 1_000_000).toFixed(1).replace(/\.0$/, "")}M`;
  const thousands = tokens / 1_000;
  return `${(tokens >= 100_000 ? thousands.toFixed(0) : thousands.toFixed(1)).replace(/\.0$/, "")}k`;
}

/** The card's line, "1.2k / 10k"; undefined while the budget is off. */
export function walletOf(budget: Budget, agentId: string): string | undefined {
  if (!budget.on) return undefined;
  const used = budget.agents?.find((a) => a.agentId === agentId)?.fun ?? 0;
  return `${k(used)} / ${k(WALLET)}`;
}

/** The agent's latest evening thought ("Today's thought" on its card). */
export function thoughtOf(budget: Budget, agentId: string): string | undefined {
  return budget.thoughts?.find((t) => t.agentId === agentId)?.text;
}

/** This week's Agent of the Week, who gets a ★ by its name. */
export function starOf(budget: Budget): string | undefined {
  return budget.on ? budget.star : undefined;
}

/** "Sat, Dec 5": a day from the office's record, on this computer's calendar. */
export function dayWords(day: string): string {
  const [year, month, date] = day.split("-").map(Number);
  return new Date(year ?? 1970, (month ?? 1) - 1, date ?? 1).toLocaleDateString([], {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
}
