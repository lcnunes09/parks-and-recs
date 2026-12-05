import { describe, expect, it } from "vitest";
import {
  CLOUD_DESKS,
  CLOUD_NAMES,
  PATIO_CENTRE,
  cloudCrewRows,
  inTheCloud,
  isCloudCrew,
  placeOf,
} from "./cloud-crew.ts";
import { furnitureFor, insideAny } from "./life/obstacles.ts";
import { placeForSeat } from "./places.ts";
import type { AgentView } from "./status.ts";

const cloud = (id: string, view: Partial<AgentView> = {}): AgentView => ({
  agentId: `cloud:${id}`,
  state: "thinking",
  runsIn: "cloud",
  ...view,
});

describe("Cloud crew", () => {
  it("knows a Cloud crew member by its id", () => {
    expect(isCloudCrew("cloud:a1b2c3d4")).toBe(true);
    expect(isCloudCrew("builder")).toBe(false);
  });

  it("has six desks on the patio in front of the office, clear of the furniture and the front path", () => {
    expect(CLOUD_DESKS).toHaveLength(6);
    const furniture = furnitureFor(0);
    for (const desk of CLOUD_DESKS) {
      expect(desk.area).toBe("cloud-crew");
      expect(desk.z).toBeGreaterThan(13);
      expect(insideAny(desk, furniture, 0.2)).toBe(false);
    }
  });

  it("gives each member a name of its own, with its project as the job, and seats them in arrival order", () => {
    const rows = cloudCrewRows([
      cloud("aaaa", { sessionName: "Fix login", project: "parks-and-recs" }),
      { agentId: "builder", state: "idle" },
      cloud("bbbb", { project: "website" }),
      cloud("cccc"),
    ]);

    expect(rows.map((r) => r.cloudDesk)).toEqual([0, 1, 2]);
    for (const row of rows) expect(CLOUD_NAMES).toContain(row.member.name);
    expect(rows.map((r) => r.member.title)).toEqual(["parks-and-recs", "website", "Cloud session"]);
    expect(rows[0]?.member).toMatchObject({
      kind: "cloud-session",
      role: "Cloud crew · Fix login",
      desk: [],
    });
    expect(rows[1]?.member.role).toBe("Cloud crew");
  });

  it("Four cloud threads on one project: four different names, never a team member's", () => {
    const rows = cloudCrewRows(
      ["a1b2c3d4", "e5f6a7b8", "c9d0e1f2", "a3b4c5d6"].map((id) => cloud(id, { project: "parks-and-recs" })),
    );
    const names = rows.map((r) => r.member.name);

    expect(new Set(names).size).toBe(4);
    for (const name of ["Sam", "Iris", "Amara", "Leo", "Priya", "Kenji", "Rosa", "Otto"])
      expect(names).not.toContain(name);
  });

  it("keeps a member's name when others come and go", () => {
    const before = cloudCrewRows([cloud("aaaa"), cloud("bbbb")]);
    const after = cloudCrewRows([cloud("zzzz"), cloud("bbbb")]);

    expect(after.find((r) => r.agentId === "cloud:bbbb")?.member.name).toBe(
      before.find((r) => r.agentId === "cloud:bbbb")?.member.name,
    );
  });

  it("Gone quiet: a member the office says has left gets no desk, and the next one moves up", () => {
    const rows = cloudCrewRows([cloud("aaaa", { state: "clocked_out" }), cloud("bbbb")]);

    expect(rows.map((r) => [r.agentId, r.cloudDesk])).toEqual([["cloud:bbbb", 0]]);
  });

  it("never seats more than six", () => {
    const rows = cloudCrewRows(Array.from({ length: 8 }, (_, i) => cloud(String(i))));

    expect(rows).toHaveLength(6);
  });

  it("puts Cloud crew at their patio desk and everyone else at their own seat", () => {
    const [member] = cloudCrewRows([cloud("aaaa")]);
    if (!member) throw new Error("no member");

    expect(placeOf(member)).toEqual(CLOUD_DESKS[0]);
    expect(placeOf({ cloudDesk: undefined, member: { seat: 3 } })).toEqual(placeForSeat(3));
  });

  it('shows the "In the cloud" chip on a roster agent working in the cloud, not on the Cloud crew', () => {
    const [member] = cloudCrewRows([cloud("aaaa")]);

    expect(inTheCloud({ runsIn: "cloud" })).toBe(true);
    expect(inTheCloud({ runsIn: "terminal" })).toBe(false);
    expect(inTheCloud({})).toBe(false);
    expect(member && inTheCloud(member)).toBe(false);
  });

  it("knows the middle of the patio, for the camera to look at", () => {
    const xs = CLOUD_DESKS.map((d) => d.x);
    expect(PATIO_CENTRE.x).toBeCloseTo((Math.min(...xs) + Math.max(...xs)) / 2);
    expect(PATIO_CENTRE.z).toBeCloseTo(CLOUD_DESKS[0]?.z ?? 0);
  });
});
