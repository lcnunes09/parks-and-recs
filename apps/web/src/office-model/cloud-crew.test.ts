import { describe, expect, it } from "vitest";
import { inTheCloud, onlyCloud, placeOf, placesWords } from "./cloud-crew.ts";
import { placeForSeat } from "@parks-and-recs/core";

describe("cloud work at the team's desks", () => {
  it("A thread on your phone: the teammate works at their own seat, wherever the work runs", () => {
    expect(placeOf({ member: { seat: 3 } })).toEqual(placeForSeat(3));
  });

  it("shows the small cloud chip only while the work runs in the cloud", () => {
    expect(inTheCloud({ runsIn: "cloud" })).toBe(true);
    expect(inTheCloud({ runsIn: "terminal" })).toBe(false);
    expect(inTheCloud({})).toBe(false);
  });
});

describe("onlyCloud (a cloud thread runs no status line)", () => {
  it("is true when work runs only in the cloud", () => {
    expect(onlyCloud([{ runsIn: "cloud" }, {}])).toBe(true);
  });

  it("is false when a terminal session is open, when nothing runs, and with no agents", () => {
    expect(onlyCloud([{ runsIn: "cloud" }, { runsIn: "terminal" }])).toBe(false);
    expect(onlyCloud([{}, {}])).toBe(false);
    expect(onlyCloud([])).toBe(false);
  });
});

describe("the card's list of sessions", () => {
  it("Cloud and laptop: names each place with its status, one line each", () => {
    expect(
      placesWords([
        { device: "Home-PC", state: "calling_tool" },
        { cloud: true, state: "thinking" },
      ]),
    ).toEqual(["Home-PC: Working", "Claude's cloud: Thinking"]);
  });

  it("Two cloud threads: each says Claude's cloud, with the environment when it is named", () => {
    expect(
      placesWords([
        { cloud: true, cloudEnv: "Default", state: "blocked" },
        { cloud: true, state: "thinking" },
      ]),
    ).toEqual(["Claude's cloud · Default: Waiting for you", "Claude's cloud: Thinking"]);
  });

  it("calls a session with no computer name This computer", () => {
    expect(placesWords([{ state: "idle" }])).toEqual(["This computer: Free"]);
  });
});
