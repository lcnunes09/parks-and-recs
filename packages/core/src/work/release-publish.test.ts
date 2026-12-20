import { describe, expect, it } from "vitest";
import { RELEASE_GRACE_MS, tiePublishes, type PublishRecord, type ShipRow } from "./release-publish.ts";

const T0 = Date.parse("2026-12-20T10:00:00Z");
const MINUTE = 60_000;

const row = (key: string, sessions: string[], extra: Partial<ShipRow> = {}): ShipRow => ({
  key,
  project: "parks-and-recs",
  sessions,
  since: T0 - 60 * MINUTE,
  ...extra,
});
const publish = (extra: Partial<PublishRecord> = {}): PublishRecord => ({
  repo: "lcnunes09/parks-and-recs",
  version: "v0.17.0",
  at: T0,
  ...extra,
});

describe("which publish finishes which row", () => {
  it("ties a publish to the row of the thread that asked for it", () => {
    const tied = tiePublishes([row("a", ["s1"]), row("b", ["s2"])], [publish({ thread: "s1" })]);
    expect([...tied.keys()]).toEqual(["a"]);
    expect(tied.get("a")).toMatchObject({ version: "v0.17.0", at: T0 });
  });

  it("two threads, two releases the same day: each row gets its own version", () => {
    const tied = tiePublishes(
      [row("a", ["s1"]), row("b", ["s2"])],
      [
        publish({ thread: "s1", version: "v0.17.0", at: T0 }),
        publish({ thread: "s2", version: "v0.17.1", at: T0 + MINUTE }),
      ],
    );
    expect(tied.get("a")?.version).toBe("v0.17.0");
    expect(tied.get("b")?.version).toBe("v0.17.1");
  });

  it("a replaced request: the newest publish of the thread is the one shown", () => {
    const tied = tiePublishes(
      [row("a", ["s1"])],
      [publish({ thread: "s1", version: "v0.17.1", at: T0 + MINUTE }), publish({ thread: "s1", at: T0 })],
    );
    expect(tied.get("a")?.version).toBe("v0.17.1");
  });

  it("another project's release never finishes the row", () => {
    const tied = tiePublishes([row("a", ["s1"])], [publish({ thread: "s1", repo: "me/other" })]);
    expect(tied.size).toBe(0);
  });

  it("a later ask from the same thread brings the row back", () => {
    const tied = tiePublishes(
      [row("a", ["s1"])],
      [publish({ thread: "s1" })],
      [{ thread: "s1", at: T0 + MINUTE }],
    );
    expect(tied.size).toBe(0);
  });

  it("an ask made before the publish does not", () => {
    const tied = tiePublishes(
      [row("a", ["s1"])],
      [publish({ thread: "s1" })],
      [{ thread: "s1", at: T0 - MINUTE }],
    );
    expect(tied.size).toBe(1);
  });

  it("a publish with no asker ties to the only Ship row of its project", () => {
    expect(tiePublishes([row("a", ["s1"])], [publish()]).get("a")?.version).toBe("v0.17.0");
  });

  it("a publish with no asker and two possible rows ties to neither", () => {
    expect(tiePublishes([row("a", ["s1"]), row("b", ["s2"])], [publish()]).size).toBe(0);
  });

  it("a row already tied by its own thread is not a candidate for a publish with no asker", () => {
    const tied = tiePublishes(
      [row("a", ["s1"]), row("b", ["s2"])],
      [publish({ thread: "s1", version: "v0.17.0" }), publish({ version: "v0.18.0", at: T0 + MINUTE })],
    );
    expect(tied.get("a")?.version).toBe("v0.17.0");
    expect(tied.get("b")?.version).toBe("v0.18.0");
  });

  it("a publish from before the row's thread began is not its release", () => {
    const tied = tiePublishes([row("a", ["s1"], { since: T0 + MINUTE })], [publish()]);
    expect(tied.size).toBe(0);
  });

  it("a publish with an asker that matches no row is never guessed onto another row", () => {
    expect(tiePublishes([row("a", ["s1"])], [publish({ thread: "someone-else" })]).size).toBe(0);
  });

  it("the real case: Rosa's Next release row and v0.17.0 published once, with no asker", () => {
    const rosa = row("feature:parks-and-recs/next-release", ["rosa-session"], {
      since: Date.parse("2026-12-20T04:00:00Z"),
    });
    const tied = tiePublishes(
      [rosa],
      [{ repo: "lcnunes09/parks-and-recs", version: "v0.17.0", at: Date.parse("2026-12-20T05:10:00Z") }],
    );
    expect(tied.get(rosa.key)).toMatchObject({ version: "v0.17.0" });
  });

  it("names the grace window: 15 minutes", () => {
    expect(RELEASE_GRACE_MS).toBe(15 * MINUTE);
  });
});
