import { describe, expect, it } from "vitest";
import { CLOUD_DESKS, cloudCrewRows, inTheCloud, isCloudCrew, placeOf } from "./cloud-crew.ts";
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

  it("names each member after its session, else its project, and seats them in arrival order", () => {
    const rows = cloudCrewRows([
      cloud("aaaa", { sessionName: "Fix login" }),
      { agentId: "builder", state: "idle" },
      cloud("bbbb", { project: "website" }),
      cloud("cccc"),
    ]);

    expect(rows.map((r) => [r.agentId, r.title, r.cloudDesk])).toEqual([
      ["cloud:aaaa", "Fix login", 0],
      ["cloud:bbbb", "website", 1],
      ["cloud:cccc", "Cloud session", 2],
    ]);
    expect(rows[0]?.member).toMatchObject({ kind: "cloud-session", role: "Cloud crew", desk: [] });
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
});
