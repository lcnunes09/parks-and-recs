import { execFile } from "node:child_process";
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer, type Server } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { afterEach, describe, expect, it } from "vitest";
import { sha256File } from "./checksum.ts";
import type { ReleaseSource, UpdaterPorts } from "./ports.ts";
import { LocalHealthCheck } from "./system-adapters.ts";
import { rollbackOffice, updateOffice } from "./update-office.ts";
import { FileVersionStore } from "./version-store.ts";

/*
 * The updater end to end, on real files: real packages made with tar, real checksums, the real version folders
 * and atomic "current" link, and the real health check over HTTP. Only GitHub (a folder of packages) and the
 * background service (a tiny local server) stand in, so the test runs offline in a few seconds.
 */

const run = promisify(execFile);
const dirs: string[] = [];
const servers: Server[] = [];
afterEach(() => {
  for (const server of servers.splice(0)) server.close();
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

const tempDir = (name: string) => {
  const dir = mkdtempSync(join(tmpdir(), name));
  dirs.push(dir);
  return dir;
};

/** A release package like the real one: a folder inside a .tgz. `healthy` decides what its /health says. */
async function publish(shelf: string, tag: string, healthy: boolean) {
  const source = join(shelf, `src-${tag}`, "parks-and-recs");
  mkdirSync(source, { recursive: true });
  writeFileSync(join(source, "release.json"), JSON.stringify({ tag, healthy }));
  const packagePath = join(shelf, `parks-and-recs-${tag}.tgz`);
  await run("tar", ["-czf", packagePath, "-C", join(shelf, `src-${tag}`), "parks-and-recs"]);
  return packagePath;
}

/** GitHub releases, from a folder: the newest published tag wins, with its real checksum. */
function shelfReleases(packages: Map<string, string>, checksum?: string): ReleaseSource {
  return {
    latestTag: () => Promise.resolve([...packages.keys()].at(-1) ?? ""),
    download: async (tag) => ({
      packagePath: packages.get(tag) ?? "",
      expectedSha256: checksum ?? (await sha256File(packages.get(tag) ?? "")),
      cleanup: () => Promise.resolve(),
    }),
  };
}

/** The office as a service: "restart" serves /health from whichever version "current" points to. */
async function officeService(home: string) {
  let healthy = false;
  const server = createServer((request, response) => {
    response.writeHead(request.url === "/health" && healthy ? 200 : 503).end();
  });
  servers.push(server);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  const port = typeof address === "object" && address !== null ? address.port : 0;
  return {
    port,
    service: {
      isInstalled: () => Promise.resolve(true),
      restart: () => {
        const release = JSON.parse(readFileSync(join(home, "current", "release.json"), "utf8")) as {
          healthy: boolean;
        };
        healthy = release.healthy;
        return Promise.resolve();
      },
    },
  };
}

async function office(packages: Map<string, string>, checksum?: string) {
  const home = tempDir("office-home-");
  const { port, service } = await officeService(home);
  const log: string[] = [];
  const versions = new FileVersionStore(home, async (packagePath, target) => {
    // The real extractor also runs `npm ci`; here the package has no dependencies, so unpacking is the whole job.
    mkdirSync(target, { recursive: true });
    await run("tar", ["-xzf", packagePath, "--strip-components", "1", "-C", target]);
  });
  const ports: UpdaterPorts = {
    releases: shelfReleases(packages, checksum),
    hasher: { sha256: sha256File },
    versions,
    service,
    health: new LocalHealthCheck(port, 3_000),
    log: (message) => log.push(message),
  };
  return { ports, versions, log };
}

describe("the updater, end to end on real files", () => {
  it("installs, switches and stays on a healthy new version, keeping the one before", async () => {
    const shelf = tempDir("releases-");
    const packages = new Map([["v1.0.0", await publish(shelf, "v1.0.0", true)]]);
    const { ports, versions } = await office(packages);

    expect(await updateOffice(ports)).toMatchObject({ status: "updated", to: "v1.0.0" });
    packages.set("v1.1.0", await publish(shelf, "v1.1.0", true));
    expect(await updateOffice(ports)).toEqual({ status: "updated", from: "v1.0.0", to: "v1.1.0" });

    expect(await versions.current()).toBe("v1.1.0");
    expect(await versions.installed()).toEqual(["v1.0.0", "v1.1.0"]);
    expect(await updateOffice(ports)).toMatchObject({ status: "up_to_date" });
  });

  it("goes back by itself when the new version does not answer its health check", async () => {
    const shelf = tempDir("releases-");
    const packages = new Map([["v1.0.0", await publish(shelf, "v1.0.0", true)]]);
    const { ports, versions } = await office(packages);
    await updateOffice(ports);

    packages.set("v1.1.0", await publish(shelf, "v1.1.0", false));
    expect(await updateOffice(ports)).toEqual({ status: "rolled_back", from: "v1.1.0", to: "v1.0.0" });
    expect(await versions.current()).toBe("v1.0.0");
    expect(await versions.installed()).toEqual(["v1.0.0"]);
  }, 15_000);

  it("installs nothing when the package does not match its checksum", async () => {
    const shelf = tempDir("releases-");
    const packages = new Map([["v1.0.0", await publish(shelf, "v1.0.0", true)]]);
    const { ports, versions } = await office(packages, "0".repeat(64));

    expect(await updateOffice(ports)).toEqual({ status: "checksum_mismatch", version: "v1.0.0" });
    expect(await versions.installed()).toEqual([]);
  });

  it("rolls back on request to the version before", async () => {
    const shelf = tempDir("releases-");
    const packages = new Map([["v1.0.0", await publish(shelf, "v1.0.0", true)]]);
    const { ports, versions } = await office(packages);
    await updateOffice(ports);
    packages.set("v1.1.0", await publish(shelf, "v1.1.0", true));
    await updateOffice(ports);

    expect(await rollbackOffice(ports)).toEqual({ status: "rolled_back", from: "v1.1.0", to: "v1.0.0" });
    expect(await versions.current()).toBe("v1.0.0");
  });
});
