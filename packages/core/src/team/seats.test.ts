import { describe, expect, it } from "vitest";
import { assignSeats, FIRST_HIRE_SEAT, seatTeam } from "./seats.ts";

const none = new Map<string, number>();

describe("assignSeats", () => {
  it("gives the starting crew the desks in their own areas", () => {
    const seats = assignSeats(["builder", "spec-writer", "release-keeper"], none);

    expect(seats).toEqual(
      new Map([
        ["builder", 4],
        ["spec-writer", 2],
        ["release-keeper", 7],
      ]),
    );
  });

  it("seats a new hire in the new-hires pod, from the first free desk", () => {
    const seats = assignSeats(["builder", "designer-two", "researcher"], none);

    expect(seats.get("designer-two")).toBe(FIRST_HIRE_SEAT);
    expect(seats.get("researcher")).toBe(FIRST_HIRE_SEAT + 1);
  });

  it("never moves an agent who already has a desk, even if the roster order changes", () => {
    const remembered = new Map([
      ["researcher", 8],
      ["designer-two", 9],
    ]);

    const seats = assignSeats(["designer-two", "researcher"], remembered);

    expect(seats.get("researcher")).toBe(8);
    expect(seats.get("designer-two")).toBe(9);
  });

  it("leaves a removed agent's desk empty, so nobody else moves, and gives it to the next hire", () => {
    const before = assignSeats(["a-one", "a-two", "a-three"], none);
    const afterRemoval = assignSeats(["a-one", "a-three"], before);

    expect(afterRemoval).toEqual(
      new Map([
        ["a-one", 8],
        ["a-three", 10],
      ]),
    );
    expect(assignSeats(["a-one", "a-three", "a-four"], afterRemoval).get("a-four")).toBe(9);
  });

  it("does not let a returning starter take a desk someone else already has", () => {
    const remembered = new Map([["hire", 4]]);

    const seats = assignSeats(["hire", "builder"], remembered);

    expect(seats.get("hire")).toBe(4);
    expect(seats.get("builder")).toBe(FIRST_HIRE_SEAT);
  });

  it("ignores a remembered desk that is not a real slot, and two agents remembered at one desk", () => {
    const remembered = new Map([
      ["x-one", -1],
      ["x-two", 8],
      ["x-three", 8],
    ]);

    const seats = assignSeats(["x-one", "x-two", "x-three"], remembered);

    expect(seats).toEqual(
      new Map([
        ["x-two", 8],
        ["x-one", 9],
        ["x-three", 10],
      ]),
    );
  });
});

describe("seatTeam", () => {
  it("adds each agent's desk to the team list and returns the seats to remember", () => {
    const team = [
      { agentId: "builder", title: "Builder", kind: "claude-code-subagent", desk: [] },
      { agentId: "new-hire", title: "New hire", kind: "claude-code-subagent", desk: [] },
    ];

    const { team: seated, seats } = seatTeam(team, none);

    expect(seated.map((m) => [m.agentId, m.seat])).toEqual([
      ["builder", 4],
      ["new-hire", 8],
    ]);
    expect(seats.get("new-hire")).toBe(8);
  });
});
