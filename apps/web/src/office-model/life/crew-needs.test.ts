import { describe, expect, it } from "vitest";
import { stepCrewNeeds } from "./crew-needs.ts";
import { FULL } from "./needs.ts";

const HOUR = 3600;

describe("Cloud crew needs", () => {
  it("starts a new member full", () => {
    const next = stepCrewNeeds(new Map(), [{ agentId: "cloud:a", busy: false }], 0);
    expect(next.get("cloud:a")).toEqual(FULL);
  });

  it("Need bars: a member at work uses up its needs, the same way a team member does", () => {
    const next = stepCrewNeeds(new Map(), [{ agentId: "cloud:a", busy: true }], HOUR);
    const needs = next.get("cloud:a");

    expect(needs?.coffee).toBeCloseTo(0.6);
    expect(needs?.company).toBeCloseTo(0.8);
  });

  it("a member with nothing to do rests at its desk, and its needs slowly come back", () => {
    const tired = new Map([["cloud:a", { energy: 0.2, coffee: 0.2, hunger: 0.2, fun: 0.2, company: 0.2 }]]);
    const next = stepCrewNeeds(tired, [{ agentId: "cloud:a", busy: false }], 600);
    const needs = next.get("cloud:a");

    expect(needs?.energy).toBeGreaterThan(0.2);
    expect(needs?.energy).toBeLessThan(1);
  });

  it("forgets members who left", () => {
    const before = new Map([["cloud:gone", FULL]]);
    expect(stepCrewNeeds(before, [], 1).has("cloud:gone")).toBe(false);
  });
});
