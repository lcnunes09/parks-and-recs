/**
 * The office's own token budget, as pure rules with no I/O. This is the code that keeps every model call inside
 * the limits, so it lives where it is quickest to test and no caller can skip it (Single Responsibility).
 */

export interface Limits {
  /** Each agent's fun wallet, per local day. */
  readonly funPerAgent: number;
  /** The shared growth pool (reflections, the Monday speech), per local day. */
  readonly growthPool: number;
  /** The Agent of the Week bonus, once per win, usable only after the star's wallet is spent. */
  readonly bonus: number;
}

export const LIMITS: Limits = { funPerAgent: 10_000, growthPool: 5_000, bonus: 2_000 };

/** What has been spent: today's wallets and growth pool, and the current star's bonus. */
export interface Spent {
  readonly fun: ReadonlyMap<string, number>;
  readonly growth: number;
  readonly bonus: ReadonlyMap<string, number>;
}

/** A planned charge has the same shape: how much each purse would give. */
export type Charge = Spent;

export const NO_SPEND: Spent = { fun: new Map(), growth: 0, bonus: new Map() };

const twoDigits = (n: number) => String(n).padStart(2, "0");

/** "2026-12-05": the day on this computer's clock, which is when wallets reset. */
export function localDay(date: Date): string {
  return `${String(date.getFullYear())}-${twoDigits(date.getMonth() + 1)}-${twoDigits(date.getDate())}`;
}

const isAmount = (n: number) => Number.isInteger(n) && n >= 0;
const used = (purse: ReadonlyMap<string, number>, agent: string) => purse.get(agent) ?? 0;

/**
 * True only if every purse the charge touches has room for it. A bonus may be charged only to the star, only
 * once its wallet is spent, and only up to the bonus limit.
 */
export function room(spent: Spent, charge: Charge, limits: Limits = LIMITS, star?: string): boolean {
  if (!isAmount(charge.growth) || spent.growth + charge.growth > limits.growthPool) return false;
  for (const [agent, tokens] of charge.fun) {
    if (!isAmount(tokens) || used(spent.fun, agent) + tokens > limits.funPerAgent) return false;
  }
  for (const [agent, tokens] of charge.bonus) {
    if (!isAmount(tokens) || agent !== star) return false;
    if (used(spent.fun, agent) < limits.funPerAgent) return false;
    if (used(spent.bonus, agent) + tokens > limits.bonus) return false;
  }
  return true;
}

/**
 * Plans a fun call's charge from each speaker's share: from its wallet when that has room, otherwise from the
 * star's bonus. Undefined when any speaker cannot pay, so the conversation uses written lines.
 */
export function funCharge(
  spent: Spent,
  shares: ReadonlyMap<string, number>,
  limits: Limits = LIMITS,
  star?: string,
): Charge | undefined {
  const fun = new Map<string, number>();
  const bonus = new Map<string, number>();
  for (const [agent, tokens] of shares) {
    if (used(spent.fun, agent) + tokens <= limits.funPerAgent) fun.set(agent, tokens);
    else bonus.set(agent, tokens);
  }
  const charge = { fun, growth: 0, bonus };
  return room(spent, charge, limits, star) ? charge : undefined;
}

/** Shares a call's tokens between its speakers; the remainder goes to the first speaker. */
export function split(total: number, agents: readonly string[]): Map<string, number> {
  const shares = new Map<string, number>();
  if (agents.length === 0) return shares;
  const each = Math.floor(total / agents.length);
  agents.forEach((agent, i) => shares.set(agent, each + (i === 0 ? total - each * agents.length : 0)));
  return shares;
}

/** The usage a model response reports. Cache fields may be missing or null. */
export interface Usage {
  readonly input_tokens: number;
  readonly output_tokens: number;
  readonly cache_creation_input_tokens?: number | null;
  readonly cache_read_input_tokens?: number | null;
}

/** Everything a call used: input, cache writes, cache reads and output. */
export function usedTokens(usage: Usage): number {
  return (
    usage.input_tokens +
    usage.output_tokens +
    (usage.cache_creation_input_tokens ?? 0) +
    (usage.cache_read_input_tokens ?? 0)
  );
}
