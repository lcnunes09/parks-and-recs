import { execFile } from "node:child_process";
import { readFileSync, statSync } from "node:fs";
import { homedir, platform, userInfo } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import type { Gh } from "./github-releases.ts";
import type { HealthAnswer, HealthCheck, OfficeService } from "./ports.ts";
import { officePort } from "./office-address.ts";
import { installReleaseDependencies } from "./pinned-npm.ts";
import { journalSince, linesSince } from "./start-log.ts";
import type { Extractor } from "./version-store.ts";

/**
 * Thin wrappers around outside programs. Every call uses execFile with an argument list
 * (never a shell string), so a value can never be interpreted as a command.
 */
const run = promisify(execFile);

/** The real `gh`: execFile with an argument list (never a shell string), so no value can become a command. */
export const runGh: Gh = (args) =>
  new Promise((resolve, reject) => {
    execFile(
      "gh",
      [...args],
      { encoding: "buffer", maxBuffer: 512 * 1024 * 1024 },
      (error, stdout, stderr) => {
        if (error) {
          reject(
            Object.assign(new Error(error.message, { cause: error }), { stderr: stderr.toString("utf8") }),
          );
        } else resolve(stdout);
      },
    );
  });

export const SERVICE_LABEL = "com.parks-and-recs.office";

export function officeHome(): string {
  return process.env.OFFICE_HOME ?? join(homedir(), ".parks-and-recs");
}

/** Unpacks the release and installs its runtime dependencies exactly as locked. */
export const tarExtractor: Extractor = async (packagePath, targetDir) => {
  await run("mkdir", ["-p", targetDir]);
  await run("tar", ["-xzf", packagePath, "--strip-components", "1", "-C", targetDir]);
  // Every install script except the native ones stays blocked (--ignore-scripts), which protects against a
  // compromised dependency running code on the owner's computer during an update.
  await installReleaseDependencies(run, targetDir);
};

/** Restarts the background service the office runs as (launchd on macOS, systemd on Linux). */
export class SystemService implements OfficeService {
  async isInstalled(): Promise<boolean> {
    try {
      if (platform() === "darwin") {
        await run("launchctl", ["print", `gui/${String(userInfo().uid)}/${SERVICE_LABEL}`]);
      } else if (platform() === "linux") {
        await run("systemctl", ["--user", "cat", "parks-and-recs"]);
      } else {
        return false;
      }
      return true;
    } catch {
      // Both commands fail when the service has not been added yet.
      return false;
    }
  }

  /** When the service was last restarted, and how long its log file was then: only newer lines are shown later. */
  private restartedAt = new Date();
  private logOffset = 0;

  async restart(): Promise<void> {
    this.restartedAt = new Date();
    this.logOffset = this.logSize();
    if (platform() === "darwin") {
      await run("launchctl", ["kickstart", "-k", `gui/${String(userInfo().uid)}/${SERVICE_LABEL}`]);
    } else if (platform() === "linux") {
      await run("systemctl", ["--user", "restart", "parks-and-recs"]);
    } else {
      throw new Error("Automatic restart is only set up for macOS and Linux so far.");
    }
  }

  private logSize(): number {
    try {
      // eslint-disable-next-line security/detect-non-literal-fs-filename -- fixed file inside the office home
      return statSync(join(officeHome(), "logs", "office.log")).size;
    } catch {
      return 0;
    }
  }

  /** Whether systemd has given up on the service (it failed and is not being restarted). Always false on macOS. */
  async hasFailed(): Promise<boolean> {
    if (platform() !== "linux") return false;
    try {
      // `is-failed` succeeds (exit 0) only when the unit is in the failed state.
      await run("systemctl", ["--user", "is-failed", "--quiet", "parks-and-recs"]);
      return true;
    } catch {
      return false;
    }
  }

  /** What the service wrote since the last restart: from the user journal under systemd, the office log under launchd. */
  async recentLog(): Promise<string[]> {
    try {
      if (platform() === "linux") {
        const { stdout } = await run("journalctl", [
          "--user",
          "-u",
          "parks-and-recs",
          "--since",
          journalSince(this.restartedAt),
          "-n",
          "40",
          "--no-pager",
          "-o",
          "cat",
        ]);
        return stdout.split(/\r?\n/).filter((line) => line.trim() !== "");
      }
      // eslint-disable-next-line security/detect-non-literal-fs-filename -- fixed file inside the office home
      return linesSince(readFileSync(join(officeHome(), "logs", "office.log"), "utf8"), this.logOffset).slice(
        -40,
      );
    } catch {
      return [];
    }
  }
}

/** A release tag or "dev"; anything else from the port is shown only as "an unknown version". */
const VERSION_WORD = /^(?:v\d+\.\d+\.\d+|dev)$/;

/** The version a /health answer names, or undefined when it names none (an older office). */
function versionIn(body: string): string | undefined {
  try {
    const parsed: unknown = JSON.parse(body);
    if (typeof parsed !== "object" || parsed === null || !("version" in parsed)) return undefined;
    const { version } = parsed;
    return typeof version === "string" && VERSION_WORD.test(version) ? version : "an unknown version";
  } catch {
    return undefined;
  }
}

/**
 * How long a new version gets to start before it counts as broken. A busy computer (WSL on Windows, with other
 * work running) took 22 to 37 seconds to open the port, so 30 seconds was too short and a good version was rolled back.
 */
export const START_WAIT_MS = 120_000;

/** Polls the office's local /health endpoint until it answers or the time runs out. */
export class LocalHealthCheck implements HealthCheck {
  private readonly url: string;
  private readonly timeoutMs: number;
  /** Optional: true when the service has already given up, so there is no point waiting any longer. */
  private readonly hasFailed: (() => Promise<boolean>) | undefined;

  constructor(port = officePort(process.env), timeoutMs = START_WAIT_MS, hasFailed?: () => Promise<boolean>) {
    this.hasFailed = hasFailed;
    this.url = `http://127.0.0.1:${String(port)}/health`;
    this.timeoutMs = timeoutMs;
  }

  async check(expected: string): Promise<HealthAnswer> {
    const deadline = Date.now() + this.timeoutMs;
    let other: string | undefined;
    while (Date.now() < deadline) {
      try {
        const response = await fetch(this.url, { signal: AbortSignal.timeout(2_000) });
        if (response.ok) {
          const version = versionIn(await response.text());
          // An office from before /health named its version is taken at its word.
          if (version === undefined || version === expected) return { kind: "healthy" };
          other = version;
        }
      } catch {
        // Not up yet; try again shortly.
      }
      if ((await this.hasFailed?.().catch(() => false)) === true) break;
      await new Promise((resolve) => setTimeout(resolve, 1_000));
    }
    return other === undefined ? { kind: "down" } : { kind: "other", version: other };
  }
}
