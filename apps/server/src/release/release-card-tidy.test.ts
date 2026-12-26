import { describe, expect, it } from "vitest";
import { STOPPED_CARD_LIFE_MS, tidyCards, type TidyCard } from "./release-card-tidy.ts";

const NOW = Date.parse("2026-12-26T10:00:00Z");
const DAY = 24 * 60 * 60 * 1000;

function card(over: Partial<TidyCard> & { id: string }): TidyCard {
  return { repo: "o/r", version: "v0.23.1", state: "stopped", touchedAt: NOW, ...over };
}
const none = { published: [], now: NOW };

describe("a new card replaces the older live ones", () => {
  it("closes a stopped and a ready card of the same project as replaced, naming the new version", () => {
    const cards = [
      card({ id: "a", version: "v0.23.0", state: "stopped" }),
      card({ id: "b", version: "v0.23.1", state: "ready" }),
      card({ id: "c", version: "v0.23.2", state: "ready" }),
    ];
    expect(tidyCards({ ...none, cards, opened: "c" })).toEqual([
      { id: "a", reason: "replaced", byVersion: "v0.23.2" },
      { id: "b", reason: "replaced", byVersion: "v0.23.2" },
    ]);
  });

  it("leaves other projects, held and done cards, and a card that is publishing", () => {
    const cards = [
      card({ id: "other", repo: "o/other" }),
      card({ id: "held", state: "held" }),
      card({ id: "done", state: "done" }),
      card({ id: "busy", state: "ready", publishing: true }),
      card({ id: "new", version: "v0.23.2", state: "ready" }),
    ];
    expect(tidyCards({ ...none, cards, opened: "new" })).toEqual([]);
  });
});

describe("a published version supersedes the cards that did not publish", () => {
  it("closes older and same-version cards, never the card that published, nor a newer one", () => {
    const cards = [
      card({ id: "old", version: "v0.23.1" }),
      card({ id: "same", version: "v0.23.2" }),
      card({ id: "winner", version: "v0.23.2", state: "done" }),
      card({ id: "newer", version: "v0.24.0" }),
      card({ id: "elsewhere", repo: "o/other", version: "v0.23.1" }),
    ];
    const published = [{ repo: "o/r", version: "v0.23.2" }];
    expect(
      tidyCards({
        ...none,
        cards,
        published,
        justPublished: { repo: "o/r", version: "v0.23.2", byCard: "winner" },
      }),
    ).toEqual([
      { id: "old", reason: "superseded", byVersion: "v0.23.2" },
      { id: "same", reason: "superseded", byVersion: "v0.23.2" },
    ]);
  });

  it("closes cards when the release came another way (no card)", () => {
    const cards = [card({ id: "old", version: "v0.23.1", state: "ready" })];
    const published = [{ repo: "o/r", version: "v0.23.2" }];
    expect(
      tidyCards({ ...none, cards, published, justPublished: { repo: "o/r", version: "v0.23.2" } }),
    ).toEqual([{ id: "old", reason: "superseded", byVersion: "v0.23.2" }]);
  });

  it("leaves a version it cannot compare", () => {
    const cards = [card({ id: "odd", version: "nightly" })];
    const published = [{ repo: "o/r", version: "v0.23.2" }];
    expect(
      tidyCards({ ...none, cards, published, justPublished: { repo: "o/r", version: "v0.23.2" } }),
    ).toEqual([]);
  });
});

describe("a look at the desk", () => {
  const published = [{ repo: "o/r", version: "v0.23.2" }];

  it("closes a stopped card older than the latest release, as superseded by it", () => {
    const cards = [card({ id: "old", version: "v0.23.1" })];
    expect(tidyCards({ cards, published, now: NOW })).toEqual([
      { id: "old", reason: "superseded", byVersion: "v0.23.2" },
    ]);
  });

  it("closes a ready card that is older than the latest release too (published another way)", () => {
    const cards = [card({ id: "ready", version: "v0.23.1", state: "ready" })];
    expect(tidyCards({ cards, published, now: NOW })).toEqual([
      { id: "ready", reason: "superseded", byVersion: "v0.23.2" },
    ]);
  });

  it("keeps a newer stopped card and a version it cannot compare", () => {
    const cards = [card({ id: "newer", version: "v0.24.0" }), card({ id: "odd", version: "nightly" })];
    expect(tidyCards({ cards, published, now: NOW })).toEqual([]);
  });

  it("leaves a card whose own version is published to the already-published rule", () => {
    expect(tidyCards({ cards: [card({ id: "x", version: "v0.23.2" })], published, now: NOW })).toEqual([]);
  });

  it("expires an untouched stopped card at three days, not before", () => {
    const cards = [card({ id: "a", version: "v0.24.0", touchedAt: NOW - 3 * DAY })];
    expect(STOPPED_CARD_LIFE_MS).toBe(3 * DAY);
    expect(tidyCards({ cards, published: [], now: NOW })).toEqual([{ id: "a", reason: "expired" }]);
    expect(tidyCards({ cards, published: [], now: NOW - 1 })).toEqual([]);
  });

  it("restarts the count when the card was touched, and never expires a ready or held card", () => {
    const cards = [
      card({ id: "touched", version: "v0.24.0", touchedAt: NOW - 2 * DAY }),
      card({ id: "ready", version: "v0.24.0", state: "ready", touchedAt: NOW - 30 * DAY }),
      card({ id: "held", version: "v0.24.0", state: "held", touchedAt: NOW - 30 * DAY }),
    ];
    expect(tidyCards({ cards, published: [], now: NOW })).toEqual([]);
  });

  it("gives an old stopped card one closing only: superseded wins over expired", () => {
    const cards = [card({ id: "old", version: "v0.23.1", touchedAt: NOW - 9 * DAY })];
    expect(tidyCards({ cards, published, now: NOW })).toEqual([
      { id: "old", reason: "superseded", byVersion: "v0.23.2" },
    ]);
  });
});
