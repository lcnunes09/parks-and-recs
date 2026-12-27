import { describe, expect, it } from "vitest";
import {
  badgedIcon,
  BASE_TITLE,
  needsYouQueue,
  nextToShow,
  petLiesDown,
  petSits,
  showsLantern,
  tabTitle,
} from "./needs-you-alert.ts";

const waiting = (agentId: string, since: number) => ({ agentId, state: "blocked" as const, since });

describe("needsYouQueue: one order of who waits", () => {
  it("lists waiting agents longest first, then model questions, and counts them as Needs you does", () => {
    const queue = needsYouQueue(
      [waiting("reviewer", 300), waiting("builder", 100), { agentId: "qa", state: "idle" as const }],
      [{ agentId: "iris" }],
    );
    expect(queue.agents).toEqual(["builder", "reviewer", "iris"]);
    expect(queue.count).toBe(3);
  });

  it("a model note is not in the queue: it never counts toward the number, the lantern, the N key or the tab", () => {
    // The helper question still counts; a note has no way in, because the queue takes no notes.
    expect(needsYouQueue([{ agentId: "qa", state: "idle" as const }], [])).toEqual({ agents: [], count: 0 });
    expect(needsYouQueue([{ agentId: "qa", state: "idle" as const }], [{ agentId: "iris" }]).count).toBe(1);
  });

  it("counts the requests the owner chose to count, one each, and lists their agents once for the N key", () => {
    const idle = [{ agentId: "qa", state: "idle" as const }];
    const counted = [{ agentId: "leo" }, { agentId: "leo" }, { agentId: "kenji" }];
    const queue = needsYouQueue([waiting("builder", 100), ...idle], [], [], counted);
    expect(queue.count).toBe(4);
    expect(queue.agents).toEqual(["builder", "leo", "kenji"]);
    // Nothing passed (the default: requests are not counted) changes nothing.
    expect(needsYouQueue([waiting("builder", 100), ...idle], [], [], [])).toEqual({
      agents: ["builder"],
      count: 1,
    });
  });

  it("is empty when nothing waits", () => {
    expect(needsYouQueue([{ agentId: "qa", state: "idle" as const }], [])).toEqual({
      agents: [],
      count: 0,
    });
  });
});

describe("nextToShow: the N key's order", () => {
  const queue = ["builder", "reviewer"];
  it("starts with the longest wait", () => {
    expect(nextToShow(queue, undefined)).toBe("builder");
  });
  it("moves to the next one and starts again after the last", () => {
    expect(nextToShow(queue, "builder")).toBe("reviewer");
    expect(nextToShow(queue, "reviewer")).toBe("builder");
  });
  it("starts from the first when the open card is someone not waiting", () => {
    expect(nextToShow(queue, "qa")).toBe("builder");
  });
  it("shows nobody when nobody waits", () => {
    expect(nextToShow([], "builder")).toBeUndefined();
  });
});

describe("tabTitle", () => {
  it("leads with the count while something waits", () => {
    expect(tabTitle(2)).toBe("(2) Parks & Recs office");
    expect(tabTitle(12)).toBe("(12) Parks & Recs office");
  });
  it("goes back to normal with nothing waiting", () => {
    expect(tabTitle(0)).toBe(BASE_TITLE);
  });
});

describe("badgedIcon", () => {
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64"/></svg>';
  const decoded = (url: string) => decodeURIComponent(url.replace("data:image/svg+xml,", ""));

  it("adds a round badge with the number to the office icon", () => {
    const icon = decoded(badgedIcon(svg, 2) ?? "");
    expect(icon).toContain("<circle");
    expect(icon).toContain(">2</text>");
    expect(icon.endsWith("</svg>")).toBe(true);
  });
  it('shows "9+" above nine', () => {
    expect(decoded(badgedIcon(svg, 12) ?? "")).toContain(">9+</text>");
  });
  it("has no badge with nothing waiting", () => {
    expect(badgedIcon(svg, 0)).toBeUndefined();
  });
  it("leaves an icon that is not an SVG alone", () => {
    expect(badgedIcon("not an icon", 3)).toBeUndefined();
  });
});

describe("showsLantern", () => {
  it("An agent starts waiting: its desk gets the lantern while the switch is on", () => {
    expect(showsLantern({ state: "blocked" }, true)).toBe(true);
    expect(showsLantern({ state: "blocked" }, false)).toBe(false);
  });
  it("Working agents have no lantern", () => {
    for (const state of ["calling_tool", "thinking", "idle", "done", "handoff"] as const) {
      expect(showsLantern({ state }, true)).toBe(false);
    }
  });
});

describe("Pixel at a waiting desk", () => {
  const errand = { plan: { kind: "tell" as const, route: [{ x: 0, z: 0 }], walked: 0 } };
  it("sits up beside the desk", () => {
    expect(petSits(errand)).toBe(true);
    expect(petLiesDown(errand, false)).toBe(false);
  });
  it("Reduced motion: is shown asleep beside it", () => {
    expect(petLiesDown(errand, true)).toBe(true);
  });
  it("a napping pet always lies down", () => {
    expect(petLiesDown({ plan: { kind: "nap", left: 10 } }, false)).toBe(true);
  });
});
