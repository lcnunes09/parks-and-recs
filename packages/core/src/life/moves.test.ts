import { describe, expect, it } from "vitest";
import { FULL } from "./needs.ts";
import { movesBetween, moveWords } from "./moves.ts";
import type { SpotId } from "./spots.ts";
import type { AgentLife, Plan, World } from "./step.ts";

const life = (id: string, plan: Plan): AgentLife => ({ id, needs: FULL, at: { x: 0, z: 0 }, plan });
const desk = (id: string) => life(id, { kind: "desk", rest: undefined });
const at = (id: string, spot: SpotId, playing = false) =>
  life(id, { kind: "spot", spot, seat: 0, left: 60, playing });
const walking = (id: string, spot: SpotId) =>
  life(id, { kind: "walk", target: { place: spot, seat: 1 }, route: [], walked: 0 });
const away = (id: string) => life(id, { kind: "away" });
const world = (...agents: AgentLife[]): World => ({
  wings: 0,
  agents: new Map(agents.map((a) => [a.id, a])),
});
const NAMES = new Map([
  ["builder", "Leo"],
  ["qa", "Kenji"],
  ["spec-writer", "Iris"],
  ["inbox-manager", "Otto"],
]);
const nameOf = (id: string) => NAMES.get(id) ?? id;

describe("movesBetween: what really happened in office life", () => {
  it("A coffee break: an agent arriving at a spot", () => {
    const moves = movesBetween(world(walking("spec-writer", "cafe")), world(at("spec-writer", "cafe")));
    expect(moves).toEqual([{ kind: "went", agent: "spec-writer", spot: "cafe" }]);
    expect(moves.map((m) => moveWords(m, nameOf))).toEqual(["Iris went to the café"]);
  });

  it("says nothing while someone stays put, or on the first picture", () => {
    expect(movesBetween(world(at("spec-writer", "cafe")), world(at("spec-writer", "cafe")))).toEqual([]);
    expect(movesBetween(world(), world(at("spec-writer", "cafe"), away("inbox-manager")))).toEqual([]);
  });

  it("a ping-pong game starting, once for the pair", () => {
    const moves = movesBetween(
      world(at("builder", "games"), at("qa", "games")),
      world(at("builder", "games", true), at("qa", "games", true)),
    );
    expect(moves).toEqual([{ kind: "ping-pong", agent: "builder", with: "qa" }]);
    expect(moves.map((m) => moveWords(m, nameOf))).toEqual(["Leo and Kenji started ping-pong"]);
  });

  it("clocking out and back in", () => {
    const out = movesBetween(world(desk("inbox-manager")), world(away("inbox-manager")));
    const back = movesBetween(world(away("inbox-manager")), world(desk("inbox-manager")));
    expect([...out, ...back].map((m) => moveWords(m, nameOf))).toEqual([
      "Otto clocked out",
      "Otto clocked in",
    ]);
  });

  it("Ping-pong?: someone setting off to join a teammate at a spot is that teammate's invite", () => {
    const moves = movesBetween(
      world(at("qa", "games"), desk("builder")),
      world(at("qa", "games"), walking("builder", "games")),
    );
    expect(moves).toEqual([{ kind: "invite", agent: "qa", with: "builder", spot: "games" }]);
  });

  it("is no invite when nobody is at the spot yet", () => {
    expect(movesBetween(world(desk("builder")), world(walking("builder", "cafe")))).toEqual([]);
  });
});
