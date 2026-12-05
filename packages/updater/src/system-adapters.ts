import { execFile } from "node:child_process";
import { homedir, platform, userInfo } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import type { HealthCheck, OfficeService } from "./ports.ts";
import type { Extractor } from "./version-store.ts";

/**
 * Thin wrappers around outside programs. Every call uses execFile with an argument list
 * (never a shell string), so a value can never be interpreted as a command.
 */
const run = promisify(execFile);

export const SERVICE_LABEL = "com.parks-and-recs.office";
export const DEFAULT_PORT = 4317;

export function officeHome(): string {
  return process.env.OFFICE_HOME ?? join(homedir(), ".parks-and-recs");
}

/**
 * Packages whose install script we allow to run, because they build native code the office needs.
 * Every other install script stays blocked (--ignore-scripts), which protects against a compromised
 * dependency running code on the owner's computer during an update.
 */
export const NATIVE_PACKAGES = ["better-sqlite3"] as const;

/** Unpacks the release and installs its runtime dependencies exactly as locked. */
export const tarExtractor: Extractor = async (packagePath, targetDir) => {
  await run("mkdir", ["-p", targetDir]);
  await run("tar", ["-xzf", packagePath, "--strip-components", "1", "-C", targetDir]);
  await run("npm", ["ci", "--omit=dev", "--ignore-scripts"], { cwd: targetDir });
  await run("npm", ["rebuild", ...NATIVE_PACKAGES], { cwd: targetDir });
};

/** Restarts the background service the office runs as (launchd on macOS, systemd on Linux). */
export class SystemService implements OfficeService {
  async restart(): Promise<void> {
    if (platform() === "darwin") {
      await run("launchctl", ["kickstart", "-k", `gui/${String(userInfo().uid)}/${SERVICE_LABEL}`]);
    } else if (platform() === "linux") {
      await run("systemctl", ["--user", "restart", "parks-and-recs"]);
    } else {
      throw new Error("Automatic restart is only set up for macOS and Linux so far.");
    }
  }
}

/** Polls the office's local /health endpoint until it answers or the time runs out. */
export class LocalHealthCheck implements HealthCheck {
  private readonly url: string;
  private readonly timeoutMs: number;

  constructor(port = Number(process.env.OFFICE_PORT ?? DEFAULT_PORT), timeoutMs = 30_000) {
    this.url = `http://127.0.0.1:${String(port)}/health`;
    this.timeoutMs = timeoutMs;
  }

  async isHealthy(): Promise<boolean> {
    const deadline = Date.now() + this.timeoutMs;
    while (Date.now() < deadline) {
      try {
        const response = await fetch(this.url, { signal: AbortSignal.timeout(2_000) });
        if (response.ok) return true;
      } catch {
        // Not up yet; try again shortly.
      }
      await new Promise((resolve) => setTimeout(resolve, 1_000));
    }
    return false;
  }
}
