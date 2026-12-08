import { describe, expect, it } from "vitest";
import { gatherFacts, type FactPorts } from "./gather-facts.ts";
import { buildStampOf } from "./sync-cloud.ts";

const FP = "tree-a-tree-b";
const SHA = "a".repeat(64);

function ports(
  change: {
    [K in keyof FactPorts]?: Partial<FactPorts[K]> | FactPorts[K];
  } = {},
): FactPorts {
  const base: FactPorts = {
    now: () => new Date("2026-12-08T10:00:00Z"),
    relayConfigured: () => true,
    git: {
      fetch: () => Promise.resolve(),
      behindCount: () => Promise.resolve(0),
      unreleasedSince: () => Promise.resolve(0),
      relayFingerprint: () => Promise.resolve(FP),
      checkClean: () => Promise.resolve({ ok: true }),
    },
    releases: { latestTag: () => Promise.resolve("v1.0.0"), runningTag: () => Promise.resolve("v1.0.0") },
    relay: {
      health: () => Promise.resolve({ build: buildStampOf(FP) }),
      currentNote: () => Promise.resolve({ n: 4, sha256: SHA }),
    },
    reporter: { builtChecksum: () => Promise.resolve(SHA) },
    cloudflare: { isSignedIn: () => Promise.resolve(true) },
    cloudSeen: {
      read: () => Promise.resolve({ latestBuild: 4, at: "2026-12-08T09:00:00Z", stableConfirmed: true }),
    },
    publishedAt: () => Promise.resolve("2026-12-08T08:00:00Z"),
    setupLine: () => Promise.resolve("the line"),
    otherComputers: () => Promise.resolve([]),
    state: () => Promise.resolve({ autoOn: false, updating: false }),
  };
  const overrides = new Map<string, unknown>(Object.entries(change));
  // Each override replaces or extends one port; a function port (such as `now`) is replaced whole.
  const merged = Object.fromEntries(
    Object.entries(base).map(([key, original]) => {
      const value = overrides.get(key);
      if (value === undefined) return [key, original];
      return [
        key,
        typeof value === "function" || typeof original === "function" ? value : { ...original, ...value },
      ];
    }),
  );
  return merged as unknown as FactPorts;
}

describe("gatherFacts", () => {
  it("everything matches: every fact says so and the check did not fail", async () => {
    expect(await gatherFacts(ports())).toMatchObject({
      checkFailed: false,
      codeBehind: 0,
      releaseBehind: false,
      unreleased: 0,
      relayBehind: false,
      reporterBehind: false,
      cloudReporter: "current",
      stableSetupConfirmed: true,
      cloudSetupLine: "the line",
      checkedAt: "2026-12-08T10:00:00.000Z",
    });
  });

  it("GitHub cannot be reached: the check failed and the amount behind is not guessed", async () => {
    const facts = await gatherFacts(ports({ git: { fetch: () => Promise.reject(new Error("offline")) } }));
    expect(facts.checkFailed).toBe(true);
    expect(facts.codeBehind).toBeUndefined();
    expect(facts.unreleased).toBeUndefined();
  });

  it("the relay cannot be reached: the check failed and the relay is not called up to date", async () => {
    const facts = await gatherFacts(ports({ relay: { health: () => Promise.resolve(undefined) } }));
    expect(facts.checkFailed).toBe(true);
    expect(facts.relayBehind).toBeUndefined();
  });

  it("no relay on this computer: the relay is never asked and nothing is behind", async () => {
    let asked = false;
    const facts = await gatherFacts(
      ports({
        relayConfigured: () => false,
        relay: {
          health: () => {
            asked = true;
            return Promise.resolve(undefined);
          },
        },
      }),
    );
    expect(asked).toBe(false);
    expect(facts.checkFailed).toBe(false);
    expect(facts.relayBehind).toBeUndefined();
  });

  it("a relay put online before builds were stamped is behind", async () => {
    const facts = await gatherFacts(
      ports({ relay: { health: () => Promise.resolve({ build: undefined }) } }),
    );
    expect(facts.relayBehind).toBe(true);
  });

  it("a relay stamped with other files is behind, and Cloudflare's sign-in is only then asked", async () => {
    let asked = 0;
    const facts = await gatherFacts(
      ports({
        relay: { health: () => Promise.resolve({ build: buildStampOf("older") }) },
        cloudflare: {
          isSignedIn: () => {
            asked += 1;
            return Promise.resolve(false);
          },
        },
      }),
    );
    expect(facts.relayBehind).toBe(true);
    expect(facts.cloudflareSignedIn).toBe(false);
    expect(asked).toBe(1);
  });

  it("a newly built reporter that is not online yet is behind; none online at all too", async () => {
    expect(
      (await gatherFacts(ports({ reporter: { builtChecksum: () => Promise.resolve("b".repeat(64)) } })))
        .reporterBehind,
    ).toBe(true);
    const none = await gatherFacts(ports({ relay: { currentNote: () => Promise.resolve("none") } }));
    expect(none.reporterBehind).toBe(true);
    expect(none.cloudReporter).toBe("none");
  });

  it("a newer release than the running one is behind", async () => {
    const facts = await gatherFacts(ports({ releases: { latestTag: () => Promise.resolve("v1.1.0") } }));
    expect(facts.releaseBehind).toBe(true);
  });

  it("counts merged changes that wait for a release", async () => {
    expect(
      (await gatherFacts(ports({ git: { unreleasedSince: () => Promise.resolve(4) } }))).unreleased,
    ).toBe(4);
  });

  it("no cloud thread has reported: the cloud is 'none' (not known yet), never 'current'", async () => {
    const facts = await gatherFacts(
      ports({ cloudSeen: { read: () => Promise.resolve({ stableConfirmed: false }) } }),
    );
    expect(facts.cloudReporter).toBe("none");
    expect(facts.stableSetupConfirmed).toBe(false);
  });

  it("an older reporter is 'older' only when it reported after the current one was published", async () => {
    const seen = (at: string) => ({
      cloudSeen: { read: () => Promise.resolve({ latestBuild: 3, at, stableConfirmed: true }) },
    });
    expect((await gatherFacts(ports(seen("2026-12-08T09:00:00Z")))).cloudReporter).toBe("older");
    expect((await gatherFacts(ports(seen("2026-12-08T07:00:00Z")))).cloudReporter).toBe("none");
  });

  it("a unclean folder is reported as it is", async () => {
    const clean = { ok: false as const, why: "on another branch" };
    expect((await gatherFacts(ports({ git: { checkClean: () => Promise.resolve(clean) } }))).clone).toEqual(
      clean,
    );
  });

  it("never throws, whatever a port does", async () => {
    const boom = () => Promise.reject(new Error("boom"));
    const facts = await gatherFacts(
      ports({
        git: {
          fetch: boom,
          behindCount: boom,
          unreleasedSince: boom,
          relayFingerprint: boom,
          checkClean: boom,
        },
        releases: { latestTag: boom, runningTag: boom },
        relay: { health: boom, currentNote: boom },
        reporter: { builtChecksum: boom },
        cloudflare: { isSignedIn: boom },
        cloudSeen: { read: boom },
        publishedAt: boom,
        setupLine: boom,
        otherComputers: boom,
        state: boom,
      }),
    );
    expect(facts.checkFailed).toBe(true);
  });
});
