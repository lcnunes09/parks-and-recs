import type { WorkState } from "../state/index.ts";
import { describe, expect, it } from "vitest";
import { placeForSeat } from "../view/places.ts";
import { seededRandom } from "../view/random.ts";
import { FULL, type Needs } from "./needs.ts";
import { FREE_TIME } from "../free-time/config.ts";
import { DOOR } from "./paths.ts";
import { spotById, type SpotId } from "./spots.ts";
import {
  arriveNow,
  EMPTY_WORLD,
  step,
  toLifeRow,
  where,
  type AgentLife,
  type LifeRow,
  type World,
} from "./step.ts";

const lifeRow = (id: string, state: WorkState, seat = 0): LifeRow => toLifeRow({ agentId: id, state }, seat);

/** Runs the office for `seconds`, one-second ticks, like the page's clock does. */
function run(world: World, rows: readonly LifeRow[], seconds: number, seed = 1): World {
  const random = seededRandom(seed);
  let now = world;
  for (let i = 0; i < seconds; i += 1) now = step(now, rows, 1, random);
  return now;
}

function agent(world: World, id: string): AgentLife {
  const found = world.agents.get(id);
  if (!found) throw new Error(`${id} is not in the world`);
  return found;
}

/** A world with one agent sitting at a spot, as if it had walked there earlier. */
function atSpot(id: string, spot: SpotId, seat = 0, needs: Needs = FULL, playing = false): World {
  const chair = spotById(spot).seats.at(seat) ?? DOOR;
  const life: AgentLife = {
    id,
    needs,
    at: { x: chair.x, z: chair.z },
    plan: { kind: "spot", spot, seat, left: 120, playing },
  };
  return { ...EMPTY_WORLD, agents: new Map([[id, life]]) };
}

function withAgent(world: World, life: AgentLife): World {
  return { ...world, agents: new Map([...world.agents, [life.id, life]]) };
}

const desk = (seat: number) => {
  const place = placeForSeat(seat);
  return { x: place.x, z: place.z };
};

describe("step: first sight", () => {
  it("puts agents who are on shift at their desks, and leaves off-shift agents out of the room", () => {
    const world = step(
      EMPTY_WORLD,
      [lifeRow("a", "idle", 2), lifeRow("b", "clocked_out", 3)],
      0,
      seededRandom(1),
    );

    expect(agent(world, "a").at).toEqual(desk(2));
    expect(where(agent(world, "a"))).toEqual({ place: "desk", walking: false });
    expect(where(agent(world, "b"))).toBeUndefined();
  });

  it("forgets agents that leave the roster", () => {
    const world = run(step(EMPTY_WORLD, [lifeRow("a", "idle")], 0, seededRandom(1)), [], 1);

    expect(world.agents.size).toBe(0);
  });
});

describe("step: work wins", () => {
  it("A working agent stays put: it never leaves its desk while working or thinking", () => {
    const rows = [lifeRow("a", "calling_tool", 1), lifeRow("b", "thinking", 2)];
    const world = run(step(EMPTY_WORLD, rows, 0, seededRandom(1)), rows, 30 * 60);

    expect(agent(world, "a").at).toEqual(desk(1));
    expect(agent(world, "b").at).toEqual(desk(2));
  });

  it("Called back from the park: it walks straight back to its desk and ends there", () => {
    const rows = [lifeRow("a", "calling_tool", 4)];
    const first = run(atSpot("a", "park"), rows, 1);

    expect(where(agent(first, "a"))).toEqual({ place: "desk", walking: true });
    const later = run(first, rows, 120);
    expect(agent(later, "a").at).toEqual(desk(4));
    expect(where(agent(later, "a"))).toEqual({ place: "desk", walking: false });
  });

  it("Needs you while away: an agent at the café walks back and waits at its desk", () => {
    const rows = [lifeRow("a", "blocked", 0)];
    const world = run(atSpot("a", "cafe"), rows, 10 * 60);

    expect(agent(world, "a").at).toEqual(desk(0));
    expect(where(agent(world, "a"))).toEqual({ place: "desk", walking: false });
  });

  it("Work is tiring: an hour of work leaves every need lower", () => {
    const rows = [lifeRow("a", "calling_tool")];
    const world = run(step(EMPTY_WORLD, rows, 0, seededRandom(1)), rows, 3600);
    const needs = agent(world, "a").needs;

    expect(Math.max(needs.energy, needs.coffee, needs.hunger, needs.fun, needs.company)).toBeLessThan(1);
  });
});

describe("step: free time", () => {
  it("A free agent gets up: after a while at its desk it walks to a spot and stays there", () => {
    const rows = [lifeRow("a", "idle", 1)];
    let world = step(EMPTY_WORLD, rows, 0, seededRandom(1));
    const random = seededRandom(5);
    const seen = new Set<string>();
    for (let i = 0; i < 10 * 60; i += 1) {
      world = step(world, rows, 1, random);
      const place = where(agent(world, "a"));
      if (place) seen.add(`${place.place}${place.walking ? " (walking)" : ""}`);
    }

    const spotsVisited = [...seen].filter((p) => !p.startsWith("desk") && !p.includes("walking"));
    expect(spotsVisited.length).toBeGreaterThan(0);
  });

  it("Needs fill up: time at the café raises coffee", () => {
    const thirsty: Needs = { ...FULL, coffee: 0.2 };
    const world = run(atSpot("a", "cafe", 0, thirsty), [lifeRow("a", "idle")], 60);

    expect(agent(world, "a").needs.coffee).toBeGreaterThan(0.2);
  });

  it("time at a spot with someone else fills company", () => {
    const lonely: Needs = { ...FULL, company: 0.2 };
    const two = withAgent(atSpot("a", "cafe", 0, lonely), {
      id: "b",
      needs: FULL,
      at: spotById("cafe").seats.at(1) ?? DOOR,
      plan: { kind: "spot", spot: "cafe", seat: 1, left: 120, playing: false },
    });
    const world = run(two, [lifeRow("a", "idle"), lifeRow("b", "idle", 1)], 30);

    expect(agent(world, "a").needs.company).toBeGreaterThan(0.2);
  });

  it("never sends more agents to a spot than it has seats", () => {
    const rows = Array.from({ length: 12 }, (_, i) => lifeRow(`a${String(i)}`, "idle", i));
    let world = step(EMPTY_WORLD, rows, 0, seededRandom(1));
    const random = seededRandom(9);
    for (let i = 0; i < 20 * 60; i += 1) {
      world = step(world, rows, 1, random);
      for (const id of ["cafe", "sofa", "games", "park"] as const) {
        const heading = [...world.agents.values()].filter((a) => where(a)?.place === id);
        expect(heading.length).toBeLessThanOrEqual(spotById(id).capacity);
      }
    }
  });

  it("gives the same day for the same seed", () => {
    const rows = [lifeRow("a", "idle", 0), lifeRow("b", "done", 1)];
    const start = step(EMPTY_WORLD, rows, 0, seededRandom(1));

    expect(run(start, rows, 600, 7)).toEqual(run(start, rows, 600, 7));
  });
});

describe("step: ping-pong takes two", () => {
  const twoAtTheTable = (): World =>
    withAgent(atSpot("a", "games", 0), {
      id: "b",
      needs: FULL,
      at: spotById("games").seats.at(1) ?? DOOR,
      plan: { kind: "spot", spot: "games", seat: 1, left: 120, playing: false },
    });

  it("Two players: two free agents at the table play", () => {
    const world = run(twoAtTheTable(), [lifeRow("a", "idle"), lifeRow("b", "idle", 1)], 1);

    expect(agent(world, "a").plan).toMatchObject({ kind: "spot", playing: true });
    expect(agent(world, "b").plan).toMatchObject({ kind: "spot", playing: true });
  });

  it("Nobody comes: a lone player waits about 40 seconds, then leaves for something else", () => {
    const rows = [lifeRow("a", "idle")];

    expect(where(agent(run(atSpot("a", "games"), rows, 30), "a"))).toEqual({
      place: "games",
      walking: false,
    });
    expect(where(agent(run(atSpot("a", "games"), rows, 45), "a"))?.walking).toBe(true);
  });

  it("Partner called away: when one player starts working the other stops and picks something else", () => {
    const playing = run(twoAtTheTable(), [lifeRow("a", "idle"), lifeRow("b", "idle", 1)], 1);
    const world = run(playing, [lifeRow("a", "calling_tool"), lifeRow("b", "idle", 1)], 2);

    expect(where(agent(world, "a"))).toEqual({ place: "desk", walking: true });
    expect(where(agent(world, "b"))?.walking).toBe(true);
    expect(where(agent(world, "b"))?.place).not.toBe("games");
  });
});

describe("step: personal space", () => {
  const from = { x: -4, z: 3.2 };
  const to = { x: -4, z: 0.2 };
  const standing = { x: -4, z: 1.7 };
  const walker: AgentLife = {
    id: "a",
    needs: FULL,
    at: from,
    plan: { kind: "walk", target: { place: "desk" }, route: [from, to], walked: 0 },
  };
  const rows: LifeRow[] = [
    { id: "a", desk: to, group: "working" },
    { id: "b", desk: desk(3), group: "free" },
  ];
  const track = (world: World, extra: readonly { x: number; z: number }[] = [], seconds = 15) => {
    const random = seededRandom(1);
    let now = world;
    let closest = Infinity;
    for (let i = 0; i < seconds; i += 1) {
      now = step(now, rows, 1, random, 600, extra);
      const a = agent(now, "a").at;
      for (const other of [agent(now, "b").at, ...extra])
        closest = Math.min(closest, Math.hypot(a.x - other.x, a.z - other.z));
    }
    return { now, closest };
  };

  it("Nobody walks through anyone: an agent steps around another standing in its way, and still gets there", () => {
    const blocked = withAgent(withAgent(EMPTY_WORLD, walker), {
      id: "b",
      needs: FULL,
      at: standing,
      plan: { kind: "spot", spot: "sofa", seat: 0, left: 600, playing: false },
    });
    const { now, closest } = track(blocked);

    expect(closest).toBeGreaterThanOrEqual(0.3);
    expect(agent(now, "a").at).toEqual(to);
  });

  it("Pets go around people: an agent steps around you or a pet in its way", () => {
    const alone = withAgent(withAgent(EMPTY_WORLD, walker), {
      id: "b",
      needs: FULL,
      at: desk(3),
      plan: { kind: "desk", rest: 600 },
    });
    const { now, closest } = track(alone, [standing]);

    expect(closest).toBeGreaterThanOrEqual(0.3);
    expect(agent(now, "a").at).toEqual(to);
  });
});

describe("step: shifts you can see", () => {
  it("Clocking in: an off-shift agent who starts working walks in through the front door to its desk", () => {
    const off = step(EMPTY_WORLD, [lifeRow("a", "clocked_out", 3)], 0, seededRandom(1));
    const rows = [lifeRow("a", "calling_tool", 3)];
    const arriving = run(off, rows, 1);

    expect(where(agent(arriving, "a"))).toEqual({ place: "desk", walking: true });
    expect(Math.hypot(agent(arriving, "a").at.x - DOOR.x, agent(arriving, "a").at.z - DOOR.z)).toBeLessThan(
      2,
    );
    expect(agent(run(arriving, rows, 60), "a").at).toEqual(desk(3));
  });

  it("Clocking out: an agent going off shift walks out through the front door and leaves its chair empty", () => {
    const working = step(EMPTY_WORLD, [lifeRow("a", "calling_tool", 3)], 0, seededRandom(1));
    const rows = [lifeRow("a", "clocked_out", 3)];
    const leaving = run(working, rows, 1);

    expect(where(agent(leaving, "a"))).toEqual({ place: "door", walking: true });
    expect(where(agent(run(leaving, rows, 60), "a"))).toBeUndefined();
  });

  it("turns back to its desk when its shift comes back while it is walking out", () => {
    const working = step(EMPTY_WORLD, [lifeRow("a", "calling_tool", 3)], 0, seededRandom(1));
    const leaving = run(working, [lifeRow("a", "clocked_out", 3)], 2);
    const back = run(leaving, [lifeRow("a", "idle", 3)], 1);

    expect(where(agent(back, "a"))).toEqual({ place: "desk", walking: true });
  });
});

describe("step: desks that move", () => {
  it("walks a free or busy agent to its new desk when it is given another seat", () => {
    const start = step(
      EMPTY_WORLD,
      [lifeRow("a", "idle", 0), lifeRow("b", "calling_tool", 1)],
      0,
      seededRandom(1),
    );
    const rows = [lifeRow("a", "idle", 5), lifeRow("b", "calling_tool", 6)];
    const moved = run(start, rows, 1);

    expect(where(agent(moved, "a"))).toEqual({ place: "desk", walking: true });
    expect(where(agent(moved, "b"))).toEqual({ place: "desk", walking: true });
    expect(agent(run(moved, rows, 30), "b").at).toEqual(desk(6));
  });
});

describe("arriveNow (reduced motion)", () => {
  it("puts every walker where it was going at once", () => {
    const rows = [lifeRow("a", "calling_tool", 4)];
    const walking = run(atSpot("a", "park"), rows, 1);
    const arrived = arriveNow(walking, seededRandom(1));

    expect(agent(arrived, "a").at).toEqual(desk(4));
    expect(where(agent(arrived, "a"))).toEqual({ place: "desk", walking: false });
  });
});

describe("step: lunch", () => {
  /** Runs from `startMinute` (minutes after midnight) for `seconds`, and counts who is at which spot each second. */
  function lunchDay(startMinute: number, seconds: number, from: number, to: number): Map<string, number> {
    const rows = Array.from({ length: 6 }, (_, i) => lifeRow(`a${String(i)}`, "idle", i));
    const random = seededRandom(5);
    let world = step(EMPTY_WORLD, rows, 0, random, startMinute);
    const counts = new Map<string, number>();
    for (let i = 0; i < seconds; i += 1) {
      const minute = startMinute + i / 60;
      world = step(world, rows, 1, random, minute);
      if (minute < from || minute >= to) continue;
      for (const life of world.agents.values()) {
        const place = where(life);
        if (place && !place.walking && place.place !== "desk")
          counts.set(place.place, (counts.get(place.place) ?? 0) + 1);
      }
    }
    return counts;
  }

  it("Lunchtime: from 12:00 to 1:30 PM the lunch table is the most common spot", () => {
    const counts = lunchDay(11 * 60, 150 * 60, 12 * 60, 13 * 60 + 30);
    const lunch = counts.get("lunch") ?? 0;
    for (const [place, n] of counts) if (place !== "lunch") expect(lunch).toBeGreaterThan(n);
  });

  it("Lunch is a proper break: sitting down at the lunch table means a stay of ten to twenty minutes", () => {
    const walker: AgentLife = {
      id: "a",
      needs: FULL,
      at: { x: -18.1, z: 5.9 },
      plan: { kind: "walk", target: { place: "lunch", seat: 0 }, route: [{ x: -18.1, z: 5.85 }], walked: 0 },
    };
    const world = run({ wings: 0, agents: new Map([["a", walker]]) }, [lifeRow("a", "idle")], 1);
    const { plan } = agent(world, "a");

    expect(plan.kind === "spot" && plan.left >= 590 && plan.left <= 1200).toBe(true);
  });

  it("Lunch fills hunger", () => {
    const hungry: Needs = { ...FULL, hunger: 0.2 };
    const world = run(atSpot("a", "lunch", 0, hungry), [lifeRow("a", "idle")], 60);
    expect(agent(world, "a").needs.hunger).toBeGreaterThan(0.2);
  });

  it("A snack at the café: hunger goes up there too, but more slowly than at lunch", () => {
    const hungry: Needs = { ...FULL, hunger: 0.2, coffee: 0.2 };
    const cafe = agent(run(atSpot("a", "cafe", 0, hungry), [lifeRow("a", "idle")], 60), "a").needs.hunger;
    const lunch = agent(run(atSpot("a", "lunch", 0, hungry), [lifeRow("a", "idle")], 60), "a").needs.hunger;
    expect(cafe).toBeGreaterThan(0.2);
    expect(cafe).toBeLessThan(lunch);
  });

  it("Work still wins at lunch: an agent at the lunch table walks straight back to its desk", () => {
    const world = run(atSpot("a", "lunch"), [lifeRow("a", "calling_tool")], 1);
    expect(where(agent(world, "a"))).toEqual({ place: "desk", walking: true });
  });

  it("Eating lunch: sitting down at the lunch table brings a food bubble, and leaving takes it away", () => {
    const walker: AgentLife = {
      id: "a",
      needs: FULL,
      at: { x: -15.5, z: 12.5 },
      plan: {
        kind: "walk",
        target: { place: "lunch", seat: 0 },
        route: [
          { x: -15.5, z: 12.5 },
          { x: -18.1, z: 5.85 },
        ],
        walked: 0,
      },
    };
    const seated = run(withAgent(EMPTY_WORLD, walker), [lifeRow("a", "idle")], 10);
    expect(["sandwich", "ramen", "sushi"]).toContain(agent(seated, "a").food);

    const called = run(seated, [lifeRow("a", "calling_tool")], 1);
    expect(agent(called, "a").food).toBeUndefined();
  });

  it("no food anywhere else", () => {
    const world = run(atSpot("a", "cafe"), [lifeRow("a", "idle")], 30);
    expect(agent(world, "a").food).toBeUndefined();
  });
});

describe("a wish from free-time choices", () => {
  const free = [{ id: "sam", desk: { x: 0, z: 0 }, group: "free" as const }];
  const SPOT_WISH = { kind: "spot", spot: "games" } as const;
  const FLOOR_WISH = { kind: "floor", at: { x: 3.5, z: 2 }, bubble: "Stretching my legs" } as const;

  /** Sam waits at the desk with a wish and nothing urgent; time passes until Sam sets off. */
  function setOff(wish: AgentLife["wish"], needs: Needs = FULL, rows: readonly LifeRow[] = free) {
    let world = step(EMPTY_WORLD, rows, 0, () => 0.99);
    const sam = agent(world, "sam");
    world = {
      ...world,
      agents: new Map(world.agents).set("sam", { ...sam, needs, ...(wish === undefined ? {} : { wish }) }),
    };
    for (let i = 0; i < 200 && agent(world, "sam").plan.kind !== "walk"; i += 1) {
      world = step(world, rows, 1, () => 0.99, 10 * 60, []);
    }
    return world;
  }

  it("a wished-for spot is used for the next break when it has room and nothing is urgent", () => {
    const plan = agent(setOff(SPOT_WISH), "sam").plan;
    expect(plan.kind === "walk" && plan.target.place).toBe("games");
  });

  it("is used once: the wish is gone after the agent sets off", () => {
    expect(agent(setOff(SPOT_WISH), "sam").wish).toBeUndefined();
  });

  it("an activity with no place walks to a free spot on the floor, and then does it with its words", () => {
    let world = setOff(FLOOR_WISH);
    const walking = agent(world, "sam").plan;
    expect(walking.kind === "walk" && walking.target).toEqual({
      place: "doing",
      bubble: "Stretching my legs",
    });
    expect(where(agent(world, "sam"))).toEqual({ place: "doing", walking: true });
    for (let i = 0; i < 60 && agent(world, "sam").plan.kind === "walk"; i += 1) {
      world = step(world, free, 1, () => 0.99);
    }
    const doing = agent(world, "sam");
    expect(doing.plan).toMatchObject({ kind: "doing", bubble: "Stretching my legs" });
    expect(doing.at).toEqual({ x: 3.5, z: 2 });
    expect(where(doing)).toEqual({ place: "doing", walking: false });
  });

  it("an activity lasts at most two minutes, then the agent goes on as usual", () => {
    let world = setOff(FLOOR_WISH);
    for (let i = 0; i < 60 && agent(world, "sam").plan.kind === "walk"; i += 1) {
      world = step(world, free, 1, () => 0.99);
    }
    let seconds = 0;
    while (agent(world, "sam").plan.kind === "doing" && seconds < 400) {
      world = step(world, free, 1, () => 0.99);
      seconds += 1;
    }
    expect(seconds).toBeLessThanOrEqual(FREE_TIME.floorStaySeconds + 1);
    expect(agent(world, "sam").plan.kind).not.toBe("doing");
  });

  it("an urgent need hands over to the dice, and the wish is let go", () => {
    const starving: Needs = { ...FULL, hunger: 0.05 };
    const world = setOff(FLOOR_WISH, starving);
    const plan = agent(world, "sam").plan;
    expect(plan.kind === "walk" && plan.target.place).not.toBe("doing");
    expect(agent(world, "sam").wish).toBeUndefined();
  });

  it("a wish to be with a free teammate walks to stand beside them", () => {
    const rows = [
      { id: "sam", desk: { x: 0, z: 0 }, group: "free" as const },
      { id: "iris", desk: { x: 8, z: 0 }, group: "free" as const },
    ];
    let world = step(EMPTY_WORLD, rows, 0, () => 0.99);
    const sam = agent(world, "sam");
    const wish = { kind: "teammate", teammate: "iris", bubble: "Asking Iris about lunch" } as const;
    world = { ...world, agents: new Map(world.agents).set("sam", { ...sam, wish }) };
    // Iris stays at her desk: a long rest, so only Sam sets off.
    for (let i = 0; i < 200 && agent(world, "sam").plan.kind !== "walk"; i += 1) {
      world = step(world, rows, 1, () => 0.99);
    }
    const plan = agent(world, "sam").plan;
    expect(plan.kind === "walk" && plan.target).toEqual({
      place: "doing",
      bubble: "Asking Iris about lunch",
    });
    const end = plan.kind === "walk" ? plan.route.at(-1) : undefined;
    expect(Math.hypot((end?.x ?? 99) - 8, (end?.z ?? 99) - 0)).toBeLessThan(2.5);
  });

  it("a wish for a teammate who is not around is let go", () => {
    const wish = { kind: "teammate", teammate: "nobody", bubble: "Hello" } as const;
    const world = setOff(wish);
    expect(agent(world, "sam").wish).toBeUndefined();
    const plan = agent(world, "sam").plan;
    expect(plan.kind === "walk" && plan.target.place).not.toBe("doing");
  });

  it("work wins: a call to work clears the activity and the words, and the wish with it", () => {
    let world = setOff(FLOOR_WISH);
    for (let i = 0; i < 60 && agent(world, "sam").plan.kind === "walk"; i += 1) {
      world = step(world, free, 1, () => 0.99);
    }
    expect(agent(world, "sam").plan.kind).toBe("doing");
    const busy = [{ id: "sam", desk: { x: 0, z: 0 }, group: "working" as const }];
    world = step(world, busy, 1, () => 0.99);
    const plan = agent(world, "sam").plan;
    expect(plan.kind === "walk" && plan.target.place).toBe("desk");
  });

  it("a wish held by an agent who is called to work is dropped", () => {
    let world = step(EMPTY_WORLD, free, 0, () => 0.99);
    const sam = agent(world, "sam");
    world = { ...world, agents: new Map(world.agents).set("sam", { ...sam, wish: SPOT_WISH }) };
    const busy = [{ id: "sam", desk: { x: 0, z: 0 }, group: "working" as const }];
    world = step(world, busy, 1, () => 0.99);
    expect(agent(world, "sam").wish).toBeUndefined();
  });
});
