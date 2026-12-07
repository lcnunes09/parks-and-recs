import { describe, expect, it } from "vitest";
import {
  lifeView,
  START_CEO,
  nextFrame,
  startFrame,
  tickOf,
  type DaySettings,
  type LifeFrame,
  type LifeInput,
} from "@parks-and-recs/core";
import type { WalkTo } from "../live/office-connection.ts";
import { createLifeStore, showLifeFrom } from "./life-store.ts";

// Real frames from the office's own rules, so these tests show what a window really receives.
const settings: DaySettings = { seats: new Map([["builder", 4]]), canTalk: false };
const TEN_AM = new Date(2026, 11, 7, 10, 0, 0).getTime();
const first = startFrame(tickOf(TEN_AM), "office", settings);
const after = (frame: LifeFrame, inputs: readonly LifeInput[] = []) =>
  nextFrame(frame, inputs, settings).frame;

function viewer() {
  const sent: WalkTo[] = [];
  let live = true;
  const life = createLifeStore({
    walk: (to) => {
      if (!live) return false;
      sent.push(to);
      return true;
    },
  });
  return {
    life,
    sent,
    goOffline: () => {
      live = false;
    },
  };
}

describe("life store (the page only shows the office's life)", () => {
  it("starts with nobody, two sleeping pets and you at your desk, until the office sends a frame", () => {
    const { life } = viewer();
    const state = life.getState();

    expect(state.tick).toBeUndefined();
    expect(state.world.agents.size).toBe(0);
    expect(state.pets.map((pet) => pet.id)).toEqual(["pixel", "mochi"]);
    expect(state.ceo.plan).toEqual(START_CEO.plan);
  });

  it("A refresh: draws the office's frame as it is, everyone where the office has them", () => {
    const { life } = viewer();
    const frame = after(first);
    life.getState().show(lifeView(frame));

    const state = life.getState();
    expect(state.tick).toBe(frame.tick);
    expect(state.world.wings).toBe(frame.world.wings);
    expect(state.world.agents.get("builder")).toEqual(frame.world.agents.get("builder"));
    expect(state.ceo).toEqual(frame.ceo);
    expect(state.pets).toEqual(frame.pets);
  });

  it("shows who is speaking and what they say", () => {
    const { life } = viewer();
    life.getState().show({ ...lifeView(first), speaking: [{ speaker: "builder", text: "Coffee?" }] });

    expect(life.getState().speaking.get("builder")).toBe("Coffee?");
  });

  it("keeps the newest second: a frame that arrives late, after a newer one, is not drawn", () => {
    const { life } = viewer();
    const one = after(first);
    const two = after(one);
    life.getState().show(lifeView(two));
    const shown = life.getState();
    life.getState().show(lifeView(one));

    expect(life.getState()).toBe(shown);
  });

  it("You walk: sends your click to the office, and you move when the office's next second says so", () => {
    const { life, sent } = viewer();
    life.getState().show(lifeView(first));
    life.getState().walkTo({ x: 2, z: 3 });
    life.getState().walkToPlace("cafe");

    expect(sent).toEqual([{ to: { x: 2, z: 3 } }, { place: "cafe" }]);
    // Nothing moves here on its own: the office decides, so every window shows the same walk.
    expect(life.getState().ceo).toEqual(first.ceo);

    const walked = after(first, [{ at: TEN_AM, id: "walk:1", kind: "walk", place: "cafe" }]);
    life.getState().show(lifeView(walked));
    expect(life.getState().ceo.plan).toMatchObject({ kind: "walk", place: "cafe" });
  });

  it("While the office is away, a click sends nothing and nothing moves", () => {
    const { life, sent, goOffline } = viewer();
    goOffline();
    life.getState().walkToPlace("cafe");

    expect(sent).toEqual([]);
    expect(life.getState().ceo.plan).toEqual(START_CEO.plan);
  });

  it("without an office to send to (tests, the still room), a click does nothing", () => {
    const life = createLifeStore();
    life.getState().walkTo({ x: 1, z: 1 });

    expect(life.getState().ceo.plan).toEqual(START_CEO.plan);
  });
});

describe("showLifeFrom", () => {
  it("draws the life in the office's picture and in each second, and ignores everything else", () => {
    const { life } = viewer();
    const one = after(first);
    showLifeFrom({ type: "snapshot", agents: [], team: [], life: lifeView(first) }, life);
    expect(life.getState().tick).toBe(first.tick);

    showLifeFrom({ type: "status", status: "live" }, life);
    showLifeFrom({ type: "snapshot", agents: [], team: [] }, life);
    expect(life.getState().tick).toBe(first.tick);

    showLifeFrom({ type: "life", life: lifeView(one) }, life);
    expect(life.getState().tick).toBe(one.tick);
  });
});
