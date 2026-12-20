import { describe, expect, it } from "vitest";
import { cloudHearing } from "./cloud-hearing.ts";

const NOW = Date.parse("2026-12-20T06:00:00Z");
const MINUTE = 60_000;
const ago = (minutes: number) => NOW - minutes * MINUTE;

describe("cloudHearing: what the office heard from cloud threads in the last hour", () => {
  it("counts each cloud thread heard in the last hour under its project", () => {
    const hearing = cloudHearing(
      [
        { project: "garden", runsIn: "cloud", lastEventAt: ago(2) },
        { project: "garden", runsIn: "cloud", lastEventAt: ago(10) },
        { project: "kitchen", runsIn: "cloud", lastEventAt: ago(5) },
      ],
      NOW,
    );
    expect(hearing.heard).toBe(3);
    expect(hearing.projects).toEqual([
      { project: "garden", heard: 2, hidden: 0 },
      { project: "kitchen", heard: 1, hidden: 0 },
    ]);
    expect(hearing.hidden).toEqual({ quiet: 0, chat: 0 });
    expect(hearing.silent).toEqual([]);
  });

  it("leaves out work on a computer and threads not heard for an hour", () => {
    const hearing = cloudHearing(
      [
        { project: "garden", lastEventAt: ago(1) },
        { project: "garden", runsIn: "computer", lastEventAt: ago(1) },
        { project: "garden", runsIn: "cloud", lastEventAt: ago(61) },
      ],
      NOW,
    );
    expect(hearing.heard).toBe(0);
    expect(hearing.projects).toEqual([]);
  });

  it("lists a project heard before but not in the last hour as silent, with when it was last heard", () => {
    const hearing = cloudHearing(
      [
        { project: "next-game", runsIn: "cloud", lastEventAt: ago(300) },
        { project: "next-game", runsIn: "cloud", lastEventAt: ago(200) },
        { project: "garden", runsIn: "cloud", lastEventAt: ago(2) },
        { project: "desk", runsIn: "local", lastEventAt: ago(500) },
      ],
      NOW,
    );
    expect(hearing.silent).toEqual([{ project: "next-game", lastHeardAt: NOW - 200 * MINUTE }]);
  });

  it("says a thread silent for 30 minutes is heard but not drawn, and why", () => {
    const hearing = cloudHearing(
      [
        { project: "garden", runsIn: "cloud", lastEventAt: ago(29) },
        { project: "garden", runsIn: "cloud", lastEventAt: ago(31) },
      ],
      NOW,
    );
    expect(hearing.projects).toEqual([{ project: "garden", heard: 2, hidden: 1 }]);
    expect(hearing.hidden).toEqual({ quiet: 1, chat: 0 });
  });

  it("says a project's own chat is heard but is not a thread", () => {
    const hearing = cloudHearing(
      [{ project: "garden", runsIn: "cloud", chat: true, lastEventAt: ago(1) }],
      NOW,
    );
    expect(hearing.projects).toEqual([{ project: "garden", heard: 1, hidden: 1 }]);
    expect(hearing.hidden).toEqual({ quiet: 0, chat: 1 });
  });

  it("names a hidden thread by one reason only, the chat first", () => {
    const hearing = cloudHearing(
      [{ project: "garden", runsIn: "cloud", chat: true, lastEventAt: ago(45) }],
      NOW,
    );
    expect(hearing.hidden).toEqual({ quiet: 0, chat: 1 });
  });

  it("keeps the list short and never carries more than names and counts", () => {
    const many = Array.from({ length: 40 }, (_, i) => ({
      project: `p${String(i).padStart(2, "0")}`,
      runsIn: "cloud",
      lastEventAt: ago(1),
    }));
    const hearing = cloudHearing(many, NOW);
    expect(hearing.heard).toBe(40);
    expect(hearing.projects).toHaveLength(20);
    expect(Object.keys(hearing).sort()).toEqual(["heard", "hidden", "projects", "silent"]);
  });
});
