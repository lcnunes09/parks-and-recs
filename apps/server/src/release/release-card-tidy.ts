import { isSettled, latestPublished, type PublishedVersion } from "@parks-and-recs/core";

/** How long a stopped card may sit untouched before it moves to History (clean-up-stale-release-cards). */
export const STOPPED_CARD_LIFE_MS = 3 * 24 * 60 * 60 * 1000;

/** The facts about one card the rules need. Nothing here can reach GitHub. */
export interface TidyCard {
  readonly id: string;
  readonly repo: string;
  readonly version: string;
  readonly state: "ready" | "stopped" | "held" | "done";
  /** When the owner or the office last changed the card (epoch ms). */
  readonly touchedAt: number;
  /** True while the card is publishing: it finishes before anything replaces it. */
  readonly publishing?: boolean;
}

export type ClosingReason = "replaced" | "superseded" | "expired";

/** One card to move to History, and the version that took its place where there is one. */
export interface Closing {
  readonly id: string;
  readonly reason: ClosingReason;
  readonly byVersion?: string;
}

export interface TidyInput {
  readonly cards: readonly TidyCard[];
  /** What the office's own record shows was published. */
  readonly published: readonly PublishedVersion[];
  readonly now: number;
  /** The id of a card that has just opened: older live cards in its project are replaced. */
  readonly opened?: string;
  /** A release that has just been recorded, by a card (`byCard`) or another way. */
  readonly justPublished?: { readonly repo: string; readonly version: string; readonly byCard?: string };
}

const isLive = (card: TidyCard): boolean => card.state === "ready" || card.state === "stopped";

/**
 * Decides which cards leave the desk and why. Pure: the clock and the record come in, a list comes out, and the
 * desk applies it. A card is closed once, and the reasons are checked in this order: replaced, superseded, expired.
 */
export function tidyCards(input: TidyInput): Closing[] {
  const { cards, published, now, opened, justPublished } = input;
  const closings = new Map<string, Closing>();
  const close = (closing: Closing): void => {
    if (!closings.has(closing.id)) closings.set(closing.id, closing);
  };

  const fresh = cards.find((card) => card.id === opened);
  if (fresh !== undefined) {
    for (const card of cards)
      if (card.id !== fresh.id && card.repo === fresh.repo && isLive(card) && card.publishing !== true)
        close({ id: card.id, reason: "replaced", byVersion: fresh.version });
  }

  if (justPublished !== undefined) {
    const out = [...published, { repo: justPublished.repo, version: justPublished.version }];
    for (const card of cards) {
      if (card.repo !== justPublished.repo || card.id === justPublished.byCard || !isLive(card)) continue;
      if (card.publishing === true || !isSettled(out, card.repo, card.version)) continue;
      close({ id: card.id, reason: "superseded", byVersion: justPublished.version });
    }
  }

  for (const card of cards) {
    if (!isLive(card) || card.publishing === true) continue;
    const latest = latestPublished(published, card.repo);
    const alreadyOut = published.some((row) => row.repo === card.repo && row.version === card.version);
    // A card for a version that is itself out is left to the "already published" rule.
    if (alreadyOut) continue;
    if (latest !== undefined && isSettled(published, card.repo, card.version))
      close({ id: card.id, reason: "superseded", byVersion: latest });
    // Only a stopped card runs out of time: a ready card is waiting for the owner and stays.
    else if (card.state === "stopped" && now - card.touchedAt >= STOPPED_CARD_LIFE_MS)
      close({ id: card.id, reason: "expired" });
  }
  return [...closings.values()];
}
