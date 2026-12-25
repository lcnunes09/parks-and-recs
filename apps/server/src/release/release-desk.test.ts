import Database from "better-sqlite3";
import { beforeEach, describe, expect, it } from "vitest";
import { ApprovalLedger } from "./approval.ts";
import { FakeGitHub, HEALTHY } from "./fake-github.ts";
import { ReleaseHistory } from "./history.ts";
import { ReleaseDesk } from "./release-desk.ts";
import { ReleaseDoor } from "./release-door.ts";

let github: FakeGitHub;
let desk: ReleaseDesk;
let history: ReleaseHistory;
let n = 0;

beforeEach(() => {
  github = new FakeGitHub();
  const ledger = new ApprovalLedger(() => 1_000);
  history = ReleaseHistory.open(new Database(":memory:"), () => 1_000);
  const door = new ReleaseDoor({ github, ledger, history, allowList: ["o/r"] });
  desk = new ReleaseDesk({ door, ledger, newId: () => `id${String((n += 1))}`, now: () => 5_000 });
});

describe("the release request and card (spec: The owner approves each release)", () => {
  it("a request that passes every check becomes a Release card with a proposed version and notes", async () => {
    const entry = await desk.request({ repo: "o/r" });
    expect(entry).toMatchObject({ state: "ready", repo: "o/r", version: "v1.1.0", sha: HEALTHY.headSha });
    expect(entry.notes).toContain("Add a thing");
    expect(entry).toMatchObject({ lastTag: "v1.0.0", suggested: true });
    expect(desk.view().open).toHaveLength(1);
  });

  it("the owner's version overrides the proposal", async () => {
    const chosen = await desk.request({ repo: "o/r", version: "v2.0.0" });
    expect(chosen).toMatchObject({ version: "v2.0.0", suggested: false });
  });

  it("a failed check stops it with the reason and no Release button", async () => {
    github.facts = { ...HEALTHY, mainChecks: "failing" };
    const entry = await desk.request({ repo: "o/r" });
    expect(entry.state).toBe("stopped");
    expect(entry.reason).toMatch(/failing/);
    expect((await desk.release(entry.id))?.state).toBe("stopped");
    expect(github.published).toEqual([]);
  });

  it("a project that is not on the list is stopped", async () => {
    expect((await desk.request({ repo: "o/other" })).state).toBe("stopped");
  });

  it("Release publishes through the door and closes the card with the link", async () => {
    const { id } = await desk.request({ repo: "o/r" });
    const done = await desk.release(id);
    expect(done).toMatchObject({ state: "done", link: "https://github.com/o/r/releases/tag/v1.1.0" });
    expect(github.published).toHaveLength(1);
  });

  it("pressing Release twice at once publishes one release and both presses see it done", async () => {
    const { id } = await desk.request({ repo: "o/r" });
    const [first, second] = await Promise.all([desk.release(id), desk.release(id)]);
    expect(github.published).toHaveLength(1);
    expect(first?.state).toBe("done");
    expect(second?.state).toBe("done");
  });

  it("if the main line moved, Release stops and asks again", async () => {
    const { id } = await desk.request({ repo: "o/r" });
    github.facts = { ...HEALTHY, headSha: "d".repeat(40) };
    const stopped = await desk.release(id);
    expect(stopped?.state).toBe("stopped");
    expect(github.published).toEqual([]);
  });

  it("a saved draft is reported as stopped with the draft link", async () => {
    const { id } = await desk.request({ repo: "o/r" });
    github.failHead = true;
    const out = await desk.release(id);
    expect(out).toMatchObject({ state: "stopped" });
    expect(out?.link).toContain("v1.1.0");
    expect(github.published[0]?.draft).toBe(true);
  });

  it("a stopped card says when its checks were read, not that they pass now (spec: A stopped card does not show old checks as current)", async () => {
    const { id } = await desk.request({ repo: "o/r" });
    github.failHead = true;
    const out = await desk.release(id);
    expect(out).toMatchObject({ state: "stopped", readAt: 5_000 });
  });

  it("editing the version or notes re-checks them; Release stays unavailable until they pass", async () => {
    const { id } = await desk.request({ repo: "o/r" });
    const bad = await desk.edit(id, { version: "v1.0.0" });
    expect(bad?.state).toBe("stopped");
    const secret = await desk.edit(id, { version: "v1.2.0", notes: `key sk-ant-api03-${"z".repeat(40)}` });
    expect(secret?.state).toBe("stopped");
    const good = await desk.edit(id, { notes: "My own words" });
    expect(good).toMatchObject({ state: "ready", version: "v1.2.0", notes: "My own words" });
    await desk.release(id);
    expect(github.published[0]).toMatchObject({ version: "v1.2.0", notes: "My own words" });
  });

  it("Not now keeps the notes held; Release this now checks everything again first", async () => {
    const { id } = await desk.request({ repo: "o/r" });
    expect(desk.notNow(id)?.state).toBe("held");
    expect(desk.view().held).toHaveLength(1);
    expect(desk.view().open).toHaveLength(0);
    github.facts = { ...HEALTHY, mainChecks: "running" };
    expect((await desk.checkAgain(id))?.state).toBe("stopped");
    github.facts = HEALTHY;
    expect((await desk.checkAgain(id))?.state).toBe("ready");
  });

  it("an unanswered card publishes nothing and stays open", async () => {
    await desk.request({ repo: "o/r" });
    expect(github.published).toEqual([]);
    expect(desk.view().open).toHaveLength(1);
  });

  it("an unknown id changes nothing", async () => {
    expect(await desk.release("nope")).toBeUndefined();
    expect(desk.notNow("nope")).toBeUndefined();
    expect(await desk.edit("nope", {})).toBeUndefined();
    expect(await desk.checkAgain("nope")).toBeUndefined();
  });

  it("a done release leaves the open list and cannot be released twice", async () => {
    const { id } = await desk.request({ repo: "o/r" });
    await desk.release(id);
    expect((await desk.release(id))?.state).toBe("done");
    expect(github.published).toHaveLength(1);
    expect(desk.view().open).toHaveLength(0);
  });
});

describe("who asked (release-requests)", () => {
  const askedBy = {
    thread: "s-1",
    role: "release keeper",
    at: 5,
    pickedUpAt: 9,
    recognised: true,
    line: "ready",
  };

  it("a card opened from a request says who asked, and keeps saying it after every re-check and edit", async () => {
    const entry = await desk.request({ repo: "o/r", askedBy });
    expect(entry.askedBy).toEqual(askedBy);

    expect((await desk.checkAgain(entry.id))?.askedBy).toEqual(askedBy);
    expect((await desk.edit(entry.id, { notes: "mine" }))?.askedBy).toEqual(askedBy);
    expect((await desk.release(entry.id))?.askedBy).toEqual(askedBy);
  });

  it("a publish from a card a thread asked for records that thread, and a local card records none", async () => {
    const asked = await desk.request({ repo: "o/r", askedBy });
    await desk.release(asked.id);
    expect(history.published()).toEqual([
      expect.objectContaining({ repo: "o/r", version: "v1.1.0", thread: "s-1" }),
    ]);
    const local = await desk.request({ repo: "o/r" });
    await desk.release(local.id);
    expect(history.published()[1]?.thread).toBeUndefined();
  });

  it("a card opened locally has no asker line", async () => {
    const entry = await desk.request({ repo: "o/r" });
    expect(entry).not.toHaveProperty("askedBy");
  });

  it("finds the open card of a project, and not a held or finished one", async () => {
    expect(desk.openCardFor("o/r")).toBeUndefined();
    const { id } = await desk.request({ repo: "o/r" });
    expect(desk.openCardFor("o/r")).toBe(id);
    desk.notNow(id);
    expect(desk.openCardFor("o/r")).toBeUndefined();
  });
});
