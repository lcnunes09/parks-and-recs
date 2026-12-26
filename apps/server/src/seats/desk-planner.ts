import {
  growBuilt,
  migrateSeatBook,
  seatPeople,
  type BuiltEntry,
  type SeatPerson,
} from "@parks-and-recs/core";
import type { DeskBook } from "./sqlite-desk-book.ts";

/** Everyone's desk and the places that stand, from one pass over everybody. */
export interface DeskPlan {
  /** Person id to desk id (`home:4`, `hires:0:3`, `pod:builder:1:2`). */
  readonly desks: ReadonlyMap<string, string>;
  /** The built places, in the order they were first needed (`hires:0`, `street:builder`, `pod:builder:0`). */
  readonly built: readonly string[];
}

/**
 * Plans every person's desk in one pass (regulars, hires and extras), remembers the answer, and grows the built
 * list. It decides nothing itself: the order of who sits where is core's `seatPeople`, what must be built is
 * `growBuilt`. This class only joins them to the stored book, and writes only when something changed.
 */
export class DeskPlanner {
  private readonly book: DeskBook;
  private readonly now: () => number;
  private remembered: Map<string, string> | undefined;
  private built: BuiltEntry[] | undefined;

  constructor(book: DeskBook, now: () => number) {
    this.book = book;
    this.now = now;
  }

  plan(people: readonly SeatPerson[]): DeskPlan {
    const remembered = this.load();
    // A person missing for a moment (the relay has not answered yet) still holds their desk while everyone is
    // planned, so a newcomer never takes it; extras do not hold one.
    const here = new Set(people.map((person) => person.id));
    const absent: SeatPerson[] = [...remembered]
      .filter(([id, desk]) => !here.has(id) && !desk.startsWith("pod:"))
      .map(([id]) => ({ id, role: "generalist", kind: "hire", needsYou: false, lastActive: 0 }));
    const planned = seatPeople([...people, ...absent], remembered);
    const absentIds = new Set(absent.map((person) => person.id));
    const seats = new Map([...planned.seats].filter(([id]) => !absentIds.has(id)));
    const demand = planned.demand;
    const next = new Map(planned.seats);
    if (!sameMap(next, remembered)) {
      this.book.saveDesks(next);
      this.remembered = next;
    }

    const built = (this.built ??= this.book.loadBuilt());
    const grown = growBuilt(
      built.map((entry) => entry.id),
      demand,
    );
    if (grown.length !== built.length) {
      // One stamp per place, rising in the order they were added, so the stored order is the planned order.
      // Always above the highest stamp stored, so a tied millisecond or a clock that went back never reorders them.
      const highest = built.reduce((top, entry) => Math.max(top, entry.stamp), -1);
      const base = Math.max(this.now() * 1000, highest + 1);
      const known = new Set(built.map((entry) => entry.id));
      const added = grown.filter((id) => !known.has(id)).map((id, index) => ({ id, stamp: base + index }));
      this.built = [...built, ...added];
      this.book.saveBuilt(this.built);
    }
    return { desks: seats, built: this.built.map((entry) => entry.id) };
  }

  /** The remembered desks; the first time, the old numbered seats are moved over once. */
  private load(): Map<string, string> {
    if (this.remembered !== undefined) return this.remembered;
    const desks = this.book.loadDesks();
    this.remembered = desks.size > 0 ? desks : migrateSeatBook(this.book.loadOldSeats());
    return this.remembered;
  }
}

function sameMap(a: ReadonlyMap<string, string>, b: ReadonlyMap<string, string>): boolean {
  return a.size === b.size && [...a].every(([key, value]) => b.get(key) === value);
}
