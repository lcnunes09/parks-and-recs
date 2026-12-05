import { execFile } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseChecksumFile } from "./checksum.ts";
import type { DownloadedRelease, ReleaseSource } from "./ports.ts";
import { assertTag } from "./version-store.ts";

export const OFFICE_REPO = "lcnunes09/parks-and-recs";

/** Runs `gh` with an argument list and returns what it printed, as raw bytes (release packages are binary). */
export type Gh = (args: readonly string[]) => Promise<Buffer>;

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

const localTime = (date: Date) => date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });

/**
 * Talks to GitHub through the owner's own `gh` login, so the updater needs no token of its own.
 *
 * It only uses `gh api` with REST paths. `gh release view` and `gh release download` also ask GitHub's GraphQL
 * API, whose hourly limit is shared with every other tool on the same login and ran out once (v0.6.0). REST has
 * its own, larger limit.
 */
export class GitHubReleases implements ReleaseSource {
  private readonly gh: Gh;
  private readonly formatTime: (date: Date) => string;

  constructor(gh: Gh = runGh, formatTime: (date: Date) => string = localTime) {
    this.gh = gh;
    this.formatTime = formatTime;
  }

  async latestTag(): Promise<string> {
    const tag = (
      await this.text(["api", `repos/${OFFICE_REPO}/releases/latest`, "--jq", ".tag_name"])
    ).trim();
    assertTag(tag); // never trust outside text before using it in a path or command
    return tag;
  }

  async download(tag: string): Promise<DownloadedRelease> {
    assertTag(tag);
    const name = `parks-and-recs-${tag}.tgz`;
    const listing = await this.text([
      "api",
      `repos/${OFFICE_REPO}/releases/tags/${tag}`,
      "--jq",
      '.assets[] | "\\(.id) \\(.name)"',
    ]);
    const assets = new Map(
      listing
        .split("\n")
        .map((line) => line.trim().split(" "))
        .filter((parts): parts is [string, string] => parts.length === 2 && /^\d+$/.test(parts[0] ?? ""))
        .map(([id, file]) => [file, id]),
    );
    const packageId = assets.get(name);
    const checksumId = assets.get(`${name}.sha256`);
    if (packageId === undefined || checksumId === undefined) {
      throw new Error(
        `Release ${tag} has no ${name} with its checksum. Ask the owner to re-run the Release workflow.`,
      );
    }

    const dir = await mkdtemp(join(tmpdir(), "office-release-"));
    try {
      const packagePath = join(dir, name);
      // The path is a temporary folder we just created plus a name built from a checked tag.
      // eslint-disable-next-line security/detect-non-literal-fs-filename
      await writeFile(packagePath, await this.asset(packageId));
      const checksumText = (await this.asset(checksumId)).toString("utf8");
      return {
        packagePath,
        expectedSha256: parseChecksumFile(checksumText),
        cleanup: () => rm(dir, { recursive: true, force: true }),
      };
    } catch (error) {
      await rm(dir, { recursive: true, force: true });
      throw error;
    }
  }

  /** One release file, as bytes. GitHub sends a short-lived link to its file store; `gh` follows it. */
  private asset(id: string): Promise<Buffer> {
    return this.call([
      "api",
      "-H",
      "Accept: application/octet-stream",
      `repos/${OFFICE_REPO}/releases/assets/${id}`,
    ]);
  }

  private async text(args: readonly string[]): Promise<string> {
    return (await this.call(args)).toString("utf8");
  }

  /** Every GitHub call goes through here, so a rate limit always ends in the same plain message. */
  private async call(args: readonly string[]): Promise<Buffer> {
    try {
      return await this.gh(args);
    } catch (error) {
      const stderr = (error as { stderr?: unknown }).stderr;
      if (typeof stderr === "string" && /rate limit/i.test(stderr))
        throw new Error(await this.rateLimitWords(), { cause: error });
      throw error;
    }
  }

  private async rateLimitWords(): Promise<string> {
    const lead = "GitHub's hourly limit for your login is used up, so the update could not download.";
    try {
      // Asking about the limit does not count against it.
      const reset = Number(
        (
          await this.gh([
            "api",
            "rate_limit",
            "--jq",
            "[.resources.core.reset, .resources.graphql.reset] | max",
          ])
        )
          .toString("utf8")
          .trim(),
      );
      if (Number.isFinite(reset) && reset > 0) {
        return `${lead} It resets at ${this.formatTime(new Date(reset * 1000))}; run the update again after that. Nothing was changed.`;
      }
    } catch {
      // Fall through to the message without a time.
    }
    return `${lead} It resets within the hour; run the update again then. Nothing was changed.`;
  }
}
