import { afterEach, describe, expect, it } from "vitest";
import { MemoryLocalCalls } from "../local-fun/local-calls.ts";
import { LocalFun } from "../local-fun/local-fun.ts";
import { MemoryLocalSettings } from "../local-fun/local-settings.ts";
import type { OfficeApp } from "./office-app.ts";
import { liveOffice } from "../test-support/live-office.ts";
import { TEST_TOKEN } from "../test-support/live-office.ts";

const apps: OfficeApp[] = [];
afterEach(async () => {
  for (const app of apps.splice(0)) await app.close();
});

async function office() {
  const local = new LocalFun({
    settings: new MemoryLocalSettings(),
    health: {
      current: () => ({ state: "ready" }),
      check: () => Promise.resolve({ state: "ready" }),
      refreshIfStale: () => Promise.resolve(),
      checkedAt: () => undefined,
    },
    calls: new MemoryLocalCalls(),
    dailyCap: 10,
    model: "m",
    now: () => new Date(2026, 11, 26, 10).getTime(),
    changed: () => undefined,
  });
  const live = await liveOffice({ localFun: local });
  apps.push(live.app);
  const url = (path: string) => `http://127.0.0.1:${String(live.port)}${path}`;
  const headers = { "content-type": "application/json", authorization: `Bearer ${TEST_TOKEN}` };
  return { url, headers };
}

describe("Local fun routes", () => {
  it("need the office key", async () => {
    const { url } = await office();
    expect((await fetch(url("/local-fun"))).status).toBe(401);
    expect((await fetch(url("/local-fun"), { method: "POST", body: "{}" })).status).toBe(401);
  });

  it("start off, and the owner can turn it on and pick a mode", async () => {
    const { url, headers } = await office();
    expect(await (await fetch(url("/local-fun"), { headers })).json()).toMatchObject({
      on: false,
      chip: "off",
    });
    const turned = await fetch(url("/local-fun"), {
      method: "POST",
      headers,
      body: JSON.stringify({ on: true, mode: "replace" }),
    });
    expect(await turned.json()).toMatchObject({ on: true, mode: "replace", chip: "ready" });
  });

  it("refuses anything that is not one of the three settings", async () => {
    const { url, headers } = await office();
    for (const body of [{ on: "yes" }, { mode: "all" }, { url: "http://evil" }, []]) {
      const response = await fetch(url("/local-fun"), {
        method: "POST",
        headers,
        body: JSON.stringify(body),
      });
      expect(response.status).toBe(400);
    }
  });

  it("the Check button reports what it found", async () => {
    const { url, headers } = await office();
    const response = await fetch(url("/local-fun/check"), { method: "POST", headers, body: "{}" });
    expect(await response.json()).toMatchObject({ probe: { state: "ready" } });
  });
});
