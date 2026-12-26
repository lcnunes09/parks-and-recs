import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { AddedProjects, releaseList } from "./added-projects.ts";
import { ConnectFlow } from "./connect-flow.ts";
import type { ProjectReads } from "./connection-pieces.ts";
import { FakeGitHub } from "./fake-github.ts";
import type { RuleResult } from "./main-line-rule.ts";

const NOT_INSTALLED: ProjectReads = { installed: false, requiresPullRequest: false, appCanBypass: false };
const NO_RULE: ProjectReads = { installed: true, requiresPullRequest: false, appCanBypass: false };
const GOOD: ProjectReads = { installed: true, requiresPullRequest: true, appCanBypass: false };

describe("ConnectFlow (the steps the office does by itself, after the owner installs the App)", () => {
  let dir: string;
  let added: AddedProjects;
  let github: FakeGitHub;
  let clock: number;
  let made: string[];
  let ruleAnswer: RuleResult;
  let flow: ConnectFlow;
  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), "flow-"));
    added = new AddedProjects(join(dir, "added.json"));
    github = new FakeGitHub();
    clock = 1_000_000;
    made = [];
    ruleAnswer = { kind: "created", ruleId: 11 };
    flow = new ConnectFlow({
      github,
      added,
      list: releaseList(["o/old"], added),
      makeRule: (repo) => {
        made.push(repo);
        // The rule now exists, as GitHub would say on the next read.
        if (ruleAnswer.kind === "created") github.connection = GOOD;
        return Promise.resolve(ruleAnswer);
      },
      now: () => clock,
    });
  });
  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  it("changes nothing and asks only the owner for the install while the App is not installed", async () => {
    github.connection = NOT_INSTALLED;
    const state = await flow.step("o/new");
    expect(state.pieces.missing).toBe("not-installed");
    expect(added.all()).toEqual([]);
    expect(made).toEqual([]);
  });

  it("makes the rule once when two passes for one project run at the same time", async () => {
    github.connection = NO_RULE;
    const [one, two] = await Promise.all([flow.step("o/new"), flow.step("o/new")]);
    expect(made).toEqual(["o/new"]);
    expect(two).toBe(one);
  });

  it("adds the project and makes the rule once the install is seen, then reports all three in place", async () => {
    github.connection = NO_RULE;
    const state = await flow.step("o/new");
    expect(added.all()).toEqual(["o/new"]);
    expect(made).toEqual(["o/new"]);
    expect(added.ruleOf("o/new")).toBe(11);
    expect(state.pieces).toMatchObject({ list: "ok", installed: "ok", rule: "ok", missing: undefined });
    expect(state.done).toEqual({ addedToList: true, madeRule: true });
  });

  it("keeps count of what it did across passes, so the connected card can say it", async () => {
    github.connection = NO_RULE;
    flow = new ConnectFlow({
      github,
      added,
      list: releaseList([], added),
      makeRule: () => Promise.resolve({ kind: "no-sign-in" }),
      now: () => clock,
    });
    await flow.step("o/new");
    expect(flow.stateOf("o/new")?.done).toEqual({ addedToList: true, madeRule: false });
    github.connection = GOOD;
    const later = await flow.step("o/new");
    expect(later.done).toEqual({ addedToList: true, madeRule: false });
  });

  it("makes no rule when one that needs a pull request is already there, and adds nothing already listed", async () => {
    github.connection = GOOD;
    const state = await flow.step("o/old");
    expect(made).toEqual([]);
    expect(added.all()).toEqual([]);
    expect(state.pieces.missing).toBeUndefined();
    expect(state.done).toEqual({ addedToList: false, madeRule: false });
  });

  it("leaves a different existing rule alone and says so", async () => {
    github.connection = { ...NO_RULE, otherRule: true };
    const state = await flow.step("o/new");
    expect(made).toEqual([]);
    expect(state.pieces.missing).toBe("other-rule");
  });

  it("leaves a rule Rosa's App can skip alone and says so", async () => {
    github.connection = { ...GOOD, appCanBypass: true };
    const state = await flow.step("o/old");
    expect(made).toEqual([]);
    expect(state.pieces.missing).toBe("rule-skippable");
  });

  it("says plainly when the owner's sign-in cannot make the rule, and tries again only after ten minutes", async () => {
    github.connection = NO_RULE;
    ruleAnswer = { kind: "no-sign-in" };
    expect((await flow.step("o/new")).pieces.missing).toBe("no-sign-in");
    clock += 60_000;
    expect((await flow.step("o/new")).pieces.missing).toBe("no-sign-in");
    expect(made).toHaveLength(1);
    clock += 10 * 60_000;
    ruleAnswer = { kind: "created", ruleId: 12 };
    expect((await flow.step("o/new")).pieces.missing).toBeUndefined();
    expect(made).toHaveLength(2);
  });

  it("says a free plan stops the rule", async () => {
    github.connection = NO_RULE;
    ruleAnswer = { kind: "plan-limit" };
    expect((await flow.step("o/new")).pieces.missing).toBe("plan-blocks-rule");
  });

  it("does not report a rule as made until a fresh read shows it", async () => {
    github.connection = NO_RULE;
    flow = new ConnectFlow({
      github,
      added,
      list: releaseList([], added),
      makeRule: () => Promise.resolve({ kind: "created", ruleId: 5 }),
      now: () => clock,
    });
    const state = await flow.step("o/new");
    expect(state.pieces.missing).toBe("no-rule");
    expect(state.done.madeRule).toBe(false);
  });

  it("never makes a second rule for a project it already made one for", async () => {
    github.connection = NO_RULE;
    added.add("o/new");
    added.setRule("o/new", 3);
    await flow.step("o/new");
    expect(made).toEqual([]);
  });

  it("reads the App's install page once and keeps it, so the card's button opens the right place", async () => {
    let reads = 0;
    flow = new ConnectFlow({
      github,
      added,
      list: releaseList([], added),
      makeRule: () => Promise.resolve({ kind: "failed" }),
      now: () => clock,
      appPage: () => {
        reads += 1;
        return Promise.resolve("https://github.com/apps/lcnunes09-rosa-releases");
      },
    });
    expect(await flow.installUrl()).toBe("https://github.com/apps/lcnunes09-rosa-releases/installations/new");
    expect(await flow.installUrl()).toBeDefined();
    expect(reads).toBe(1);
  });

  it("falls back to the page that lists installed Apps when the App's own page cannot be read", async () => {
    flow = new ConnectFlow({
      github,
      added,
      list: releaseList([], added),
      makeRule: () => Promise.resolve({ kind: "failed" }),
      now: () => clock,
      appPage: () => Promise.reject(new Error("offline")),
    });
    expect(await flow.installUrl()).toBe("https://github.com/settings/installations");
  });

  it("refuses an App page address that is not on github.com/apps", async () => {
    flow = new ConnectFlow({
      github,
      added,
      list: releaseList([], added),
      makeRule: () => Promise.resolve({ kind: "failed" }),
      now: () => clock,
      appPage: () => Promise.resolve("https://evil.example/apps/x"),
    });
    expect(await flow.installUrl()).toBe("https://github.com/settings/installations");
  });

  it("makes nothing for a name that is not a plain owner/name", async () => {
    const state = await flow.step("../etc");
    expect(github.connectionReads).toBe(0);
    expect(state.pieces.missing).toBe("not-connected");
  });

  it("keeps what it knew when GitHub cannot be read, and changes nothing", async () => {
    github.failConnection = true;
    const state = await flow.step("o/new");
    expect(state.checked).toBe(false);
    expect(state.pieces.missing).toBe("not-connected");
    expect(added.all()).toEqual([]);
  });

  it("reads again at most once a minute for the timed re-check", async () => {
    github.connection = NOT_INSTALLED;
    await flow.step("o/new");
    await flow.refreshIfDue("o/new");
    expect(github.connectionReads).toBe(1);
    clock += 61_000;
    await flow.refreshIfDue("o/new");
    expect(github.connectionReads).toBe(2);
  });

  it("remembers the last state of a project for the card", async () => {
    github.connection = NOT_INSTALLED;
    await flow.step("o/new");
    expect(flow.stateOf("o/new")?.pieces.missing).toBe("not-installed");
    expect(flow.stateOf("o/none")).toBeUndefined();
  });
});
