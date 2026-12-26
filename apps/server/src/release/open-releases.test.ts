import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { InProcessEventBus } from "../bus/in-process-event-bus.ts";
import type { OfficeMessage } from "../bus/office-messages.ts";
import { AddedProjects } from "./added-projects.ts";
import { openReleases } from "./open-releases.ts";

describe("opening Rosa's door", () => {
  const bus = new InProcessEventBus<OfficeMessage>();

  it("is off when the key file is missing", () => {
    const rosa = { appId: "1", keyFile: join(tmpdir(), "no-such-rosa.pem"), repos: ["o/r"] };
    expect(openReleases(rosa, ":memory:", bus, () => 1)).toBeUndefined();
  });

  it("opens with the key file, an empty board and no call to GitHub until asked", () => {
    const folder = mkdtempSync(join(tmpdir(), "rosa-"));
    const keyFile = join(folder, "rosa.pem");
    writeFileSync(keyFile, "not a real key", { mode: 0o600 });
    const fetchFn = (() => Promise.reject(new Error("no network in tests"))) as unknown as typeof fetch;
    const releases = openReleases({ appId: "1", keyFile, repos: ["o/r"] }, ":memory:", bus, () => 1, fetchFn);
    expect(releases?.view()).toEqual({
      open: [],
      held: [],
      done: [],
      history: [],
      projects: ["o/r"],
      asked: [],
      askedDropped: 0,
      refusedToday: 0,
      installs: {},
      connecting: [],
      latest: {},
    });
  });

  it("counts a project the office added by itself at once, with no restart, and shows it on the list", () => {
    const folder = mkdtempSync(join(tmpdir(), "rosa-"));
    const keyFile = join(folder, "rosa.pem");
    writeFileSync(keyFile, "not a real key", { mode: 0o600 });
    const added = new AddedProjects(join(folder, "added.json"));
    const releases = openReleases(
      { appId: "1", keyFile, repos: ["o/r"] },
      ":memory:",
      bus,
      () => 1,
      undefined,
      undefined,
      undefined,
      undefined,
      added,
    );
    expect(releases?.listed("o/new")).toBe(false);
    added.add("o/new");
    expect(releases?.listed("o/new")).toBe(true);
    expect(releases?.view().projects).toEqual(["o/r", "o/new"]);
    expect(releases?.connectFlow()).toBeDefined();
  });

  function open(
    fetchFn: typeof fetch,
    extra: { installed?: string | null; name?: string } = {},
  ): ReturnType<typeof openReleases> {
    const folder = mkdtempSync(join(tmpdir(), "rosa-"));
    const keyFile = join(folder, "rosa.pem");
    writeFileSync(keyFile, "not a real key", { mode: 0o600 });
    return openReleases(
      { appId: "1", keyFile, repos: ["o/r"] },
      ":memory:",
      bus,
      () => Date.now(),
      fetchFn,
      () => extra.installed ?? null,
      extra.name,
    );
  }

  it("never looks at a project that is not on Rosa's list, and refuses it plainly", async () => {
    const asked: string[] = [];
    const fetchFn = ((input: string) => {
      asked.push(input);
      return Promise.resolve(new Response("{}", { status: 404 }));
    }) as unknown as typeof fetch;
    const releases = open(fetchFn);
    releases?.writeHistory({ action: "publish", repo: "o/r", version: "v1.0.0", result: "published" });
    releases?.writeHistory({ action: "publish", repo: "x/y", version: "v1.0.0", result: "published" });

    await releases?.installTick();

    // The listed project is read (the pretend key cannot sign, so it counts as not reachable); the other is refused.
    expect(releases?.view().installs["o/r"]).toMatchObject({ error: "unreachable" });
    expect(releases?.view().installs["x/y"]).toMatchObject({ error: "refused" });
    // The project that is not on the list never reached GitHub.
    expect(asked.every((url) => !url.includes("x/y"))).toBe(true);
  });

  it("knows the version this computer runs and its own name", async () => {
    const releases = open(() => Promise.reject(new Error("offline")), {
      installed: "v1.0.0",
      name: "Home-PC",
    });
    releases?.writeHistory({ action: "publish", repo: "o/r", version: "v1.0.0", result: "published" });
    await releases?.installTick();

    expect(releases?.view().installs["o/r"]?.status).toBe("installed");
    expect(releases?.view().computerName).toBe("Home-PC");
  });
});
