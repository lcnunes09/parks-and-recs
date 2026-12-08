import { describe, expect, it } from "vitest";
import { updateStatus, type UpdateFacts } from "./update-status.ts";

const CHECKED = "2026-12-08T09:00:00.000Z";

/** A computer with a relay, in step with everything, auto mode off. Each test changes only what it is about. */
const settled: UpdateFacts = {
  checkedAt: CHECKED,
  checkFailed: false,
  updating: false,
  autoOn: false,
  relayConfigured: true,
  codeBehind: 0,
  releaseBehind: false,
  unreleased: 0,
  relayBehind: false,
  reporterBehind: false,
  cloudReporter: "current",
  stableSetupConfirmed: true,
  cloudflareSignedIn: true,
  clone: { ok: true },
  otherComputers: [],
};
const facts = (change: Partial<UpdateFacts>): UpdateFacts => ({ ...settled, ...change });
const LINE = "node -e 'the stable line' || true";

describe("updateStatus: the five states", () => {
  it("nothing waiting: up to date, with when it checked", () => {
    const status = updateStatus(settled);
    expect(status.state).toBe("up_to_date");
    expect(status.action).toBeUndefined();
    expect(status.more).toBe(0);
    expect(status.checkedAt).toBe(CHECKED);
  });

  it("the check could not run: says so, and never claims up to date", () => {
    const status = updateStatus(facts({ checkFailed: true }));
    expect(status.state).toBe("cannot_check");
    expect(status.headline).not.toMatch(/up to date/i);
    expect(status.action).toBeUndefined();
  });

  it("an unknown amount of code behind is a check that did not run, not a guess", () => {
    expect(updateStatus(facts({ codeBehind: undefined })).state).toBe("cannot_check");
  });

  it("an update is running right now: updating", () => {
    expect(updateStatus(facts({ updating: true, codeBehind: 2, autoOn: true })).state).toBe("updating");
  });

  it("auto on and something waits that it can apply: it will handle it, you do nothing", () => {
    const status = updateStatus(facts({ autoOn: true, codeBehind: 3, reporterBehind: true }));
    expect(status.state).toBe("will_handle");
    expect(status.action).toBeUndefined();
    expect(status.will).toEqual(["bring in the merged changes", "publish the cloud reporter"]);
  });

  it("auto off and something waits: one thing left for you, the update itself", () => {
    const status = updateStatus(facts({ codeBehind: 3 }));
    expect(status.state).toBe("needs_you");
    expect(status.action?.kind).toBe("update_now");
    expect(status.action?.command).toBe("parks-update");
  });
});

describe("updateStatus: one action at a time, in a fixed order", () => {
  const everything = facts({
    codeBehind: 2,
    relayBehind: true,
    reporterBehind: true,
    unreleased: 4,
    stableSetupConfirmed: false,
    cloudflareSignedIn: false,
    clone: { ok: false, why: "there are unsaved changes in the project folder" },
    autoOn: true,
    cloudSetupLine: LINE,
  });

  it("an unclean folder comes first, because nothing else can be applied until it is clean", () => {
    const status = updateStatus(everything);
    expect(status.action?.kind).toBe("clean_folder");
    expect(status.more).toBe(3);
  });

  it("then signing in to Cloudflare", () => {
    const status = updateStatus({ ...everything, clone: { ok: true } });
    expect(status.action?.kind).toBe("sign_in_cloudflare");
    expect(status.action?.command).toBe("cd apps/relay && npx wrangler login");
    expect(status.more).toBe(2);
  });

  it("a step that keeps failing is named after the blockers, with the command that shows why", () => {
    const status = updateStatus(
      facts({ autoOn: true, relayBehind: true, stuck: "relay_and_reporter", stableSetupConfirmed: false }),
    );
    expect(status.action?.kind).toBe("fix_failed_step");
    expect(status.action?.command).toBe("npm run office:sync-cloud");
    expect(status.more).toBe(1);
  });

  it("then the one-time cloud paste, with the line ready to copy", () => {
    const status = updateStatus({ ...everything, clone: { ok: true }, cloudflareSignedIn: true });
    expect(status.action?.kind).toBe("paste_cloud_line");
    expect(status.action?.command).toBe(LINE);
    expect(status.action?.cannotSee).toMatch(/cannot see whether it was pasted/);
    expect(status.more).toBe(1);
  });

  it("then publishing a release, and says it is your decision", () => {
    const status = updateStatus({
      ...everything,
      clone: { ok: true },
      cloudflareSignedIn: true,
      stableSetupConfirmed: true,
    });
    expect(status.action?.kind).toBe("publish_release");
    expect(status.action?.what).toMatch(/4 changes/);
    expect(status.action?.what).toMatch(/your decision/);
    expect(status.more).toBe(0);
  });

  it("two things need you: names only the first and says one more is waiting", () => {
    const status = updateStatus(
      facts({ relayBehind: true, cloudflareSignedIn: false, unreleased: 2, autoOn: true }),
    );
    expect(status.action?.kind).toBe("sign_in_cloudflare");
    expect(status.more).toBe(1);
  });

  it("an action disappears as soon as the facts say it is done, and does not come back", () => {
    const pasted = updateStatus(facts({ stableSetupConfirmed: true, cloudSetupLine: LINE }));
    expect(pasted.action).toBeUndefined();
    expect(pasted.state).toBe("up_to_date");
  });

  it("Cloudflare signed out names its command and says the update finishes by itself afterwards", () => {
    const action = updateStatus(facts({ relayBehind: true, cloudflareSignedIn: false, autoOn: true })).action;
    expect(action?.after).toMatch(/finish by itself/);
  });

  it("a signed-out Cloudflare is not a task when the relay is not behind", () => {
    expect(updateStatus(facts({ cloudflareSignedIn: false })).action).toBeUndefined();
  });

  it("an unclean folder is not a task when nothing is waiting", () => {
    const status = updateStatus(facts({ clone: { ok: false, why: "this folder is on another branch" } }));
    expect(status.action).toBeUndefined();
    expect(status.state).toBe("up_to_date");
  });

  it("with auto on, the steps it can still do are listed while the blocked one is your action", () => {
    const status = updateStatus(
      facts({ autoOn: true, codeBehind: 1, relayBehind: true, cloudflareSignedIn: false }),
    );
    expect(status.state).toBe("needs_you");
    expect(status.will).toEqual(["bring in the merged changes"]);
  });

  it("the folder's reason is carried in plain words", () => {
    const status = updateStatus(
      facts({ codeBehind: 1, clone: { ok: false, why: "this folder is on the branch work, not main" } }),
    );
    expect(status.action?.what).toContain("this folder is on the branch work, not main");
  });
});

describe("updateStatus: only what it knows", () => {
  it("lists each item as up to date, behind, not known yet or not applicable", () => {
    const status = updateStatus(
      facts({ cloudReporter: "none", relayBehind: undefined, reporterBehind: true }),
    );
    expect(status.items).toEqual({
      code: "up to date",
      release: "up to date",
      relay: "not known yet",
      reporter: "behind",
      cloud: "not known yet",
    });
  });

  it("no cloud thread has reported: the cloud item says not known yet, and does not block up to date", () => {
    const status = updateStatus(facts({ cloudReporter: "none" }));
    expect(status.items.cloud).toBe("not known yet");
    expect(status.state).toBe("up_to_date");
  });

  it("a cloud thread running an older reporter shows the cloud as behind", () => {
    expect(updateStatus(facts({ cloudReporter: "older" })).items.cloud).toBe("behind");
  });

  it("no relay on this computer: relay and cloud items are not applicable and never left for you", () => {
    const status = updateStatus(
      facts({
        relayConfigured: false,
        relayBehind: undefined,
        reporterBehind: undefined,
        cloudReporter: "none",
        stableSetupConfirmed: false,
        cloudflareSignedIn: false,
        unreleased: 0,
      }),
    );
    expect(status.items.relay).toBe("not applicable");
    expect(status.items.reporter).toBe("not applicable");
    expect(status.items.cloud).toBe("not applicable");
    expect(status.action).toBeUndefined();
    expect(status.state).toBe("up_to_date");
  });

  it("the release item counts changes that affect the office and are not in any release", () => {
    expect(updateStatus(facts({ unreleased: 3 })).items.release).toBe("behind");
    expect(updateStatus(facts({ unreleased: undefined })).items.release).toBe("not known yet");
  });
});

describe("updateStatus: other computers", () => {
  it("names a second computer that is behind, without making it a task for this one", () => {
    const status = updateStatus(facts({ otherComputers: [{ name: "Laptop", behind: true }] }));
    expect(status.otherBehind).toEqual(["Laptop"]);
    expect(status.action).toBeUndefined();
    expect(status.state).toBe("up_to_date");
  });

  it("says nothing about a second computer that is in step", () => {
    expect(updateStatus(facts({ otherComputers: [{ name: "Laptop", behind: false }] })).otherBehind).toEqual(
      [],
    );
  });
});

describe("updateStatus: wording", () => {
  it("never puts a key, token or account detail in anything it says", () => {
    const status = updateStatus(
      facts({ codeBehind: 1, relayBehind: true, cloudflareSignedIn: false, cloudSetupLine: LINE }),
    );
    const text = JSON.stringify(status);
    expect(text).not.toMatch(/bearer|token|secret|@[a-z]+\./i);
  });
});
