import { describe, expect, it } from "vitest";
import {
  PlainReasonError,
  buildStampOf,
  syncCloud,
  type CloudSyncState,
  type SyncCloudPorts,
} from "./sync-cloud.ts";

const LINE = '{ curl -fsS "https://relay.example.workers.dev/reporter/' + "c".repeat(64) + '" -o /tmp/x; }';

/** In-memory fakes for every port; `calls` records what really happened so tests can assert on it. */
function fakes(
  options: {
    configured?: boolean;
    repo?: { ok: true } | { ok: false; why: string };
    fingerprint?: string;
    signedIn?: boolean;
    deployFails?: boolean;
    reporterHash?: string;
    publishFails?: boolean;
    publishReason?: string;
    buildFails?: boolean;
    state?: CloudSyncState;
  } = {},
) {
  const calls: string[] = [];
  const stamps: string[] = [];
  const out: string[] = [];
  let state: CloudSyncState = options.state ?? {};
  const ports: SyncCloudPorts = {
    settings: { relayConfigured: () => options.configured ?? true },
    repo: {
      checkClean: () => Promise.resolve(options.repo ?? { ok: true }),
      relayFingerprint: () => Promise.resolve(options.fingerprint ?? "tree-2"),
    },
    relay: {
      isSignedIn: () => {
        calls.push("signed-in?");
        return Promise.resolve(options.signedIn ?? true);
      },
      deploy: (build) => {
        calls.push("deploy");
        stamps.push(build);
        return options.deployFails === true ? Promise.reject(new Error("boom")) : Promise.resolve();
      },
    },
    reporter: {
      build: () => {
        calls.push("build");
        if (options.buildFails === true) return Promise.reject(new Error("boom"));
        return Promise.resolve(options.reporterHash ?? "c".repeat(64));
      },
      publish: () => {
        calls.push("publish");
        return options.publishFails === true
          ? Promise.reject(
              options.publishReason !== undefined
                ? new PlainReasonError(options.publishReason)
                : new Error("boom"),
            )
          : Promise.resolve({ hash: options.reporterHash ?? "c".repeat(64), line: LINE });
      },
    },
    state: {
      read: () => Promise.resolve({ ...state }),
      write: (next) => {
        state = { ...next };
        calls.push("write-state");
        return Promise.resolve();
      },
    },
    log: (message) => out.push(message),
  };
  return { ports, calls, stamps, text: () => out.join("\n"), state: () => state };
}

describe("syncCloud: the relay (one-step-update)", () => {
  it("Relay files changed: puts the relay online and remembers it", async () => {
    const { ports, calls, text, state } = fakes({ state: { relay: "tree-1" }, fingerprint: "tree-2" });
    await syncCloud(ports);
    expect(calls).toContain("deploy");
    expect(text()).toContain("Relay: put online");
    expect(state().relay).toBe("tree-2");
  });

  it("Relay files did not change: says so and never contacts Cloudflare to deploy", async () => {
    const { ports, calls, text } = fakes({ state: { relay: "tree-2" }, fingerprint: "tree-2" });
    await syncCloud(ports);
    expect(calls).not.toContain("deploy");
    expect(calls).not.toContain("signed-in?");
    expect(text()).toContain("Relay: already up to date");
  });

  it("Cloudflare is not signed in: one line with how to sign in, nothing remembered, the rest carries on", async () => {
    const { ports, calls, text, state } = fakes({ signedIn: false, state: { relay: "tree-1" } });
    await syncCloud(ports);
    expect(calls).not.toContain("deploy");
    expect(text()).toContain("Relay: not updated");
    expect(text()).toContain("npx wrangler login");
    expect(state().relay).toBe("tree-1");
    expect(calls).toContain("build");
  });

  it("The relay could not be put online: one line, nothing remembered, the rest carries on", async () => {
    const { ports, calls, text, state } = fakes({ deployFails: true, state: { relay: "tree-1" } });
    await syncCloud(ports);
    expect(text()).toContain("Relay: could not be put online");
    expect(text()).toContain("npx wrangler deploy");
    expect(text()).not.toContain("boom");
    expect(state().relay).toBe("tree-1");
    expect(calls).toContain("build");
  });
});

describe("syncCloud: the relay's build stamp (automatic-updates)", () => {
  it("puts the relay online with a stamp that is a plain fingerprint of its files", async () => {
    const { ports, stamps } = fakes({ state: {} });
    await syncCloud(ports);
    expect(stamps).toEqual([buildStampOf("tree-2")]);
    expect(stamps[0]).toMatch(/^[0-9a-f]{64}$/);
  });

  it("gives the same stamp for the same files and another for changed files", () => {
    expect(buildStampOf("a-b")).toBe(buildStampOf("a-b"));
    expect(buildStampOf("a-b")).not.toBe(buildStampOf("a-c"));
  });
});

describe("syncCloud: the cloud reporter (one-step-update)", () => {
  it("Reporter changed, same setup line: publishes it and says there is nothing to paste", async () => {
    const { ports, calls, text, state } = fakes({
      state: { relay: "tree-2", reporter: "a".repeat(64), line: LINE },
    });
    await syncCloud(ports);
    expect(calls).toContain("publish");
    expect(text()).toContain("Your cloud setup line is unchanged");
    expect(text()).not.toContain(LINE);
    expect(state().reporter).toBe("c".repeat(64));
  });

  it("Setup line differs from the one shown before (new key or address): says it CHANGED and prints it", async () => {
    const { ports, text, state } = fakes({
      state: { relay: "tree-2", reporter: "a".repeat(64), line: "an older line" },
    });
    await syncCloud(ports);
    expect(text()).toContain("Your cloud setup line CHANGED");
    expect(text()).toContain(LINE);
    expect(text()).toContain("start a new thread");
    expect(state().line).toBe(LINE);
  });

  it("A computer that used the older pinned line: one last paste of the stable line, and the old one keeps working", async () => {
    const { ports, text } = fakes({ state: { relay: "tree-2", reporter: "a".repeat(64) } });
    await syncCloud(ports);
    expect(text()).toContain("one last time");
    expect(text()).toContain("never changes again");
    expect(text()).toContain("older line keeps working");
    expect(text()).toContain(LINE);
  });

  it("Remembers when the reporter was published, when it has a clock", async () => {
    const { ports, state } = fakes({ state: {} });
    await syncCloud({ ...ports, now: () => new Date("2026-12-08T10:00:00Z") });
    expect(state().publishedAt).toBe("2026-12-08T10:00:00.000Z");
  });

  it("Remembers the line only as a fingerprint of what was shown, never anything secret", async () => {
    const { ports, state } = fakes({ state: {} });
    await syncCloud(ports);
    expect(state().line).toBe(LINE);
  });

  it("Reporter did not change: publishes nothing and says there is nothing to paste", async () => {
    const { ports, calls, text } = fakes({ state: { relay: "tree-2", reporter: "c".repeat(64) } });
    await syncCloud(ports);
    expect(calls).not.toContain("publish");
    expect(text()).toContain("nothing to paste");
    expect(text()).not.toContain(LINE);
  });

  it("First time on a computer: publishes, prints the line, and says no paste is needed if it already matches", async () => {
    const { ports, calls, text } = fakes({ state: {} });
    await syncCloud(ports);
    expect(calls).toContain("deploy");
    expect(calls).toContain("publish");
    expect(text()).toContain(LINE);
    expect(text()).toContain("already shows this exact line");
  });

  it("The reporter could not be published: one line, nothing remembered", async () => {
    const { ports, text, state } = fakes({ publishFails: true, state: { relay: "tree-2" } });
    await syncCloud(ports);
    expect(text()).toContain("Cloud reporter: could not be published");
    expect(text()).toContain("npm run office:publish-reporter");
    expect(state().reporter).toBeUndefined();
  });

  it("Says why the publish failed when the script gave a plain reason", async () => {
    const { ports, text } = fakes({
      publishFails: true,
      publishReason: "The relay did not take the reporter.",
    });
    await syncCloud(ports);
    expect(text()).toContain("Cloud reporter: could not be published");
    expect(text()).toContain("Reason: The relay did not take the reporter.");
  });

  it("Never repeats an error that is not a plain reason", async () => {
    const { ports, text } = fakes({ publishFails: true });
    await syncCloud(ports);
    expect(text()).not.toContain("boom");
  });

  it("The reporter could not be built: one line, nothing published", async () => {
    const { ports, calls, text } = fakes({ buildFails: true });
    await syncCloud(ports);
    expect(calls).not.toContain("publish");
    expect(text()).toContain("Cloud reporter: could not be built");
  });

  it("Keeps what the relay step remembered when the reporter step fails", async () => {
    const { ports, state } = fakes({ publishFails: true, state: { relay: "tree-1" } });
    await syncCloud(ports);
    expect(state().relay).toBe("tree-2");
  });
});

describe("syncCloud: staying out of the way (one-step-update)", () => {
  it("No relay set up: skips both steps without a word", async () => {
    const { ports, calls, text } = fakes({ configured: false });
    await syncCloud(ports);
    expect(calls).toEqual([]);
    expect(text()).toBe("");
  });

  it("Not on a clean main: skips both with one line saying why, so old code is never put online", async () => {
    const { ports, calls, text } = fakes({
      repo: { ok: false, why: "this folder is on the branch fix/x, not main" },
    });
    await syncCloud(ports);
    expect(calls).toEqual([]);
    expect(text()).toContain("this folder is on the branch fix/x");
    expect(text()).toContain("not updated");
  });

  it("Never prints a key or Cloudflare's own output", async () => {
    const { ports, text } = fakes({ deployFails: true, publishFails: true });
    await syncCloud(ports);
    expect(text()).not.toMatch(/key|token|@/i);
  });
});
