import Database from "better-sqlite3";
import { beforeEach, describe, expect, it } from "vitest";
import { ApprovalLedger, type ReleaseDetails } from "./approval.ts";
import { FakeGitHub, HEALTHY } from "./fake-github.ts";
import { RosaSetupError } from "./github-port.ts";
import { ReleaseHistory } from "./history.ts";
import { ReleaseDoor } from "./release-door.ts";

const details: ReleaseDetails = {
  repo: "o/r",
  version: "v1.1.0",
  sha: HEALTHY.headSha,
  notes: "- Adds a thing",
};

let github: FakeGitHub;
let ledger: ApprovalLedger;
let history: ReleaseHistory;
let door: ReleaseDoor;

beforeEach(() => {
  github = new FakeGitHub();
  ledger = new ApprovalLedger(() => 1_000);
  history = ReleaseHistory.open(new Database(":memory:"), () => 1_000);
  door = new ReleaseDoor({ github, ledger, history, allowList: ["o/r"] });
});

describe("publish: the narrow door (spec: The limit holds even if Rosa misbehaves)", () => {
  it("publishes the approved release on the approved commit and writes the history", async () => {
    ledger.approveFromCard(details);
    const result = await door.publish(details);
    expect(result).toMatchObject({ status: "published", url: "https://github.com/o/r/releases/tag/v1.1.0" });
    expect(github.published).toEqual([{ ...details, draft: false }]);
    expect(history.list()[0]).toMatchObject({
      repo: "o/r",
      version: "v1.1.0",
      result: "published",
      approval: "card",
    });
  });

  it("refuses without an approval record", async () => {
    const result = await door.publish(details);
    expect(result.status).toBe("stopped");
    expect(JSON.stringify(result)).toMatch(/approv/i);
    expect(github.published).toEqual([]);
  });

  it("refuses a project that is not on the allow-list, even with an approval", async () => {
    const other = { ...details, repo: "o/other" };
    ledger.approveFromCard(other);
    expect(await door.publish(other)).toMatchObject({ status: "stopped" });
    expect(github.published).toEqual([]);
  });

  it("refuses a repository name that is not a plain owner/name", async () => {
    const odd = { ...details, repo: "o/r/../../x" };
    ledger.approveFromCard(odd);
    expect(await door.publish(odd)).toMatchObject({ status: "stopped" });
  });

  it("stops and asks again when the main line moved after the OK", async () => {
    ledger.approveFromCard(details);
    github.facts = { ...HEALTHY, headSha: "c".repeat(40) };
    const result = await door.publish(details);
    expect(result.status).toBe("stopped");
    expect(JSON.stringify(result)).toMatch(/moved/i);
    expect(github.published).toEqual([]);
  });

  it("only confirms the main line on a press: it does not read the whole project again", async () => {
    ledger.approveFromCard(details);
    await door.publish(details);
    expect(github.inspected).toBe(0);
    expect(github.headReads).toBe(1);
  });

  it("when GitHub does not answer: saves a draft with the reason and publishes nothing", async () => {
    ledger.approveFromCard(details);
    github.failHead = true;
    const result = await door.publish(details);
    expect(result.status).toBe("drafted");
    expect(JSON.stringify(result)).toMatch(/did not answer/i);
    expect(github.published).toEqual([{ ...details, draft: true }]);
  });

  it("says the real reason when the connection fails, never a bare 'fetch failed'", async () => {
    ledger.approveFromCard(details);
    github.headError = Object.assign(new TypeError("fetch failed"), { cause: { code: "ENOTFOUND" } });
    const result = await door.publish(details);
    expect(result).toMatchObject({ status: "drafted" });
    expect(JSON.stringify(result)).toMatch(/could not find github\.com/);
    expect(JSON.stringify(result)).not.toMatch(/fetch failed/);
    expect(history.list()[0]?.reason).toMatch(/could not find github\.com/);
  });

  it("states the reason once, without a doubled 'GitHub did not answer' lead-in", async () => {
    ledger.approveFromCard(details);
    github.headError = Object.assign(new Error("x"), { name: "TimeoutError" });
    const result = await door.publish(details);
    expect(JSON.stringify(result)).toContain("GitHub did not answer in time");
    expect(JSON.stringify(result)).not.toMatch(/did not answer: GitHub/);
  });

  it("a connection failure while creating is not repeated by the door", async () => {
    ledger.approveFromCard(details);
    github.failCreates = 1;
    await door.publish(details);
    expect(github.published.filter((c) => !c.draft)).toEqual([]);
  });

  it("a server hiccup while publishing falls back to a draft", async () => {
    ledger.approveFromCard(details);
    github.failCreates = 1;
    const result = await door.publish(details);
    expect(result.status).toBe("drafted");
    expect(github.published).toEqual([{ ...details, draft: true }]);
  });

  it("if the draft cannot be saved either, it stops and says so", async () => {
    ledger.approveFromCard(details);
    github.failCreates = 2;
    const result = await door.publish(details);
    expect(result.status).toBe("stopped");
    expect(JSON.stringify(result)).toMatch(/draft could not be saved/);
    expect(history.list()[0]).toMatchObject({ result: "stopped" });
  });

  it("GitHub's refusal is final: it stops, says what was refused, and does not retry", async () => {
    ledger.approveFromCard(details);
    github.refuse = true;
    const result = await door.publish(details);
    expect(result.status).toBe("stopped");
    expect(JSON.stringify(result)).toMatch(new RegExp("not accessible"));
    expect(history.list()[0]).toMatchObject({ result: "refused" });
  });

  it("an approval is used once", async () => {
    ledger.approveFromCard(details);
    await door.publish(details);
    github.facts = { ...HEALTHY, lastTag: "v1.1.0", existingTags: ["v1.0.0", "v1.1.0"] };
    expect(await door.publish(details)).toMatchObject({ status: "stopped" });
    expect(github.published).toHaveLength(1);
  });

  it("the door offers exactly two verbs", () => {
    expect(
      Object.getOwnPropertyNames(ReleaseDoor.prototype)
        .filter((n) => n !== "constructor")
        .sort(),
    ).toEqual(["inspect", "publish"]);
  });
});

describe("inspect: read-only look at a project", () => {
  it("tells the owner why GitHub could not be read, not just that it did not answer", async () => {
    github.failInspect = true;
    github.inspectError = new RosaSetupError("GitHub answered 403 when Rosa read the main line");
    const view = await door.inspect("o/r");
    expect(view.missing).toBe("GitHub answered 403 when Rosa read the main line.");
    expect(history.list()[0]).toMatchObject({ result: "stopped" });
  });

  it("writes the real cause to the terminal log too, without any message text that could hold a secret", async () => {
    const lines: string[] = [];
    door = new ReleaseDoor({ github, ledger, history, allowList: ["o/r"], log: (line) => lines.push(line) });
    github.failInspect = true;
    github.inspectError = Object.assign(new TypeError("fetch failed SECRETTEXT"), {
      cause: { code: "ECONNRESET" },
    });
    await door.inspect("o/r");
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatch(/o\/r/);
    expect(lines[0]).toMatch(/connection was reset/);
    expect(lines[0]).toMatch(/TypeError.*ECONNRESET/);
    expect(lines[0]).not.toMatch(/SECRETTEXT/);
  });

  it("does not blame GitHub when the card could not be prepared after a good read", async () => {
    const lines: string[] = [];
    door = new ReleaseDoor({ github, ledger, history, allowList: ["o/r"], log: (line) => lines.push(line) });
    const view = await door.inspect("o/r", () =>
      Promise.reject(new TypeError("cannot read /home/someone/secret-notes.md")),
    );
    expect(view.missing).toBe(
      "Rosa read GitHub but could not prepare the card. The details are in the office terminal.",
    );
    expect(history.list()[0]?.reason).toMatch(/could not prepare the card \(TypeError\)/);
    // The kind of error reaches the terminal and History; the error's own text, which could quote a path, never does.
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatch(/TypeError/);
    expect(JSON.stringify([lines, history.list(), view])).not.toMatch(/secret-notes|\/home\/someone/);
  });

  it("a broken terminal log never breaks the read", async () => {
    door = new ReleaseDoor({
      github,
      ledger,
      history,
      allowList: ["o/r"],
      log: () => {
        throw new Error("terminal closed");
      },
    });
    github.failInspect = true;
    await expect(door.inspect("o/r")).resolves.toMatchObject({ connected: false });
  });

  it("names a network reason in the same plain words on a Check again", async () => {
    github.failInspect = true;
    github.inspectError = Object.assign(new TypeError("fetch failed"), { cause: { code: "ENOTFOUND" } });
    const view = await door.inspect("o/r");
    expect(view.missing).toMatch(/could not find github\.com/);
    expect(view.missing).not.toMatch(/fetch failed/);
  });

  it("reports connected, checks, workflows and the last release, and writes the history", async () => {
    github.facts = { ...HEALTHY, releaseWorkflows: ["Release"], immutableReleases: true };
    const view = await door.inspect("o/r");
    expect(view).toMatchObject({
      connected: true,
      mainChecks: "green",
      lastTag: "v1.0.0",
      releaseWorkflows: ["Release"],
      immutableReleases: true,
    });
    expect(history.list()[0]).toMatchObject({ action: "inspect", result: "ok" });
  });

  it("is not connected when a step is missing and names it", async () => {
    github.facts = { ...HEALTHY, requiresPullRequest: false };
    const view = await door.inspect("o/r");
    expect(view.connected).toBe(false);
    expect(view.missing).toMatch(/pull request/i);
  });

  it("answers 'unknown' when GitHub is silent, and publishes nothing", async () => {
    github.failInspect = true;
    expect(await door.inspect("o/r")).toMatchObject({ connected: false, mainChecks: "unknown" });
  });

  it("refuses a project outside the allow-list without calling GitHub", async () => {
    expect(await door.inspect("o/other")).toMatchObject({ connected: false });
  });
});
