import { describe, expect, it } from "vitest";
import { MAX_AGE_MS, MAX_NOTES, Mailbox, MemoryShelf } from "./mailbox.ts";

const T0 = Date.parse("2026-12-05T10:00:00Z");
const note = (n: number) => ({ eventId: `e${String(n)}` });

function mailbox(start = T0) {
  let now = start;
  const box = new Mailbox({ shelf: new MemoryShelf(), now: () => now });
  const advance = (ms: number) => (now += ms);
  /** One note every 60 ms: under the 20-a-second limit. */
  const addSlowly = (n: number) => {
    advance(60);
    return box.add(note(n));
  };
  return { box, advance, addSlowly };
}

describe("Mailbox", () => {
  it("numbers each note in order, and lists the notes after a cursor", () => {
    const { box } = mailbox();
    for (const n of [1, 2, 3]) box.add(note(n));

    expect(box.after(0).map((x) => x.seq)).toEqual([1, 2, 3]);
    expect(box.after(2)).toEqual([{ seq: 3, at: T0, note: note(3) }]);
  });

  it("hands out at most 500 at a time, so the office catches up in pages", () => {
    const { box, addSlowly } = mailbox();
    for (let n = 1; n <= 600; n += 1) addSlowly(n);

    expect(box.after(0)).toHaveLength(500);
    expect(box.after(500).map((x) => x.seq)).toEqual(Array.from({ length: 100 }, (_, i) => 501 + i));
  });

  it("Old notes go: nothing older than 24 hours is kept", () => {
    const { box, advance } = mailbox();
    box.add(note(1));
    advance(MAX_AGE_MS);
    box.add(note(2));

    expect(box.after(0).map((x) => x.seq)).toEqual([2]);
  });

  it("keeps at most 5,000 notes, dropping the oldest first", () => {
    const { box, addSlowly } = mailbox();
    for (let n = 1; n <= MAX_NOTES + 3; n += 1) addSlowly(n);

    expect(box.after(0)[0]?.seq).toBe(4);
    expect(box.size()).toBe(MAX_NOTES);
  });

  it("takes a batch whole or not at all, so a computer can simply send it again later", () => {
    const { box } = mailbox();
    expect(box.add(...Array.from({ length: 30 }, (_, n) => note(n)))).toBe("added");

    expect(box.add(...Array.from({ length: 11 }, (_, n) => note(100 + n)))).toBe("too-fast");
    expect(box.size()).toBe(30);
    expect(box.add(...Array.from({ length: 10 }, (_, n) => note(200 + n)))).toBe("added");
  });

  it("keeps numbering on after old notes are dropped, so a cursor never sees a note twice", () => {
    const { box, advance } = mailbox();
    box.add(note(1));
    advance(MAX_AGE_MS);
    box.add(note(2));

    expect(box.after(1).map((x) => x.seq)).toEqual([2]);
  });

  it("says when notes are sent too fast: more than 40 in one second", () => {
    const { box, advance } = mailbox();
    const results = Array.from({ length: 41 }, (_, n) => box.add(note(n)));

    expect(results.slice(0, 40).every((r) => r === "added")).toBe(true);
    expect(results[40]).toBe("too-fast");
    advance(1_000);
    expect(box.add(note(99))).toBe("added");
  });

  it("makes the shared seed once and then always hands out the same one", () => {
    let made = 0;
    const mailbox = new Mailbox({
      shelf: new MemoryShelf(),
      now: () => 0,
      newSeed: () => `seed-${String((made += 1))}`,
    });

    expect(mailbox.seed()).toBe("seed-1");
    expect(mailbox.seed()).toBe("seed-1");
    expect(made).toBe(1);
  });

  it("makes a random seed of plain characters when none is given", () => {
    const mailbox = new Mailbox({ shelf: new MemoryShelf(), now: () => 0 });

    expect(mailbox.seed()).toMatch(/^[\w-]{1,64}$/);
  });

  it("tells whoever listens, once per request, with the newest number (cloud-status-in-real-time)", () => {
    const told: number[] = [];
    const box = new Mailbox({ shelf: new MemoryShelf(), now: () => T0, onAdded: (seq) => told.push(seq) });
    box.add(note(1));
    box.add(note(2), note(3));
    expect(told).toEqual([1, 3]);
  });

  it("tells nobody when a batch is refused for being too fast", () => {
    const told: number[] = [];
    const box = new Mailbox({ shelf: new MemoryShelf(), now: () => T0, onAdded: (seq) => told.push(seq) });
    box.add(...Array.from({ length: 41 }, (_, n) => note(n)));
    expect(told).toEqual([]);
  });
});
