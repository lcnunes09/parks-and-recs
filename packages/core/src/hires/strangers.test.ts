import { describe, expect, it } from "vitest";
import { STRANGER_LIMITS, StrangerHold } from "./strangers.ts";

const HOUR = 3_600_000;
const note = (agentId: string, n = 1) => ({ agentId, eventId: `e${String(n)}` });

describe("StrangerHold", () => {
  it("holds a stranger's notes aside and names the stranger once", () => {
    const hold = new StrangerHold();

    hold.hold(note("mystery", 1), 0);
    hold.hold(note("mystery", 2), 1000);

    expect(hold.names(2000)).toEqual(["mystery"]);
    expect(hold.take("mystery", 2000)).toHaveLength(2);
  });

  it("forgets notes after 24 hours", () => {
    const hold = new StrangerHold();
    hold.hold(note("mystery"), 0);

    expect(hold.names(24 * HOUR + 1)).toEqual([]);
    expect(hold.take("mystery", 24 * HOUR + 1)).toEqual([]);
  });

  it("gives the held notes up once, when the owner hires", () => {
    const hold = new StrangerHold();
    hold.hold(note("mystery"), 0);
    hold.take("mystery", 10);

    expect(hold.take("mystery", 20)).toEqual([]);
    expect(hold.names(20)).toEqual([]);
  });

  it("drops a stranger the owner ignored, so it asks only once", () => {
    const hold = new StrangerHold();
    hold.hold(note("mystery"), 0);
    hold.ignore("mystery");
    hold.hold(note("mystery", 2), 5);

    expect(hold.names(10)).toEqual([]);
  });

  it("is bounded: a flood of names or notes cannot grow it without end", () => {
    const hold = new StrangerHold();
    for (let i = 0; i < STRANGER_LIMITS.names + 10; i += 1) hold.hold(note(`n${String(i)}`), 0);
    for (let i = 0; i < STRANGER_LIMITS.notesEach + 10; i += 1) hold.hold(note("n0", i), 0);

    expect(hold.names(1)).toHaveLength(STRANGER_LIMITS.names);
    expect(hold.take("n0", 1)).toHaveLength(STRANGER_LIMITS.notesEach);
  });
});
