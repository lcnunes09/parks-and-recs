import { describe, expect, it } from "vitest";
import { syncCloud, type CloudSyncState, type SyncCloudPorts } from "./sync-cloud.ts";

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
    buildFails?: boolean;
    state?: CloudSyncState;
  } = {},
) {
  const calls: string[] = [];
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
      deploy: () => {
        calls.push("deploy");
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
          ? Promise.reject(new Error("boom"))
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
  return { ports, calls, text: () => out.join("\n"), state: () => state };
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

describe("syncCloud: the cloud reporter (one-step-update)", () => {
  it("Reporter changed: publishes it, says the setup line changed and prints it", async () => {
    const { ports, calls, text, state } = fakes({ state: { relay: "tree-2", reporter: "a".repeat(64) } });
    await syncCloud(ports);
    expect(calls).toContain("publish");
    expect(text()).toContain("Your cloud setup line CHANGED");
    expect(text()).toContain(LINE);
    expect(text()).toContain("start a new thread");
    expect(state().reporter).toBe("c".repeat(64));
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
