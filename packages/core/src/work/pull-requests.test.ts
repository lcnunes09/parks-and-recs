import { describe, expect, it } from "vitest";
import type { AgentEvent, EventType } from "../events/index.ts";
import type { Clock, Roster, RosterAgent } from "../state/index.ts";
import { deriveFeatures } from "./features.ts";
import {
  mergedPullRequests,
  pullRequestFactsOf,
  healthByPullRequest,
  healthReadAtByPullRequest,
  minutesBehind,
  pullRequestHealth,
  pullRequestKey,
  type PullRequestHealth,
  pullRequestToShow,
  readyToMergePullRequests,
  type PullRequestReading,
  type PullRequestRecord,
} from "./pull-requests.ts";

const REPO = "lcnunes09/parks-and-recs";
const record = (number: number, state: PullRequestRecord["state"], at?: number): PullRequestRecord => ({
  repo: REPO,
  number,
  branch: "feat/topic",
  state,
  ...(at !== undefined ? { at } : {}),
});

describe("pull request facts", () => {
  it("names a pull request the same way a thread's note does", () => {
    expect(pullRequestKey(record(300, "open"))).toBe("lcnunes09/parks-and-recs#300");
  });

  it("keeps only the state and the time, and counts a draft as open", () => {
    const facts = pullRequestFactsOf([record(1, "draft"), record(2, "merged", 50), record(3, "closed", 60)]);
    expect(facts.get(`${REPO}#1`)).toEqual({ state: "open" });
    expect(facts.get(`${REPO}#2`)).toEqual({ state: "merged", at: 50 });
    expect(facts.get(`${REPO}#3`)).toEqual({ state: "closed", at: 60 });
    expect(facts.get(`${REPO}#4`)).toBeUndefined();
  });

  it("lists only merged pull requests as approving", () => {
    const merged = mergedPullRequests([
      record(1, "open"),
      record(2, "merged"),
      record(3, "closed"),
      record(4, "draft"),
    ]);
    expect([...merged]).toEqual([`${REPO}#2`]);
  });
});

const T0 = Date.parse("2026-12-08T10:00:00-07:00");
const MINUTE = 60_000;
const clock = (ms: number): Clock => ({ now: () => new Date(ms) });
const team: RosterAgent[] = [
  { id: "generalist", scheduled: false, kind: "main-session" },
  { id: "spec-writer", scheduled: false, kind: "claude-code-subagent" },
  { id: "builder", scheduled: false, kind: "claude-code-subagent" },
];
const roster: Roster = { agents: () => team };
let counter = 0;
function note(type: EventType, at: number, extra: Partial<AgentEvent> = {}): AgentEvent {
  counter += 1;
  return {
    eventId: `merge-${String(counter)}`,
    agentId: "generalist",
    sessionId: "s1",
    project: "parks-and-recs",
    type,
    occurredAt: new Date(at).toISOString(),
    source: "claude_code_hook",
    feature: "topic",
    sessionName: "Spec writer: Topic",
    pullRequest: `${REPO}#300`,
    ...extra,
  };
}
const finishedSpec = [
  note("session_started", T0),
  note("prompt_received", T0 + 1_000),
  note("session_finished", T0 + MINUTE),
];
const board = (merged: ReadonlySet<string>) =>
  deriveFeatures(finishedSpec, clock(T0 + 10 * MINUTE), roster, [], new Map(), merged)[0];

describe("a merged pull request approves its step", () => {
  it("keeps waiting while the pull request is open", () => {
    expect(board(new Set())?.waiting).toBe("spec");
  });

  it("counts the step as approved once its pull request is merged, with no tap", () => {
    const view = board(new Set([`${REPO}#300`]));
    expect(view?.waiting).toBeUndefined();
    expect(view?.readyFor).toBe("build");
  });

  it("ignores a merge of some other pull request", () => {
    expect(board(new Set([`${REPO}#301`]))?.waiting).toBe("spec");
  });

  it("matches a repository whatever its upper and lower case, as GitHub does", () => {
    const mixed: PullRequestRecord = { repo: "Me/Library", number: 316, branch: "b", state: "merged", at: 5 };
    expect(pullRequestFactsOf([mixed]).get("me/library#316")).toEqual({ state: "merged", at: 5 });
    expect(mergedPullRequests([mixed]).has("me/library#316")).toBe(true);
  });
});

describe("which pull request a thread's row shows (cleanup-gaps)", () => {
  const BRANCH = "claude/project-thread-abc123";
  const onBranch = (number: number, state: PullRequestRecord["state"]): PullRequestRecord => ({
    repo: REPO,
    number,
    branch: BRANCH,
    state,
  });
  // A real thread's list: four merged ones, then two open ones.
  const real = [
    onBranch(343, "merged"),
    onBranch(345, "merged"),
    onBranch(347, "merged"),
    onBranch(359, "merged"),
    onBranch(368, "open"),
    onBranch(369, "open"),
  ];

  it("shows the newest open pull request, not an old merged one the note named", () => {
    expect(pullRequestToShow(`${REPO}#343`, BRANCH, real)).toBe(`${REPO}#369`);
  });

  it("treats a draft as open", () => {
    expect(pullRequestToShow(`${REPO}#343`, BRANCH, [onBranch(343, "merged"), onBranch(370, "draft")])).toBe(
      `${REPO}#370`,
    );
  });

  it("shows a merged one only when all of them are merged, and then the newest", () => {
    const merged = real.map((r) => ({ ...r, state: "merged" as const }));
    expect(pullRequestToShow(`${REPO}#343`, BRANCH, merged)).toBe(`${REPO}#369`);
  });

  it("keeps the noted pull request when it is open itself and nothing newer is open", () => {
    expect(pullRequestToShow(`${REPO}#368`, BRANCH, real.slice(0, 5))).toBe(`${REPO}#368`);
  });

  it("changes nothing when the office reads no pull requests or the thread has no branch", () => {
    expect(pullRequestToShow(`${REPO}#343`, BRANCH, [])).toBe(`${REPO}#343`);
    expect(pullRequestToShow(`${REPO}#343`, undefined, real)).toBe(`${REPO}#343`);
    expect(pullRequestToShow(undefined, undefined, real)).toBeUndefined();
    expect(pullRequestToShow(undefined, BRANCH, [])).toBeUndefined();
  });

  describe("a thread whose note named no pull request", () => {
    it("shows the newest open pull request on the thread's own branch", () => {
      expect(pullRequestToShow(undefined, BRANCH, real)).toBe(`${REPO}#369`);
    });

    it("shows the newest merged one when none is open", () => {
      expect(pullRequestToShow(undefined, BRANCH, [onBranch(5, "merged"), onBranch(9, "merged")])).toBe(
        `${REPO}#9`,
      );
    });

    it("makes no guess when the branch matches pull requests in more than one repository", () => {
      const other: PullRequestRecord = { repo: "me/other", number: 4, branch: BRANCH, state: "open" };
      expect(pullRequestToShow(undefined, BRANCH, [onBranch(1, "open"), other])).toBeUndefined();
    });

    it("never matches on a shared branch name such as main", () => {
      const main = (n: number): PullRequestRecord => ({ ...onBranch(n, "open"), branch: "main" });
      expect(pullRequestToShow(undefined, "main", [main(1)])).toBeUndefined();
    });
  });

  it("looks only in the repository the thread named, never a same-numbered one elsewhere", () => {
    const elsewhere: PullRequestRecord[] = [{ repo: "me/other", number: 900, branch: BRANCH, state: "open" }];
    expect(pullRequestToShow(`${REPO}#343`, BRANCH, [...real.slice(0, 1), ...elsewhere])).toBe(`${REPO}#343`);
  });
});

describe("pull request health (show-pull-request-health)", () => {
  const open = (health?: PullRequestHealth): PullRequestRecord => ({
    ...record(1, "open"),
    ...(health !== undefined ? { health } : {}),
  });

  it("says conflicts first, then failing, then ready", () => {
    expect(pullRequestHealth(open({ merge: "conflicts", checks: "failing" }))).toBe("conflicts");
    expect(pullRequestHealth(open({ merge: "conflicts", checks: "passing" }))).toBe("conflicts");
    expect(pullRequestHealth(open({ merge: "clean", checks: "failing" }))).toBe("failing");
    expect(pullRequestHealth(open({ merge: "unknown", checks: "failing" }))).toBe("failing");
    expect(pullRequestHealth(open({ merge: "clean", checks: "passing" }))).toBe("ready");
  });

  it("says running after conflicts and failing, and before ready, with no count", () => {
    expect(pullRequestHealth(open({ merge: "clean", checks: "running" }))).toBe("running");
    expect(pullRequestHealth(open({ merge: "unknown", checks: "running" }))).toBe("running");
    expect(pullRequestHealth(open({ merge: "conflicts", checks: "running" }))).toBe("conflicts");
    expect(pullRequestHealth(open({ merge: "clean", checks: "failing" }))).toBe("failing");
  });

  it("says nothing when GitHub has not worked out the merge, or without a reading", () => {
    expect(pullRequestHealth(open({ merge: "unknown", checks: "passing" }))).toBeUndefined();
    expect(pullRequestHealth(open())).toBeUndefined();
  });

  it("never says failing or ready when checks cannot be read, but still says conflicts", () => {
    expect(pullRequestHealth(open({ merge: "clean", checks: "unreadable" }))).toBeUndefined();
    expect(pullRequestHealth(open({ merge: "unknown", checks: "unreadable" }))).toBeUndefined();
    expect(pullRequestHealth(open({ merge: "conflicts", checks: "unreadable" }))).toBe("conflicts");
  });

  it("says nothing for a draft, a merged or a closed pull request, even with a reading", () => {
    const health = { merge: "conflicts", checks: "failing" } as const;
    for (const state of ["draft", "merged", "closed"] as const) {
      expect(pullRequestHealth({ ...record(2, state), health })).toBeUndefined();
    }
  });
});

describe("which pull requests health is shown for", () => {
  const health = { merge: "clean", checks: "passing" } as const;
  const records: PullRequestRecord[] = [{ ...record(1, "open"), health }, record(2, "open")];

  it("looks up by the same key as the badge, in a fresh reading only", () => {
    const map = healthByPullRequest({ status: "connected", records });
    expect(map.get(`${REPO}#1`)).toBe("ready");
    expect(map.has(`${REPO}#2`)).toBe(false);
  });

  it("lists running pull requests with the time of their own reading, and only those", () => {
    const running = { merge: "clean", checks: "running", readAt: 1_000 } as const;
    const list: PullRequestRecord[] = [
      { ...record(1, "open"), health: running },
      { ...record(2, "open"), health: { merge: "clean", checks: "passing", readAt: 2_000 } },
      { ...record(3, "open"), health: { merge: "clean", checks: "running" } },
    ];
    const reading = { status: "connected", records: list } as const;
    expect(healthByPullRequest(reading).get(`${REPO}#1`)).toBe("running");
    const at = healthReadAtByPullRequest(reading);
    expect([...at.entries()]).toEqual([[`${REPO}#1`, 1_000]]);
    expect(healthReadAtByPullRequest({ status: "old", records: list }).size).toBe(0);
  });

  it("names the age of a reading only once it is more than 5 minutes behind", () => {
    const at = 10 * MINUTE;
    expect(minutesBehind(at, at + 4 * MINUTE)).toBeUndefined();
    expect(minutesBehind(at, at + 5 * MINUTE)).toBeUndefined();
    expect(minutesBehind(at, at + 7 * MINUTE + 20_000)).toBe(7);
    expect(minutesBehind(undefined, at)).toBeUndefined();
    expect(minutesBehind(at + MINUTE, at)).toBeUndefined();
  });

  it("gives nothing from an old or not-connected reading", () => {
    expect(healthByPullRequest({ status: "old", records }).size).toBe(0);
    expect(healthByPullRequest({ status: "not_connected", records }).size).toBe(0);
  });
});

describe("readyToMergePullRequests (ready-to-merge-pill 1.1, 1.2)", () => {
  const open = (number: number, health?: PullRequestHealth, state: PullRequestRecord["state"] = "open") => ({
    ...record(number, state),
    ...(health === undefined ? {} : { health }),
  });
  const ready: PullRequestHealth = { merge: "clean", checks: "passing" };
  const reading = (records: PullRequestRecord[], status: PullRequestReading["status"] = "connected") => ({
    status,
    records,
  });

  it("returns only open pull requests whose status is ready, newest pull request (highest number) first", () => {
    const result = readyToMergePullRequests(
      reading([
        open(1, ready),
        open(2, { merge: "clean", checks: "passing" }),
        open(3),
        open(4, ready, "draft"),
      ]),
    );
    expect(result.map((r) => r.number)).toEqual([2, 1]);
    expect(result[0]).toEqual({ key: `${REPO}#2`, repo: REPO, number: 2 });
  });

  it("gives nothing for an old or not-connected reading, so a stale ready never shows", () => {
    const records = [open(1, ready)];
    expect(readyToMergePullRequests(reading(records, "old"))).toEqual([]);
    expect(readyToMergePullRequests(reading(records, "not_connected"))).toEqual([]);
  });

  it("agrees with the row chip for every health case", () => {
    const cases: [PullRequestRecord, boolean][] = [
      [open(1, ready, "draft"), false],
      [open(2, { merge: "conflicts", checks: "passing" }), false],
      [open(3, { merge: "clean", checks: "failing" }), false],
      [open(4, { merge: "clean", checks: "running" as never }), false],
      [open(5, { merge: "clean", checks: "unreadable" }), false],
      [open(6, { merge: "unknown", checks: "passing" }), false],
      [open(7, ready), true],
      [open(8, ready, "merged"), false],
      [open(9, ready, "closed"), false],
    ];
    for (const [rec, counted] of cases) {
      const inPill = readyToMergePullRequests(reading([rec])).length === 1;
      expect(inPill).toBe(counted);
      expect(inPill).toBe(pullRequestHealth(rec) === "ready");
    }
  });
});
