import { describe, expect, it } from "vitest";
import { InstallFileNotReady, NoReleasesError } from "./ports.ts";
import { restartOffice, rollbackOffice, updateOffice, type UpdaterPorts } from "./update-office.ts";

/** In-memory fakes for every port, recording what happened so tests can assert on it. */
function fakes(options: {
  installed?: string[];
  current?: string | null;
  latest?: string;
  /** The project has no releases yet. */
  noReleases?: boolean;
  /** The release exists but its install file is not attached. */
  installFile?: "building" | "missing";
  checksumMatches?: boolean;
  healthy?: (tag: string) => boolean;
  serviceInstalled?: boolean;
  /** Another office (for example one started from your code folder) already holds the port and answers as this. */
  otherOffice?: string;
  /** What the background service wrote while the new version tried to start. */
  startLog?: string[];
}) {
  const log: string[] = [];
  const state = {
    installed: [...(options.installed ?? [])],
    current: options.current ?? null,
    removedDownloads: 0,
  };
  const ports: UpdaterPorts = {
    releases: {
      latestTag: () =>
        options.noReleases === true
          ? Promise.reject(new NoReleasesError("alex/my-office"))
          : Promise.resolve(options.latest ?? "v1.1.0"),
      download: (tag) => {
        log.push(`download ${tag}`);
        if (options.installFile !== undefined)
          return Promise.reject(new InstallFileNotReady(tag, options.installFile));
        return Promise.resolve({
          packagePath: `/tmp/${tag}.tgz`,
          expectedSha256: "a".repeat(64),
          cleanup: () => {
            state.removedDownloads += 1;
            return Promise.resolve();
          },
        });
      },
    },
    hasher: {
      sha256: () => Promise.resolve(options.checksumMatches === false ? "b".repeat(64) : "a".repeat(64)),
    },
    versions: {
      installed: () => Promise.resolve([...state.installed]),
      current: () => Promise.resolve(state.current),
      install: (tag) => {
        log.push(`install ${tag}`);
        state.installed.push(tag);
        return Promise.resolve();
      },
      activate: (tag) => {
        log.push(`activate ${tag}`);
        state.current = tag;
        return Promise.resolve();
      },
      remove: (tag) => {
        log.push(`remove ${tag}`);
        state.installed = state.installed.filter((t) => t !== tag);
        return Promise.resolve();
      },
    },
    service: {
      isInstalled: () => Promise.resolve(options.serviceInstalled ?? true),
      ...(options.startLog !== undefined ? { recentLog: () => Promise.resolve(options.startLog ?? []) } : {}),
      restart: () => {
        log.push("restart");
        return Promise.resolve();
      },
    },
    health: {
      check: (expected) => {
        log.push(`check ${expected}`);
        if (options.otherOffice !== undefined)
          return Promise.resolve({ kind: "other" as const, version: options.otherOffice });
        const healthy = (options.healthy ?? (() => true))(state.current ?? "");
        return Promise.resolve(healthy ? { kind: "healthy" as const } : { kind: "down" as const });
      },
    },
    log: (message) => log.push(`log: ${message}`),
  };
  return { ports, log, state };
}

describe("updateOffice", () => {
  it("while the install file is still being built, says so, never mentions the Release workflow, changes nothing", async () => {
    const { ports, log, state } = fakes({
      current: "v1.0.0",
      installed: ["v1.0.0"],
      installFile: "building",
    });

    expect(await updateOffice(ports)).toEqual({ status: "install_file_not_ready", version: "v1.1.0" });

    const said = log.filter((line) => line.startsWith("log:")).join("\n");
    expect(said).toContain("The install file is still being built, try again in a few minutes.");
    expect(said).not.toMatch(/workflow/i);
    expect(said).toMatch(/nothing was changed/i);
    expect(state.current).toBe("v1.0.0");
    expect(state.installed).toEqual(["v1.0.0"]);
  });

  it("when the build did not finish, names the version and gives the steps to re-run it", async () => {
    const { ports, log, state } = fakes({ current: "v1.0.0", installed: ["v1.0.0"], installFile: "missing" });

    expect(await updateOffice(ports)).toEqual({ status: "install_file_not_ready", version: "v1.1.0" });

    const said = log.filter((line) => line.startsWith("log:")).join("\n");
    expect(said).toContain("v1.1.0");
    expect(said).toMatch(/did not finish/i);
    expect(said).toMatch(/Release workflow/);
    expect(said).toMatch(/Re-run all jobs/);
    expect(said).toMatch(/parks-update again/);
    expect(said).toMatch(/nothing was changed/i);
    expect(state.current).toBe("v1.0.0");
  });

  it("a copy with no releases yet gets a plain line and an offer, not an error, and nothing changes", async () => {
    const { ports, log, state } = fakes({ current: "v1.0.0", installed: ["v1.0.0"], noReleases: true });

    expect(await updateOffice(ports)).toEqual({ status: "no_releases", repo: "alex/my-office" });
    expect(state.current).toBe("v1.0.0");
    expect(log.some((line) => line.includes("alex/my-office) has no releases yet"))).toBe(true);
    expect(log.some((line) => line.includes("npm run office:follow-original"))).toBe(true);
    expect(log.filter((line) => !line.startsWith("log:"))).toEqual([]);
  });

  it("on a new computer, installs the version and says how to start the office, instead of failing to restart", async () => {
    const { ports, log, state } = fakes({ serviceInstalled: false });

    expect(await updateOffice(ports)).toEqual({ status: "installed_not_running", version: "v1.1.0" });
    expect(state.current).toBe("v1.1.0");
    expect(log).not.toContain("restart");
    expect(log.join("\n")).toContain("npm run office:install-service");
  });

  it("when already up to date, says how to restart after changing office.env", async () => {
    const { ports, log } = fakes({ installed: ["v1.1.0"], current: "v1.1.0" });

    await updateOffice(ports);

    expect(log).toContain("log: Changed office.env? Run npm run office:restart.");
  });

  it("does nothing when the latest release is already running", async () => {
    const { ports, log } = fakes({ installed: ["v1.0.0"], current: "v1.0.0", latest: "v1.0.0" });
    expect(await updateOffice(ports)).toEqual({ status: "up_to_date", version: "v1.0.0" });
    expect(log.filter((l) => !l.startsWith("log:"))).toEqual([]);
  });

  it("installs, switches, restarts and confirms health", async () => {
    const { ports, log, state } = fakes({ installed: ["v1.0.0"], current: "v1.0.0" });
    expect(await updateOffice(ports)).toEqual({ status: "updated", from: "v1.0.0", to: "v1.1.0" });
    expect(log.filter((l) => !l.startsWith("log:"))).toEqual([
      "download v1.1.0",
      "install v1.1.0",
      "activate v1.1.0",
      "restart",
      "check v1.1.0",
    ]);
    expect(state.current).toBe("v1.1.0");
    expect(state.removedDownloads).toBe(1);
  });

  it("stops before installing when the checksum does not match", async () => {
    const { ports, log, state } = fakes({ installed: ["v1.0.0"], current: "v1.0.0", checksumMatches: false });
    expect(await updateOffice(ports)).toEqual({ status: "checksum_mismatch", version: "v1.1.0" });
    expect(log).not.toContain("install v1.1.0");
    expect(state.current).toBe("v1.0.0");
    expect(state.removedDownloads).toBe(1);
  });

  it("shows what the office said while it tried to start, before going back", async () => {
    const { ports, log } = fakes({
      installed: ["v1.0.0"],
      current: "v1.0.0",
      healthy: (tag) => tag !== "v1.1.0",
      startLog: ["Error: Cannot find module 'x'", "    at main.ts:3"],
    });
    await updateOffice(ports);
    const said = log.filter((l) => l.startsWith("log:")).join("\n");
    expect(said).toContain("What the office said while it tried to start");
    expect(said).toContain("Cannot find module 'x'");
    // Shown before the switch back, because going back restarts the service and its log moves on.
    expect(log.findIndex((l) => l.includes("Cannot find module"))).toBeLessThan(
      log.indexOf("activate v1.0.0"),
    );
  });

  it("says plainly when the service wrote nothing, so the failure is not silent", async () => {
    const { ports, log } = fakes({
      installed: ["v1.0.0"],
      current: "v1.0.0",
      healthy: (tag) => tag !== "v1.1.0",
      startLog: [],
    });
    await updateOffice(ports);
    expect(log.join("\n")).toContain("wrote nothing");
  });

  it("does not print a start log when the new version was healthy", async () => {
    const { ports, log } = fakes({ installed: ["v1.0.0"], current: "v1.0.0", startLog: ["noise"] });
    await updateOffice(ports);
    expect(log.join("\n")).not.toContain("noise");
  });

  it("switches back and restarts when the new version fails its health check", async () => {
    const { ports, log, state } = fakes({
      installed: ["v1.0.0"],
      current: "v1.0.0",
      healthy: (tag) => tag !== "v1.1.0",
    });
    expect(await updateOffice(ports)).toEqual({ status: "rolled_back", from: "v1.1.0", to: "v1.0.0" });
    expect(state.current).toBe("v1.0.0");
    // Switch back first (the office comes back quickly), then delete the broken version.
    expect(log.filter((l) => !l.startsWith("log:")).slice(-4)).toEqual([
      "activate v1.0.0",
      "restart",
      "check v1.0.0",
      "remove v1.1.0",
    ]);
  });

  it("reports a failure when a first install is unhealthy and there is nothing to go back to", async () => {
    const { ports, state } = fakes({ healthy: () => false });
    expect(await updateOffice(ports)).toEqual({ status: "failed", version: "v1.1.0" });
    expect(state.current).toBe("v1.1.0");
  });

  it("keeps only the running version and the one before it", async () => {
    const { ports, state } = fakes({ installed: ["v0.8.0", "v0.9.0", "v1.0.0"], current: "v1.0.0" });
    await updateOffice(ports);
    expect(state.installed).toEqual(["v1.0.0", "v1.1.0"]);
  });

  it("removes the download even when installing throws", async () => {
    const { ports, state } = fakes({ installed: ["v1.0.0"], current: "v1.0.0" });
    ports.versions.install = () => Promise.reject(new Error("disk full"));
    await expect(updateOffice(ports)).rejects.toThrow("disk full");
    expect(state.removedDownloads).toBe(1);
    expect(state.current).toBe("v1.0.0");
  });
});

describe("updateOffice, when another office holds the port", () => {
  it("Another office on the port: says so instead of 'Updated', keeps the new version and removes nothing", async () => {
    const { ports, log, state } = fakes({ installed: ["v1.0.0"], current: "v1.0.0", otherOffice: "dev" });

    expect(await updateOffice(ports)).toEqual({ status: "port_taken", version: "v1.1.0", answering: "dev" });
    expect(log).toContain("check v1.1.0");
    expect(log).not.toContain("log: Updated to v1.1.0.");
    expect(log).not.toContain("remove v1.0.0");
    expect(state.current).toBe("v1.1.0");
    const said = log.join("\n");
    expect(said).toContain("Another office (dev) is using the office's port");
    expect(said).toContain("npm run office:restart");
  });
});

describe("rollbackOffice", () => {
  it("switches to the previous version and restarts", async () => {
    const { ports, state, log } = fakes({ installed: ["v1.0.0", "v1.1.0"], current: "v1.1.0" });
    expect(await rollbackOffice(ports)).toEqual({ status: "rolled_back", from: "v1.1.0", to: "v1.0.0" });
    expect(state.current).toBe("v1.0.0");
    expect(log).toContain("restart");
  });

  it("refuses when there is no previous version", async () => {
    const { ports, state } = fakes({ installed: ["v1.0.0"], current: "v1.0.0" });
    expect(await rollbackOffice(ports)).toEqual({ status: "nothing_to_roll_back_to" });
    expect(state.current).toBe("v1.0.0");
  });

  it("reports when the previous version is also unhealthy", async () => {
    const { ports } = fakes({ installed: ["v1.0.0", "v1.1.0"], current: "v1.1.0", healthy: () => false });
    expect(await rollbackOffice(ports)).toEqual({ status: "failed", version: "v1.0.0" });
  });
});

describe("restartOffice", () => {
  it("A new setting: restarts the office, checks it is healthy and says it is running again", async () => {
    const { ports, log } = fakes({ current: "v1.1.0" });

    expect(await restartOffice(ports)).toEqual({ status: "restarted", version: "v1.1.0" });
    expect(log).toContain("restart");
    expect(log.at(-1)).toBe("log: The office is running again (v1.1.0).");
  });

  it("says how to set up the background office when there is none to restart", async () => {
    const { ports, log } = fakes({ current: "v1.1.0", serviceInstalled: false });

    expect(await restartOffice(ports)).toEqual({ status: "not_installed" });
    expect(log).not.toContain("restart");
    expect(log.join("\n")).toContain("npm run office:install-service");
  });

  it("Another office on the port: says which one answers instead of 'running again'", async () => {
    const { ports, log } = fakes({ current: "v1.1.0", otherOffice: "dev" });

    expect(await restartOffice(ports)).toEqual({ status: "port_taken", version: "v1.1.0", answering: "dev" });
    expect(log).toContain("check v1.1.0");
    expect(log.join("\n")).not.toContain("running again");
    expect(log.join("\n")).toContain("Another office (dev) is using the office's port");
    expect(log.join("\n")).toContain("not running yet");
    expect(log.join("\n")).not.toMatch(/running again/);
  });

  it("says so when the office does not come back healthy", async () => {
    const { ports, log } = fakes({ current: "v1.1.0", healthy: () => false });

    expect(await restartOffice(ports)).toEqual({ status: "failed", version: "v1.1.0" });
    expect(log.join("\n")).toContain("did not start correctly");
  });
});
