import { afterEach, describe, expect, it, vi } from "vitest";
import { EMPTY_WORLD, lifeView, START_CEO, startPets, type LifeView } from "@parks-and-recs/core";
import type { OfficeApp } from "./office-app.ts";
import { parseWalk } from "./live-window.ts";
import { eventually, liveOffice, openLiveWindow } from "../test-support/live-office.ts";

const apps: OfficeApp[] = [];
afterEach(async () => {
  for (const app of apps.splice(0)) await app.close();
});

const VIEW: LifeView = {
  tick: 100,
  wings: 0,
  agents: [],
  pets: startPets(),
  ceo: START_CEO,
  speaking: [],
};

async function officeWithLife() {
  const life = { view: vi.fn(() => VIEW), walk: vi.fn() };
  const office = await liveOffice({ life });
  apps.push(office.app);
  return { ...office, life };
}

describe("office life in the windows", () => {
  it("A refresh: a window that opens gets office life as it is now, in the snapshot", async () => {
    const { port } = await officeWithLife();
    const { received } = await openLiveWindow(port);

    await eventually(() => {
      expect(received[0]).toMatchObject({ type: "snapshot", life: VIEW });
    });
  });

  it("Two tabs: every open window gets each second the office lives", async () => {
    const { port, bus } = await officeWithLife();
    const one = await openLiveWindow(port);
    const two = await openLiveWindow(port);
    await eventually(() => {
      expect(one.received).toHaveLength(1);
      expect(two.received).toHaveLength(1);
    });

    const next = { ...VIEW, tick: 101 };
    bus.publish({ kind: "life_lived", life: next, at: 101_000, moves: [], said: [] });

    await eventually(() => {
      expect(one.received[1]).toEqual({ type: "life", life: next });
      expect(two.received[1]).toEqual({ type: "life", life: next });
    });
  });

  it("You walk: a window's click is handed to the office's life", async () => {
    const { port, life } = await officeWithLife();
    const { socket, received } = await openLiveWindow(port);
    await eventually(() => {
      expect(received).toHaveLength(1);
    });

    socket.send(JSON.stringify({ type: "walk", place: "cafe" }));
    socket.send(JSON.stringify({ type: "walk", to: { x: 2, z: -3 } }));

    await eventually(() => {
      expect(life.walk).toHaveBeenCalledWith({ place: "cafe" });
    });
    // The second click came straight after the first, faster than anyone clicks: it is ignored.
    expect(life.walk).toHaveBeenCalledTimes(1);
  });

  it("an office without life sends no life, and ignores walks", async () => {
    const office = await liveOffice();
    apps.push(office.app);
    const { socket, received } = await openLiveWindow(office.port);
    await eventually(() => {
      expect(received).toHaveLength(1);
    });
    socket.send(JSON.stringify({ type: "walk", place: "cafe" }));

    expect(received[0]).not.toHaveProperty("life");
  });

  it("works with a real frame from the office's day", () => {
    const view = lifeView({
      tick: 1,
      officeSeed: "office",
      seed: 1,
      random: 1,
      states: new Map(),
      world: EMPTY_WORLD,
      pets: startPets(),
      ceo: START_CEO,
      chats: { running: new Map(), waits: new Map(), solos: new Map(), count: 0 },
      setOff: false,
      waitingSince: new Map(),
      pixelAlert: true,
    });
    expect(JSON.parse(JSON.stringify({ type: "life", life: view }))).toEqual({ type: "life", life: view });
  });
});

describe("parseWalk", () => {
  const walk = (message: unknown) => parseWalk(JSON.stringify(message));

  it("accepts a point on the floor, as plain numbers", () => {
    expect(walk({ type: "walk", to: { x: 2.5, z: -3 } })).toEqual({ to: { x: 2.5, z: -3 } });
  });

  it("accepts one of your places", () => {
    expect(walk({ type: "walk", place: "desk" })).toEqual({ place: "desk" });
    expect(walk({ type: "walk", place: "cafe" })).toEqual({ place: "cafe" });
  });

  it("keeps only the point, never anything else the window sent", () => {
    expect(walk({ type: "walk", to: { x: 1, z: 1, note: "hello" }, extra: true })).toEqual({
      to: { x: 1, z: 1 },
    });
  });

  it.each([
    ["another type", { type: "banter", place: "cafe" }],
    ["an unknown place", { type: "walk", place: "roof" }],
    ["a place that is not text", { type: "walk", place: 3 }],
    ["text for a number", { type: "walk", to: { x: "1", z: 0 } }],
    ["a point far off the grounds", { type: "walk", to: { x: 5_000, z: 0 } }],
    ["no point and no place", { type: "walk" }],
    ["a built-in name", { type: "walk", place: "toString" }],
  ])("ignores %s", (_why, message) => {
    expect(walk(message)).toBeUndefined();
  });

  it("ignores a number too big to be real, which JSON reads as infinity", () => {
    expect(parseWalk('{"type":"walk","to":{"x":1e400,"z":0}}')).toBeUndefined();
  });

  it("ignores text that is not JSON", () => {
    expect(parseWalk("walk to the café")).toBeUndefined();
  });
});
