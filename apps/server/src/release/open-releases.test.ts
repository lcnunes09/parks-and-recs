import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { InProcessEventBus } from "../bus/in-process-event-bus.ts";
import type { OfficeMessage } from "../bus/office-messages.ts";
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
    });
  });
});
