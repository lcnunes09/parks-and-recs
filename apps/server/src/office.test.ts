import { chmodSync, mkdtempSync, readFileSync, rmSync, statSync, unlinkSync, writeFileSync } from "node:fs";
import { once } from "node:events";
import { connect } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { freePort } from "./test-support/net.ts";
import { loadConfig } from "./config.ts";
import { answersSwitchedOn, lifeSeedFrom, startOffice, WEB_ROOT, type RunningOffice } from "./office.ts";
import { SqliteSeatBook } from "./seats/sqlite-seat-book.ts";
import { earlyMorningClock, testRoster } from "./test-support/events.ts";
import type { Writer } from "./budget/fun-desk.ts";

const running: RunningOffice[] = [];
const tempDirs: string[] = [];
afterEach(async () => {
  for (const office of running.splice(0)) await office.stop();
  for (const dir of tempDirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

async function start(
  officeEnv?: string,
  funWriter?: Writer,
  extra: Partial<Parameters<typeof startOffice>[0]> = {},
) {
  const home = mkdtempSync(join(tmpdir(), "office-home-"));
  tempDirs.push(home);
  const config = loadConfig({ OFFICE_HOME: home, OFFICE_PORT: String(await freePort()) }, "/unused");
  if (officeEnv !== undefined) writeFileSync(config.tokenPath, officeEnv, { mode: 0o600 });
  const said: string[] = [];
  const office = await startOffice({
    config,
    clock: earlyMorningClock(),
    roster: testRoster,
    writeLog: () => undefined,
    say: (message) => said.push(message),
    hostname: "home-pc.local",
    ...(funWriter !== undefined ? { funWriter } : {}),
    ...extra,
  });
  running.push(office);
  return { office, config, said };
}

// A relay address nothing answers on, so these tests never reach the internet.
const RELAY = "OFFICE_RELAY_URL=https://127.0.0.1:9\nOFFICE_RELAY_READ_KEY=" + "r".repeat(43) + "\n";
const TOKEN = "OFFICE_TOKEN=" + "t".repeat(43) + "\n";

describe("startOffice", () => {
  it("listens on 127.0.0.1 only, never on every network", async () => {
    const { office } = await start();
    expect(office.address).toEqual({ host: "127.0.0.1", port: office.address.port });
  });

  it("creates the secret key file, readable only by the owner, on first start", async () => {
    const { config } = await start();
    expect(statSync(config.tokenPath).mode & 0o777).toBe(0o600);
  });

  it("makes a separate dashboard key, readable only by the owner, that opens the dashboard", async () => {
    const { office, config } = await start();
    expect(statSync(config.dashboardTokenPath).mode & 0o777).toBe(0o600);
    const dashboardKey = readFileSync(config.dashboardTokenPath, "utf8");
    expect(dashboardKey).not.toBe(readFileSync(config.tokenPath, "utf8"));
    const key = /=(\S+)/.exec(dashboardKey)?.[1] ?? "";
    const response = await fetch(`http://127.0.0.1:${String(office.address.port)}/dashboard`, {
      headers: { authorization: `Bearer ${key}` },
    });
    expect(response.status).toBe(200);
  });

  it("makes a new dashboard key when its file is deleted, and keeps the office key", async () => {
    const { office, config } = await start();
    const officeKey = readFileSync(config.tokenPath, "utf8");
    const oldDashboardKey = readFileSync(config.dashboardTokenPath, "utf8");
    await office.stop();
    running.splice(running.indexOf(office), 1);
    unlinkSync(config.dashboardTokenPath);

    running.push(
      await startOffice({
        config,
        clock: earlyMorningClock(),
        roster: testRoster,
        writeLog: () => undefined,
      }),
    );

    expect(readFileSync(config.dashboardTokenPath, "utf8")).not.toBe(oldDashboardKey);
    expect(readFileSync(config.tokenPath, "utf8")).toBe(officeKey);
  });

  it("refuses to start when the dashboard key file can be read by others", async () => {
    const { office, config } = await start();
    await office.stop();
    running.splice(running.indexOf(office), 1);
    chmodSync(config.dashboardTokenPath, 0o644);

    await expect(
      startOffice({ config, clock: earlyMorningClock(), roster: testRoster, writeLog: () => undefined }),
    ).rejects.toThrow(/chmod 600/);
  });

  it("answers the health check once running", async () => {
    const { office } = await start();
    const response = await fetch(`http://127.0.0.1:${office.address.port}/health`);
    expect(await response.json()).toEqual({ status: "ok", version: "dev" });
  });

  it("remembers each agent's desk in the office database, so a restart never moves anyone", async () => {
    const { office, config } = await start();
    await office.stop();
    running.splice(0);

    const book = SqliteSeatBook.open(config.dbPath);
    expect(book.load()).toEqual(
      new Map([
        ["builder", 4],
        ["reviewer", 5],
      ]),
    );
    book.close();
  });

  it("shares under this machine's name once a computer key is set, making the install id it needs", async () => {
    const { config, said } = await start(`${TOKEN}${RELAY}OFFICE_RELAY_COMPUTER_KEY=${"c".repeat(43)}\n`);

    expect(readFileSync(config.tokenPath, "utf8")).toMatch(/^OFFICE_INSTALL_ID=inst_[0-9a-f]{16}$/m);
    // The relay in this test cannot be reached, so the day is played from this computer's own seed, and it says so.
    expect(said).toEqual([
      'Sharing with your other computers as "home-pc".',
      "Could not get the shared day from your relay, so this computer plays its own day until you restart the office.",
    ]);
  });

  describe("puts the signed rules on the relay at start, but only with a relay and a computer key", () => {
    // One office per test, so a slow runner has the whole time limit for each start.
    const publisher = () => {
      const runs: string[] = [];
      return {
        runs,
        rulesPublishing: {
          run: () => {
            runs.push("run");
            return Promise.resolve();
          },
        },
      };
    };

    it("with a relay and a computer key", async () => {
      const { runs, rulesPublishing } = publisher();
      await start(`${TOKEN}${RELAY}OFFICE_RELAY_COMPUTER_KEY=${"c".repeat(43)}\n`, undefined, {
        rulesPublishing,
      });
      expect(runs).toEqual(["run"]);
    });

    it("not with a relay but no computer key", async () => {
      const { runs, rulesPublishing } = publisher();
      await start(`${TOKEN}${RELAY}`, undefined, { rulesPublishing });
      expect(runs).toEqual([]);
    });

    it("not without a relay", async () => {
      const { runs, rulesPublishing } = publisher();
      await start(undefined, undefined, { rulesPublishing });
      expect(runs).toEqual([]);
    });
  });

  it("One key, one day: when sharing, asks the relay for the shared seed and says nothing more", async () => {
    const asked: string[] = [];
    vi.stubGlobal("fetch", (url: string) => {
      asked.push(url);
      const body = url.endsWith("/seed") ? { seed: "shared-day" } : { notes: [] };
      return Promise.resolve(new Response(JSON.stringify(body), { status: 200 }));
    });
    try {
      const { said } = await start(`${TOKEN}${RELAY}OFFICE_RELAY_COMPUTER_KEY=${"c".repeat(43)}\n`);
      expect(said).toEqual(['Sharing with your other computers as "home-pc".']);
    } finally {
      vi.unstubAllGlobals();
    }
    expect(asked).toContain("https://127.0.0.1:9/seed");
  });

  it("Not sharing: never asks the relay for a seed", async () => {
    const asked: string[] = [];
    vi.stubGlobal("fetch", (url: string) => {
      asked.push(url);
      return Promise.resolve(new Response(JSON.stringify({ notes: [] }), { status: 200 }));
    });
    try {
      await start(`${TOKEN}${RELAY}`);
    } finally {
      vi.unstubAllGlobals();
    }
    expect(asked.filter((url) => url.endsWith("/seed"))).toEqual([]);
  });

  it("says which setting to fix when sharing cannot start", async () => {
    const { said } = await start(`${TOKEN}${RELAY}OFFICE_RELAY_COMPUTER_KEY=short\n`);
    expect(said).toEqual([
      "Sharing with your other computers is off: OFFICE_RELAY_COMPUTER_KEY is too short: paste the whole computer key.",
    ]);
  });

  it("Sharing not set up: with only the cloud relay, says nothing and makes no install id", async () => {
    const { config, said } = await start(`${TOKEN}${RELAY}`);
    expect(said).toEqual([]);
    expect(readFileSync(config.tokenPath, "utf8")).not.toContain("OFFICE_INSTALL_ID");
  });

  it("A setting written twice: says which one, once, uses the last line, and never shows a value", async () => {
    const { said } = await start(`${TOKEN}${RELAY}OFFICE_RELAY_READ_KEY=${"n".repeat(43)}\n`);
    expect(said).toEqual([
      "office.env sets OFFICE_RELAY_READ_KEY on more than one line. The office uses the last one, as your shell does; delete the others so there is only one.",
    ]);
    expect(said.join("")).not.toContain("r".repeat(43));
    expect(said.join("")).not.toContain("n".repeat(43));
  });

  it("stops at once, even while a window is still in the middle of a request", async () => {
    const { office } = await start();
    // A window still loading the page when you stop the office: its request has started but not finished.
    const window = connect(office.address.port, "127.0.0.1");
    await once(window, "connect");
    window.write(`GET /health HTTP/1.1\r\nHost: 127.0.0.1:${String(office.address.port)}\r\n`);
    // The office cuts the connection: the window sees it closed (or reset) and reconnects later.
    window.on("error", () => undefined);
    const cut = new Promise((resolve) => window.once("close", resolve));

    const stopped = await Promise.race([
      office.stop().then(() => "stopped"),
      new Promise((resolve) => setTimeout(resolve, 2_000, "still waiting")),
    ]);
    running.splice(0);

    expect(stopped).toBe("stopped");
    await cut;
  });

  it("serves the office page from the web app's build folder", () => {
    expect(WEB_ROOT.replaceAll("\\", "/")).toMatch(/apps\/web\/dist$/);
  });

  it("takes questions from the waiting hook only when office.env says OFFICE_ANSWERS=on", async () => {
    const ask = (port: number) =>
      fetch(`http://127.0.0.1:${String(port)}/questions`, {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${"t".repeat(43)}` },
        body: JSON.stringify({ agentId: "builder", sessionId: "s1", tool: "Bash", preview: "npm test" }),
      });
    const off = await start(TOKEN);
    expect((await ask(off.office.address.port)).status).toBe(404);

    const on = await start(`${TOKEN}OFFICE_ANSWERS=on\n`);
    expect((await ask(on.office.address.port)).status).toBe(201);
    expect(on.said).toContain("Answering approvals from the office is on.");
  });
});

describe("the repositories the office reads for pull request state", () => {
  async function pullRequestsSeen(
    port: number,
  ): Promise<{ repos: unknown; hasToken: unknown; found?: unknown }> {
    const socket = new WebSocket(`ws://127.0.0.1:${String(port)}/live`);
    const first = new Promise<string>((resolve) => {
      socket.addEventListener("message", (event) => {
        resolve(String(event.data));
      });
    });
    await new Promise((resolve) => {
      socket.addEventListener("open", resolve, { once: true });
    });
    socket.send("t".repeat(43));
    const message = JSON.parse(await first) as {
      pullRequests: { repos: unknown; hasToken: unknown; found?: unknown };
    };
    socket.close();
    return message.pullRequests;
  }

  it("reads this clone's own repository with nothing listed, then the ones added on this computer", async () => {
    const { office } = await start(
      `${TOKEN}GITHUB_READ_TOKEN=github_pat_x\nGITHUB_REPOS=acme/hub\n`,
      undefined,
      {
        githubOriginUrl: "git@github.com:me/office.git",
        githubRepos: ["me/office", "team/shared"],
      },
    );
    const seen = await pullRequestsSeen(office.address.port);
    expect(seen.hasToken).toBe(true);
    expect(seen.repos).toEqual([
      { repo: "me/office", source: "clone", state: "not-yet" },
      { repo: "acme/hub", source: "added", state: "not-yet" },
      { repo: "team/shared", source: "roster", state: "not-yet" },
    ]);
  });

  it("reads nothing when there is no origin, nothing added and no roster list", async () => {
    const { office } = await start(TOKEN);
    expect((await pullRequestsSeen(office.address.port)).repos).toEqual([]);
  });

  it("tells windows which repositories were found on this computer but are not read", async () => {
    const { office } = await start(`${TOKEN}GITHUB_READ_TOKEN=github_pat_x\n`, undefined, {
      githubOriginUrl: "git@github.com:me/office.git",
      foundRepos: () => ["me/office", "acme/hub"],
    });
    expect((await pullRequestsSeen(office.address.port)).found).toEqual(["acme/hub"]);
  });
});

describe("the fun budget", () => {
  const FUN_KEY = "sk-ant-api03-" + "k".repeat(40);
  const neverCalled: Writer = { write: () => Promise.reject(new Error("no calls in this test")) };

  async function snapshotText(port: number): Promise<string> {
    const socket = new WebSocket(`ws://127.0.0.1:${String(port)}/live`);
    const first = new Promise<string>((resolve) => {
      socket.addEventListener("message", (event) => {
        resolve(String(event.data));
      });
    });
    await new Promise((resolve) => {
      socket.addEventListener("open", resolve, { once: true });
    });
    socket.send("t".repeat(43));
    const text = await first;
    socket.close();
    return text;
  }

  it("No key: the office says the budget is off and builds nothing that calls a model", async () => {
    const { office, said } = await start(TOKEN);
    const snapshot = JSON.parse(await snapshotText(office.address.port)) as { budget: unknown };

    expect(snapshot.budget).toEqual({ on: false });
    expect(said).not.toContain("The fun budget is on.");
  });

  it("tells the page whether a Cloud crew relay is set up, and nothing else about it", async () => {
    const off = await start(TOKEN);
    const on = await start(`${TOKEN}${RELAY}`);
    const offText = await snapshotText(off.office.address.port);
    const onText = await snapshotText(on.office.address.port);

    expect((JSON.parse(offText) as { cloudCrew: unknown }).cloudCrew).toEqual({ on: false });
    expect((JSON.parse(onText) as { cloudCrew: unknown }).cloudCrew).toEqual({ on: true });
    expect(onText).not.toContain("127.0.0.1:9");
    expect(onText).not.toContain("r".repeat(43));
  });

  it("keeps a plan meter reading and shows it to the page, with the plan meter off without its status line", async () => {
    const { office } = await start(TOKEN);
    const response = await fetch(`http://127.0.0.1:${String(office.address.port)}/plan`, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${"t".repeat(43)}` },
      body: JSON.stringify({ fiveHour: { usedPercent: 42, resetsAt: 1_800_000_000 } }),
    });
    expect(response.status).toBe(204);
    const snapshot = JSON.parse(await snapshotText(office.address.port)) as { plan: unknown };
    expect(snapshot.plan).toMatchObject({
      line: false,
      reading: { fiveHour: { usedPercent: 42, resetsAt: 1_800_000_000 } },
    });
  });

  it("The page never holds the key: with a key set, nothing the page receives contains it", async () => {
    const { office, said } = await start(`${TOKEN}ANTHROPIC_API_KEY=${FUN_KEY}\n`, neverCalled);
    const text = await snapshotText(office.address.port);

    expect(said).toContain("The fun budget is on.");
    expect((JSON.parse(text) as { budget: { on: boolean } }).budget.on).toBe(true);
    expect(text).not.toContain(FUN_KEY);
    expect(text).not.toContain("sk-ant");
  });
});

describe("answersSwitchedOn", () => {
  it("is on only for an exact OFFICE_ANSWERS=on line", () => {
    expect(answersSwitchedOn("OFFICE_ANSWERS=on")).toBe(true);
    expect(answersSwitchedOn("OFFICE_ANSWERS=yes\n")).toBe(false);
    expect(answersSwitchedOn("")).toBe(false);
  });
});

describe("lifeSeedFrom", () => {
  it("seeds office life from the install id when this office has one", () => {
    expect(lifeSeedFrom("OFFICE_INSTALL_ID=inst_0123456789abcdef\n", "Ahsoka")).toBe("inst_0123456789abcdef");
  });

  it("otherwise from this computer's name, so two computers without sharing live different days", () => {
    expect(lifeSeedFrom("", "Ahsoka")).toBe("computer:Ahsoka");
    expect(lifeSeedFrom("", "Beskar")).not.toBe(lifeSeedFrom("", "Ahsoka"));
  });
});

describe("startOffice and agents that join (new-agents-join-office)", () => {
  const key = "t".repeat(43);
  const call = (port: number, path: string, init: RequestInit = {}) =>
    fetch(`http://127.0.0.1:${String(port)}${path}`, {
      ...init,
      headers: { authorization: `Bearer ${key}`, "content-type": "application/json", connection: "close" },
    });
  const noteFrom = (agentId: string) => ({
    eventId: `evt-${agentId}`,
    agentId,
    sessionId: "run-1",
    project: "ops",
    type: "scheduled_run_started",
    occurredAt: "2026-12-08T09:00:00-07:00",
    source: "scheduled_task",
  });

  async function sendHireAction(port: number, agentId: string, action: object): Promise<string> {
    const socket = new WebSocket(`ws://127.0.0.1:${String(port)}/live`);
    await new Promise<void>((resolve) => {
      socket.addEventListener(
        "open",
        () => {
          resolve();
        },
        { once: true },
      );
    });
    const outcome = new Promise<string>((resolve, reject) => {
      socket.addEventListener("message", (event) => {
        const msg = JSON.parse(String(event.data)) as {
          type?: string;
          agentId?: string;
          outcome?: string;
        };
        if (msg.type === "hire_action_result" && msg.agentId === agentId && msg.outcome !== undefined) {
          resolve(msg.outcome);
        }
      });
      socket.addEventListener("error", reject, { once: true });
    });
    socket.send(key);
    await new Promise<void>((resolve) => {
      socket.addEventListener(
        "message",
        () => {
          resolve();
        },
        { once: true },
      );
    });
    socket.send(JSON.stringify({ type: "hire_action", agentId, action }));
    const result = await outcome;
    socket.close();
    return result;
  }

  it("asks about a stranger instead of drawing it, then hires it with no restart and keeps it after one", async () => {
    const { office, config } = await start(TOKEN);
    const port = office.address.port;

    await call(port, "/events", { method: "POST", body: JSON.stringify(noteFrom("mystery")) });
    const asked = (await (await call(port, "/hires")).json()) as { strangers: string[] };
    const outcome = await sendHireAction(port, "mystery", { action: "hire-stranger" });
    const after = (await (await call(port, "/hires")).json()) as {
      hired: { agentId: string }[];
      strangers: string[];
    };

    expect(asked.strangers).toEqual(["mystery"]);
    expect(outcome).toBe("ok");
    expect(after.hired.map((h) => h.agentId)).toEqual(["mystery"]);
    expect(after.strangers).toEqual([]);

    await office.stop();
    running.splice(running.indexOf(office), 1);
    const again = await startOffice({
      config,
      clock: earlyMorningClock(),
      roster: testRoster,
      writeLog: () => undefined,
    });
    running.push(again);

    const kept = (await (await call(again.address.port, "/hires")).json()) as {
      hired: { agentId: string }[];
    };
    expect(kept.hired.map((h) => h.agentId)).toEqual(["mystery"]);
  });

  it("lets a hire go and keeps its record", async () => {
    const { office } = await start(TOKEN);
    const port = office.address.port;
    await call(port, "/events", { method: "POST", body: JSON.stringify(noteFrom("mystery")) });
    await sendHireAction(port, "mystery", { action: "hire-stranger" });

    const outcome = await sendHireAction(port, "mystery", { action: "let-go" });
    const view = (await (await call(port, "/hires")).json()) as { hired: unknown[] };

    expect(outcome).toBe("ok");
    expect(view.hired).toEqual([]);
  });
});
