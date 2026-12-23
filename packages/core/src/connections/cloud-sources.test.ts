import { describe, expect, it } from "vitest";
import { cloudSourcesFrom } from "./cloud-sources.ts";

const MIN = 60_000;
const session = (over: Record<string, unknown>) => ({ project: "p", lastEventAt: 10 * MIN, ...over });

describe("what the cloud sessions say about environments and projects", () => {
  it("reads each environment's last news, to the minute, and the cloud projects heard from", () => {
    const sources = cloudSourcesFrom([
      session({ runsIn: "cloud", cloudEnv: "Default", project: "hub-site", lastEventAt: 10 * MIN + 17_000 }),
      session({ runsIn: "cloud", cloudEnv: "Default", project: "hub-site", lastEventAt: 12 * MIN + 59_000 }),
      session({ runsIn: "cloud", cloudEnv: "Research", project: "notes", lastEventAt: 5 * MIN }),
      session({ runsIn: "terminal", project: "parks-and-recs" }),
    ]);
    expect(sources.environmentLastHeard).toEqual({ Default: 12 * MIN, Research: 5 * MIN });
    expect(sources.seenEnvironments).toEqual(["Default", "Research"]);
    expect(sources.cloudProjects).toEqual(["hub-site", "notes"]);
  });

  it("never lists a computer thread, or a cloud thread with no environment name, as an environment", () => {
    const sources = cloudSourcesFrom([
      session({ runsIn: "cloud", project: "hub-site" }),
      session({ runsIn: "terminal", cloudEnv: "Sneaky" }),
    ]);
    expect(sources.seenEnvironments).toEqual([]);
    expect(sources.cloudProjects).toEqual(["hub-site"]);
  });

  it("is safe with an environment named like an object key", () => {
    const sources = cloudSourcesFrom([session({ runsIn: "cloud", cloudEnv: "__proto__" })]);
    expect(Object.keys(sources.environmentLastHeard)).toEqual(["__proto__"]);
    expect(({} as Record<string, unknown>)["polluted"]).toBeUndefined();
  });
});

describe("the cloud projects whose threads state their name (report-project-name-for-every-thread)", () => {
  it("lists a cloud project once when a thread of it stated its own name", () => {
    const sources = cloudSourcesFrom([
      session({ runsIn: "cloud", project: "Next game", statedProject: "Next game" }),
      session({ runsIn: "cloud", project: "Next game", statedProject: "Next game" }),
      session({ runsIn: "cloud", project: "unknown" }),
      session({ runsIn: "terminal", project: "Local", statedProject: "Local" }),
    ]);
    expect(sources.cloudProjectsStatingName).toEqual(["Next game"]);
    expect(sources.cloudProjects).toEqual(["Next game", "unknown"]);
  });
});
