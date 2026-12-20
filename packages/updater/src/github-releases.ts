import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseChecksumFile } from "./checksum.ts";
import { installFileNames, installStatus } from "./install-status.ts";
import { InstallFileNotReady, NoReleasesError, type DownloadedRelease, type ReleaseSource } from "./ports.ts";
import { runGh } from "./system-adapters.ts";
import { UPSTREAM_REPO } from "./update-repo.ts";
import { assertTag } from "./version-store.ts";

/** Runs `gh` with an argument list and returns what it printed, as raw bytes (release packages are binary). */
export type Gh = (args: readonly string[]) => Promise<Buffer>;

/** Times use the computer's local time zone. */
export const localTime = (date: Date): string =>
  date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });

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
  private readonly repo: string;
  private readonly now: () => Date;

  /** `repo` is the project to update from, as `owner/name` (see update-repo.ts). */
  constructor(
    gh: Gh = runGh,
    formatTime: (date: Date) => string = localTime,
    repo: string = UPSTREAM_REPO,
    now: () => Date = () => new Date(),
  ) {
    this.gh = gh;
    this.formatTime = formatTime;
    this.repo = repo;
    this.now = now;
  }

  async latestTag(): Promise<string> {
    let tag: string;
    try {
      tag = (await this.text(["api", `repos/${this.repo}/releases/latest`, "--jq", ".tag_name"])).trim();
    } catch (error) {
      const stderr = (error as { stderr?: unknown }).stderr;
      if (typeof stderr === "string" && /HTTP 404|Not Found/i.test(stderr))
        throw new NoReleasesError(this.repo);
      throw error;
    }
    assertTag(tag); // never trust outside text before using it in a path or command
    return tag;
  }

  async download(tag: string): Promise<DownloadedRelease> {
    assertTag(tag);
    const [name, checksumName] = installFileNames(tag);
    // First line: when the release was published. Then one line per attached file: id, name, state.
    const listing = await this.text([
      "api",
      `repos/${this.repo}/releases/tags/${tag}`,
      "--jq",
      '(.published_at // ""), (.assets[] | "\\(.id) \\(.name) \\(.state)")',
    ]);
    const [publishedLine = "", ...fileLines] = listing.split("\n");
    const files = fileLines
      .map((line) => line.trim().split(" "))
      .filter(
        (parts): parts is [string, string, string] => parts.length === 3 && /^\d+$/.test(parts[0] ?? ""),
      )
      .map(([id, file, state]) => ({ id, name: file, state }));

    const published = new Date(publishedLine.trim());
    const status = installStatus({
      tag,
      publishedAt: Number.isNaN(published.getTime()) ? null : published,
      assets: files,
      now: this.now(),
      installedVersion: null,
    });
    // `installed` cannot happen here (no installed version is passed), so anything but ready is "not there yet".
    if (status !== "ready") throw new InstallFileNotReady(tag, status === "missing" ? "missing" : "building");
    const packageId = files.find((f) => f.name === name)?.id;
    const checksumId = files.find((f) => f.name === checksumName)?.id;
    if (packageId === undefined || checksumId === undefined) throw new InstallFileNotReady(tag, "building");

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
      `repos/${this.repo}/releases/assets/${id}`,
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
