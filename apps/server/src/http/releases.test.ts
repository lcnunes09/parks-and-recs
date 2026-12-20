import Database from "better-sqlite3";
import { afterEach, describe, expect, it } from "vitest";
import { ApprovalLedger } from "../release/approval.ts";
import { FakeGitHub } from "../release/fake-github.ts";
import { ReleaseHistory } from "../release/history.ts";
import { ReleaseDesk } from "../release/release-desk.ts";
import { ReleaseDoor } from "../release/release-door.ts";
import { parseReleasePress, parseReleaseRequest, Releases } from "../release/releases.ts";
import { InProcessEventBus } from "../bus/in-process-event-bus.ts";
import type { OfficeMessage } from "../bus/office-messages.ts";
import { eventually, liveOffice, openLiveWindow, TEST_TOKEN } from "../test-support/live-office.ts";
import type { OfficeApp } from "./office-app.ts";

const apps: OfficeApp[] = [];
afterEach(async () => {
  for (const app of apps.splice(0)) await app.close();
});

async function setup() {
  const github = new FakeGitHub();
  const bus = new InProcessEventBus<OfficeMessage>();
  const ledger = new ApprovalLedger(() => 1_000);
  const history = ReleaseHistory.open(new Database(":memory:"), () => 1_000);
  const door = new ReleaseDoor({ github, ledger, history, allowList: ["o/r"] });
  let n = 0;
  const releases = new Releases({
    desk: new ReleaseDesk({ door, ledger, newId: () => `r${String((n += 1))}` }),
    history,
    bus,
    projects: ["o/r"],
  });
  const office = await liveOffice({ releases, bus });
  apps.push(office.app);
  return { ...office, bus, github, releases };
}

const post = (port: number, body: unknown, key = TEST_TOKEN) =>
  fetch(`http://127.0.0.1:${String(port)}/releases`, {
    method: "POST",
    headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
    body: JSON.stringify(body),
  });

describe("releases over HTTP and in the window (spec: The owner approves each release)", () => {
  it("Rosa's request opens a card, and there is no route that releases", async () => {
    const { port, github } = await setup();
    const response = await post(port, { repo: "o/r" });
    expect(response.status).toBe(201);
    expect(await response.json()).toMatchObject({ id: "r1", state: "ready" });
    for (const path of ["/releases/r1/release", "/releases/r1"]) {
      const attempt = await fetch(`http://127.0.0.1:${String(port)}${path}`, {
        method: "POST",
        headers: { authorization: `Bearer ${TEST_TOKEN}` },
      });
      expect(attempt.status).toBeGreaterThanOrEqual(400);
    }
    expect(github.published).toEqual([]);
  });

  it("the view names the projects on Rosa's list, so the Control tower can show each one", async () => {
    const { releases } = await setup();
    expect(releases.view().projects).toEqual(["o/r"]);
  });

  it("needs the key, and refuses anything that is not exactly a request", async () => {
    const { port } = await setup();
    expect((await post(port, { repo: "o/r" }, "wrong-key-wrong-key-wrong-key-wrong-key-1")).status).toBe(401);
    expect((await post(port, { repo: "../etc" })).status).toBe(400);
    expect((await post(port, { repo: "o/r", approved: true })).status).toBe(400);
  });

  it("a card asked for on this computer has no asker line, and a local request cannot claim an asker", async () => {
    const { port, releases } = await setup();
    expect((await post(port, { repo: "o/r", askedBy: { thread: "x" } })).status).toBe(400);
    expect((await post(port, { repo: "o/r" })).status).toBe(201);
    expect(releases.view().open[0]).not.toHaveProperty("askedBy");
  });

  it("no HTTP route can open a held request or dismiss it (only a window press can)", async () => {
    const { port } = await setup();
    for (const path of [
      "/releases/asked/abc/open-anyway",
      "/releases/open-anyway",
      "/release-requests/abc",
    ]) {
      for (const method of ["POST", "PUT"]) {
        const attempt = await fetch(`http://127.0.0.1:${String(port)}${path}`, {
          method,
          headers: { authorization: `Bearer ${TEST_TOKEN}`, "content-type": "application/json" },
          body: "{}",
        });
        expect(attempt.status).toBeGreaterThanOrEqual(400);
      }
    }
  });

  it("a window sees the releases in its first picture, and a press of Release publishes", async () => {
    const { port, github } = await setup();
    await post(port, { repo: "o/r" });
    const { socket, received } = await openLiveWindow(port);
    await eventually(() => {
      expect(received[0]).toMatchObject({
        type: "snapshot",
        releases: { open: [{ id: "r1", state: "ready" }] },
      });
    });
    socket.send(JSON.stringify({ type: "release", id: "r1", action: "release" }));
    await eventually(() => {
      expect(received).toContainEqual(expect.objectContaining({ type: "releases" }));
      expect(github.published).toHaveLength(1);
    });
    const last = received.filter((m) => m.type === "releases").at(-1);
    expect(last).toMatchObject({ releases: { done: [{ id: "r1" }] } });
  });

  it("GET /releases shows the open cards and the history", async () => {
    const { port } = await setup();
    await post(port, { repo: "o/r" });
    const response = await fetch(`http://127.0.0.1:${String(port)}/releases`, {
      headers: { authorization: `Bearer ${TEST_TOKEN}` },
    });
    expect(await response.json()).toMatchObject({ open: [{ id: "r1" }], history: [{ action: "inspect" }] });
  });
});

describe("the release board's presses", () => {
  it("Not now, Check again and edit change the card and tell every window", async () => {
    const { releases, bus } = await setup();
    const heard: string[] = [];
    bus.subscribe((m) => {
      if (m.kind === "releases_changed") heard.push(m.kind);
    });
    const { id } = await releases.request({ repo: "o/r" });
    await releases.press({ action: "edit", id, version: "v1.5.0", notes: "My notes" });
    expect(releases.view().open[0]).toMatchObject({ version: "v1.5.0", notes: "My notes" });
    await releases.press({ action: "not-now", id });
    expect(releases.view().held).toHaveLength(1);
    await releases.press({ action: "check-again", id });
    expect(releases.view().open).toHaveLength(1);
    expect(heard).toHaveLength(4);
  });
});

describe("reading requests and presses", () => {
  it("accepts a plain request and a plain press", () => {
    expect(parseReleaseRequest({ repo: "o/r", version: "v1.0.1", mustGoFirst: [3] })).toEqual({
      repo: "o/r",
      version: "v1.0.1",
      mustGoFirst: [3],
    });
    expect(
      parseReleasePress({ type: "release", id: "r1", action: "edit", version: "v2.0.0", notes: "x" }),
    ).toEqual({
      action: "edit",
      id: "r1",
      version: "v2.0.0",
      notes: "x",
    });
    expect(parseReleasePress({ type: "release", id: "r1", action: "not-now" })).toEqual({
      action: "not-now",
      id: "r1",
    });
  });

  it("refuses anything else", () => {
    expect(parseReleaseRequest(null)).toBeUndefined();
    expect(parseReleaseRequest({ repo: "o/r", version: 4 })).toBeUndefined();
    expect(parseReleaseRequest({ repo: "o/r", mustGoFirst: [0] })).toBeUndefined();
    expect(parseReleaseRequest({ repo: "o/r", mustGoFirst: "3" })).toBeUndefined();
    expect(parseReleasePress({ type: "release", id: "", action: "release" })).toBeUndefined();
    expect(parseReleasePress({ type: "release", id: "r1", action: "merge" })).toBeUndefined();
    expect(parseReleasePress({ type: "answer", id: "r1", action: "release" })).toBeUndefined();
    expect(
      parseReleasePress({ type: "release", id: "r1", action: "edit", notes: "x".repeat(20_001) }),
    ).toBeUndefined();
    expect(parseReleasePress({ type: "release", id: "r1", action: "edit", version: 3 })).toBeUndefined();
  });
});
