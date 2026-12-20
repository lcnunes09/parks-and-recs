import { describe, expect, it } from "vitest";
import { GitHubRefusal } from "./github-port.ts";
import { InstallWatch, type InstallRead } from "./install-watch.ts";

const REPO = "o/r";
const TAG = "v1.2.0";
const T0 = Date.parse("2026-12-20T10:00:00Z");
const MIN = 60_000;
const SEC = 1000;

const both: InstallRead = {
  assets: [
    { name: `parks-and-recs-${TAG}.tgz`, state: "uploaded" },
    { name: `parks-and-recs-${TAG}.tgz.sha256`, state: "uploaded" },
  ],
};
const none: InstallRead = { assets: [] };

function setup(options: { installed?: string | null } = {}) {
  const clock = { now: T0 };
  const reads: { repo: string; tag: string }[] = [];
  const state: { answer: InstallRead | Error } = { answer: none };
  let changes = 0;
  const watch = new InstallWatch({
    read: (repo, tag) => {
      reads.push({ repo, tag });
      return state.answer instanceof Error ? Promise.reject(state.answer) : Promise.resolve(state.answer);
    },
    now: () => clock.now,
    installedVersion: () => options.installed ?? null,
    changed: () => {
      changes += 1;
    },
  });
  const advance = async (ms: number) => {
    clock.now += ms;
    await watch.tick();
  };
  return { watch, clock, reads, state, advance, changes: () => changes };
}

describe("InstallWatch", () => {
  it("says 'building' as soon as a release is published, and looks right away", async () => {
    const { watch, reads } = setup();
    watch.published({ repo: REPO, tag: TAG, at: T0 });
    await watch.tick();

    expect(reads).toEqual([{ repo: REPO, tag: TAG }]);
    expect(watch.view(REPO)).toMatchObject({ tag: TAG, status: "building", watching: true, busy: false });
  });

  it("looks every 30 seconds for 10 minutes, then every 2 minutes, then stops at 30 minutes", async () => {
    const { watch, reads, advance } = setup();
    watch.published({ repo: REPO, tag: TAG, at: T0 });
    await watch.tick();
    await advance(10 * SEC);
    expect(reads).toHaveLength(1); // not due yet
    await advance(20 * SEC);
    expect(reads).toHaveLength(2); // 30 s
    for (let i = 0; i < 19; i += 1) await advance(30 * SEC); // up to 10:30 minutes
    const afterTen = reads.length;
    await advance(30 * SEC);
    expect(reads).toHaveLength(afterTen); // now every 2 minutes
    await advance(90 * SEC);
    expect(reads).toHaveLength(afterTen + 1);

    for (let i = 0; i < 40; i += 1) await advance(MIN);
    const view = watch.view(REPO);
    expect(view).toMatchObject({ status: "missing", watching: false, stoppedAt: T0 + 30 * MIN });
    const total = reads.length;
    await advance(5 * MIN);
    expect(reads).toHaveLength(total); // stopped for good
  });

  it("is ready, and stops looking, once both files are attached", async () => {
    const { watch, reads, state, advance } = setup();
    watch.published({ repo: REPO, tag: TAG, at: T0 });
    await watch.tick();
    state.answer = both;
    await advance(30 * SEC);

    expect(watch.view(REPO)).toMatchObject({ status: "ready", watching: false });
    const count = reads.length;
    await advance(5 * MIN);
    expect(reads).toHaveLength(count);
  });

  it("says 'building' when only one of the two files is there", async () => {
    const { watch, state } = setup();
    state.answer = { assets: [both.assets[0] as InstallRead["assets"][number]] };
    watch.published({ repo: REPO, tag: TAG, at: T0 });
    await watch.tick();
    expect(watch.view(REPO)?.status).toBe("building");
  });

  it("says 'missing' from minute 20 and still turns ready when the files show up late", async () => {
    const { watch, state, advance } = setup();
    watch.published({ repo: REPO, tag: TAG, at: T0 });
    await watch.tick();
    await advance(20 * MIN);
    expect(watch.view(REPO)?.status).toBe("missing");
    expect(watch.view(REPO)?.watching).toBe(true);

    state.answer = both;
    await advance(2 * MIN);
    expect(watch.view(REPO)).toMatchObject({ status: "ready", watching: false });
  });

  it("is installed, without any look, when this computer already runs the version", async () => {
    const { watch, reads } = setup({ installed: TAG });
    watch.published({ repo: REPO, tag: TAG, at: T0 });
    await watch.tick();

    expect(watch.view(REPO)).toMatchObject({ status: "installed", watching: false });
    expect(reads).toHaveLength(0);
  });

  it("a newer release takes over and the older one is no longer looked at", async () => {
    const { watch, reads, advance } = setup();
    watch.published({ repo: REPO, tag: "v1.1.0", at: T0 });
    await watch.tick();
    watch.published({ repo: REPO, tag: TAG, at: T0 + MIN });
    await advance(MIN);
    reads.length = 0;
    await advance(30 * SEC);

    expect(watch.view(REPO)?.tag).toBe(TAG);
    expect(reads.every((r) => r.tag === TAG)).toBe(true);
  });

  it("offline: keeps the last status and its time, says it cannot reach GitHub, keeps trying", async () => {
    const { watch, state, advance } = setup();
    watch.published({ repo: REPO, tag: TAG, at: T0 });
    await watch.tick();
    const goodAt = watch.view(REPO)?.checkedAt;
    state.answer = new Error("fetch failed");
    await advance(30 * SEC);

    const view = watch.view(REPO);
    expect(view).toMatchObject({ status: "building", error: "unreachable", watching: true });
    expect(view?.checkedAt).toBe(goodAt);
    expect(view?.lastLookAt).toBe(T0 + 30 * SEC);
  });

  it("a refusal stops the looking and says so; Check again is the only way on", async () => {
    const { watch, reads, state, advance } = setup();
    watch.published({ repo: REPO, tag: TAG, at: T0 });
    state.answer = new GitHubRefusal("Resource not accessible");
    await watch.tick();

    expect(watch.view(REPO)).toMatchObject({ error: "refused", watching: false });
    const count = reads.length;
    await advance(5 * MIN);
    expect(reads).toHaveLength(count);

    state.answer = both;
    await watch.checkAgain(REPO);
    expect(watch.view(REPO)).toMatchObject({ status: "ready", watching: false });
    expect(watch.view(REPO)?.error).toBeUndefined();
  });

  it("never gives GitHub's own words to the screens", async () => {
    const { watch, state } = setup();
    watch.published({ repo: REPO, tag: TAG, at: T0 });
    state.answer = new GitHubRefusal("Bad credentials for token ghs_secret");
    await watch.tick();
    expect(JSON.stringify(watch.view(REPO))).not.toContain("ghs_secret");
  });

  it("Check again is only offered from minute 20 or after a refusal, and reads once, right away", async () => {
    const { watch, reads, advance } = setup();
    watch.published({ repo: REPO, tag: TAG, at: T0 });
    await watch.tick();
    reads.length = 0;
    await watch.checkAgain(REPO); // minute 0: not offered
    expect(reads).toHaveLength(0);

    await advance(20 * MIN);
    reads.length = 0;
    await watch.checkAgain(REPO);
    expect(reads).toHaveLength(1);
  });

  it("Check again after the office stopped looking reads once and does not start the schedule again", async () => {
    const { watch, reads, state, advance } = setup();
    watch.published({ repo: REPO, tag: TAG, at: T0 });
    await watch.tick();
    await advance(31 * MIN);
    state.answer = none;
    await watch.checkAgain(REPO);
    reads.length = 0;
    await advance(5 * MIN);

    expect(reads).toHaveLength(0);
    expect(watch.view(REPO)).toMatchObject({ status: "missing", watching: false });
  });

  it("a second press while a read is running is ignored, and the view says busy meanwhile", async () => {
    const clock = { now: T0 + 25 * MIN };
    let release: (value: InstallRead) => void = () => undefined;
    let reads = 0;
    const watch = new InstallWatch({
      read: () => {
        reads += 1;
        return new Promise<InstallRead>((resolve) => {
          release = resolve;
        });
      },
      now: () => clock.now,
      installedVersion: () => null,
      changed: () => undefined,
    });
    watch.published({ repo: REPO, tag: TAG, at: T0 });
    const first = watch.checkAgain(REPO);
    const second = watch.checkAgain(REPO);
    expect(watch.view(REPO)?.busy).toBe(true);
    release(none);
    await Promise.all([first, second]);

    expect(reads).toBe(1);
    expect(watch.view(REPO)?.busy).toBe(false);
  });

  it("builds the build link from the project and tag, never from GitHub's text", () => {
    const { watch } = setup();
    watch.published({ repo: REPO, tag: TAG, at: T0 });
    expect(watch.view(REPO)?.buildUrl).toBe("https://github.com/o/r/actions");
  });

  it("tells the windows when something they show changes, and not when nothing did", async () => {
    const { watch, changes, advance } = setup();
    watch.published({ repo: REPO, tag: TAG, at: T0 });
    await watch.tick();
    const first = changes();
    expect(first).toBeGreaterThan(0);
    await advance(10 * SEC); // not due: nothing new
    expect(changes()).toBe(first);
  });

  it("after a restart, picks up a release published less than 30 minutes ago and ignores older ones", async () => {
    const { watch, clock, reads } = setup();
    clock.now = T0 + 12 * MIN;
    watch.recover([
      { repo: REPO, version: TAG, at: T0 },
      { repo: "o/old", version: "v0.1.0", at: T0 - 90 * MIN },
    ]);
    await watch.tick();

    expect(reads.map((r) => r.repo)).toEqual([REPO]);
    expect(watch.view("o/old")).toBeUndefined();
  });

  it("makes no calls when nothing was published", async () => {
    const { reads, advance } = setup();
    await advance(10 * MIN);
    expect(reads).toHaveLength(0);
  });

  it("ignores the answer of a read that a newer release overtook, and never starts two reads of one project", async () => {
    const clock = { now: T0 };
    const pending: ((value: InstallRead) => void)[] = [];
    let reads = 0;
    const watch = new InstallWatch({
      read: () => {
        reads += 1;
        return new Promise<InstallRead>((resolve) => pending.push(resolve));
      },
      now: () => clock.now,
      installedVersion: () => null,
      changed: () => undefined,
    });
    watch.published({ repo: REPO, tag: "v1.1.0", at: T0 });
    const first = watch.tick();
    await watch.tick(); // a second pass while the first read runs starts nothing new
    expect(reads).toBe(1);

    watch.published({ repo: REPO, tag: TAG, at: T0 });
    pending[0]?.(both); // the old release's answer arrives late: files for another version
    await first;

    expect(watch.view(REPO)).toMatchObject({ tag: TAG, status: "building" });
    expect(watch.view(REPO)?.checkedAt).toBeUndefined();
  });

  it("says when the release was published, so the screens can tell the first 10 minutes from the rest", () => {
    const { watch } = setup();
    watch.published({ repo: REPO, tag: TAG, at: T0 });
    expect(watch.view(REPO)?.publishedAt).toBe(T0);
  });
});
