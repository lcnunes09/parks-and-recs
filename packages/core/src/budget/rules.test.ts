import { describe, expect, it } from "vitest";
import { LIMITS, NO_SPEND, funCharge, localDay, room, split, usedTokens, type Spent } from "./rules.ts";

const spent = (fun: [string, number][] = [], growth = 0, bonus: [string, number][] = []): Spent => ({
  fun: new Map(fun),
  growth,
  bonus: new Map(bonus),
});
const charge = (fun: [string, number][] = [], growth = 0, bonus: [string, number][] = []) => ({
  fun: new Map(fun),
  growth,
  bonus: new Map(bonus),
});

describe("limits", () => {
  it("are 10k per agent a day, 5k shared growth a day and a 2k bonus once", () => {
    expect(LIMITS).toEqual({ funPerAgent: 10_000, growthPool: 5_000, bonus: 2_000 });
  });
});

describe("localDay", () => {
  it("A new day: names the day on this computer's clock, and changes at midnight", () => {
    expect(localDay(new Date(2026, 11, 5, 23, 59))).toBe("2026-12-05");
    expect(localDay(new Date(2026, 11, 6, 0, 0))).toBe("2026-12-06");
    expect(localDay(new Date(2026, 0, 9, 8, 0))).toBe("2026-01-09");
  });
});

describe("room", () => {
  it("An empty wallet: Priya with 40 tokens left cannot join a call that may cost her more", () => {
    const today = spent([["reviewer", 9_960]]);

    expect(room(today, charge([["reviewer", 41]]))).toBe(false);
    expect(room(today, charge([["reviewer", 40]]))).toBe(true);
  });

  it("A new day: yesterday's spending does not count, so a fresh day has room", () => {
    expect(room(NO_SPEND, charge([["reviewer", 400]]))).toBe(true);
  });

  it("needs room in every purse the call touches", () => {
    const today = spent([["builder", 100]], 4_900);

    expect(room(today, charge([["builder", 50]], 100))).toBe(true);
    expect(room(today, charge([["builder", 50]], 101))).toBe(false);
    expect(
      room(
        today,
        charge([
          ["builder", 50],
          ["reviewer", 10_001],
        ]),
      ),
    ).toBe(false);
  });

  it("lets only the star use the bonus, only after its wallet is spent, and only up to 2k", () => {
    const full = spent([["builder", 10_000]], 0, [["builder", 1_900]]);

    expect(room(full, charge([], 0, [["builder", 100]]), LIMITS, "builder")).toBe(true);
    expect(room(full, charge([], 0, [["builder", 101]]), LIMITS, "builder")).toBe(false);
    expect(room(full, charge([], 0, [["builder", 10]]), LIMITS, "reviewer")).toBe(false);
    expect(room(spent([["builder", 9_000]]), charge([], 0, [["builder", 10]]), LIMITS, "builder")).toBe(
      false,
    );
  });

  it("refuses odd charges: negative or not whole numbers", () => {
    expect(room(NO_SPEND, charge([["builder", -1]]))).toBe(false);
    expect(room(NO_SPEND, charge([["builder", 1.5]]))).toBe(false);
    expect(room(NO_SPEND, charge([], -5))).toBe(false);
  });
});

describe("funCharge", () => {
  it("takes each share from the wallet, or from the star's bonus once its wallet is spent", () => {
    const today = spent([["builder", 10_000]]);
    const shares = new Map([
      ["builder", 60],
      ["reviewer", 60],
    ]);

    const planned = funCharge(today, shares, LIMITS, "builder");
    expect(planned?.fun).toEqual(new Map([["reviewer", 60]]));
    expect(planned?.bonus).toEqual(new Map([["builder", 60]]));
    expect(funCharge(today, shares, LIMITS, undefined)).toBeUndefined();
  });

  it("is undefined when any speaker has no room", () => {
    expect(funCharge(spent([["reviewer", 9_960]]), new Map([["reviewer", 60]]), LIMITS)).toBeUndefined();
  });
});

describe("split", () => {
  it("Counting what was used: 150 tokens between Leo and Priya is 75 each", () => {
    expect(split(150, ["builder", "reviewer"])).toEqual(
      new Map([
        ["builder", 75],
        ["reviewer", 75],
      ]),
    );
  });

  it("gives the remainder to the first speaker, and nothing to nobody", () => {
    expect(split(151, ["builder", "reviewer"]).get("builder")).toBe(76);
    expect(split(10, [])).toEqual(new Map());
  });
});

describe("usedTokens", () => {
  it("Counting what was used: 120 in and 30 out is 150, cache reads and writes included", () => {
    expect(usedTokens({ input_tokens: 120, output_tokens: 30 })).toBe(150);
    expect(
      usedTokens({
        input_tokens: 10,
        output_tokens: 5,
        cache_creation_input_tokens: 3,
        cache_read_input_tokens: null,
      }),
    ).toBe(18);
  });
});
