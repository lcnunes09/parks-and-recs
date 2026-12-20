import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import { GitHubReleases, localTime, type Gh } from "./github-releases.ts";
import { InstallFileNotReady, NoReleasesError } from "./ports.ts";

const SHA = "a".repeat(64);
const TAG = "v0.6.0";
const PUBLISHED = "2026-12-20T10:00:00Z";

/** A fake `gh` that answers the REST calls the updater makes, and records them. */
function fakeGh(fail?: (args: readonly string[]) => Error | undefined, listing?: string) {
  const calls: string[][] = [];
  const gh: Gh = (args) => {
    calls.push([...args]);
    const error = fail?.(args);
    if (error) return Promise.reject(error);
    const path = args.find((a) => a.startsWith("repos/")) ?? "";
    if (path.endsWith("/releases/latest")) return Promise.resolve(Buffer.from(`${TAG}\n`));
    if (path.endsWith(`/releases/tags/${TAG}`)) {
      return Promise.resolve(
        Buffer.from(
          listing ??
            `${PUBLISHED}\n11 parks-and-recs-${TAG}.tgz uploaded\n12 parks-and-recs-${TAG}.tgz.sha256 uploaded\n13 notes.txt uploaded\n`,
        ),
      );
    }
    if (path.endsWith("/assets/11")) return Promise.resolve(Buffer.from([0x1f, 0x8b, 0x00]));
    if (path.endsWith("/assets/12"))
      return Promise.resolve(Buffer.from(`${SHA}  parks-and-recs-${TAG}.tgz\n`));
    return Promise.reject(new Error(`unexpected call ${args.join(" ")}`));
  };
  return { gh, calls };
}

const rateLimited = () =>
  Object.assign(new Error("Command failed"), {
    stderr: "GraphQL: API rate limit already exceeded for user ID 1.\n",
  });

describe("GitHubReleases", () => {
  it("only uses GitHub's REST API, which has its own, larger hourly limit than GraphQL", async () => {
    const { gh, calls } = fakeGh();
    const releases = new GitHubReleases(gh);

    const tag = await releases.latestTag();
    const downloaded = await releases.download(tag);
    await downloaded.cleanup();

    expect(tag).toBe(TAG);
    for (const call of calls) expect(call[0]).toBe("api");
    expect(calls.some((c) => c.includes("graphql"))).toBe(false);
  });

  it("downloads the package and its checksum, byte for byte, and nothing else", async () => {
    const { gh, calls } = fakeGh();
    const downloaded = await new GitHubReleases(gh).download(TAG);

    try {
      expect([...(await readFile(downloaded.packagePath))]).toEqual([0x1f, 0x8b, 0x00]);
      expect(downloaded.expectedSha256).toBe(SHA);
      expect(calls.some((c) => c.some((a) => a.endsWith("/assets/13")))).toBe(false);
      expect(calls.filter((c) => c.includes("Accept: application/octet-stream"))).toHaveLength(2);
    } finally {
      await downloaded.cleanup();
    }
  });

  it("stops when the release has no install file at all", async () => {
    const { gh } = fakeGh();
    await expect(new GitHubReleases(gh).download("v9.9.9")).rejects.toThrow();
    const empty: Gh = (args) =>
      args.some((a) => a.endsWith("/releases/tags/v0.6.0")) ? Promise.resolve(Buffer.from("")) : gh(args);
    await expect(new GitHubReleases(empty).download(TAG)).rejects.toBeInstanceOf(InstallFileNotReady);
  });

  it("says 'building' for a young release whose files are not attached yet", async () => {
    const { gh } = fakeGh(undefined, `${PUBLISHED}\n11 parks-and-recs-${TAG}.tgz uploaded\n`);
    const now = () => new Date(Date.parse(PUBLISHED) + 5 * 60_000);
    const error = await new GitHubReleases(gh, localTime, undefined, now)
      .download(TAG)
      .catch((e: unknown) => e);

    expect(error).toBeInstanceOf(InstallFileNotReady);
    expect(error).toMatchObject({ tag: TAG, status: "building" });
  });

  it("says 'missing' for a release published 20 minutes ago or more", async () => {
    const { gh } = fakeGh(undefined, `${PUBLISHED}\n`);
    const now = () => new Date(Date.parse(PUBLISHED) + 20 * 60_000);
    const error = await new GitHubReleases(gh, localTime, undefined, now)
      .download(TAG)
      .catch((e: unknown) => e);

    expect(error).toMatchObject({ tag: TAG, status: "missing" });
  });

  it("treats a half-sent file as not there", async () => {
    const { gh } = fakeGh(
      undefined,
      `${PUBLISHED}\n11 parks-and-recs-${TAG}.tgz starter\n12 parks-and-recs-${TAG}.tgz.sha256 uploaded\n`,
    );
    const now = () => new Date(Date.parse(PUBLISHED) + 60_000);

    await expect(new GitHubReleases(gh, localTime, undefined, now).download(TAG)).rejects.toMatchObject({
      status: "building",
    });
  });

  it("refuses a tag from GitHub that is not a plain version", async () => {
    const gh: Gh = () => Promise.resolve(Buffer.from("../../evil\n"));
    await expect(new GitHubReleases(gh).latestTag()).rejects.toThrow();
  });

  it("on a GitHub rate limit, says so in plain words with the time it lifts, instead of a stack of errors", async () => {
    const reset = Date.UTC(2026, 11, 5, 5, 40) / 1000;
    const { gh } = fakeGh((args) =>
      args.some((a) => a.endsWith("/releases/latest")) ? rateLimited() : undefined,
    );
    const withReset: Gh = (args) =>
      args.includes("rate_limit") ? Promise.resolve(Buffer.from(`${String(reset)}\n`)) : gh(args);

    const error = await new GitHubReleases(withReset, (d) => d.toISOString())
      .latestTag()
      .catch((e: unknown) => e);

    expect(String(error)).toMatch(/GitHub's hourly limit/);
    expect(String(error)).toContain("2026-12-05T05:40:00.000Z");
    expect(String(error)).not.toContain("GraphQL");
  });

  it("still explains a rate limit when GitHub won't say when it resets", async () => {
    const gh: Gh = (args) =>
      Promise.reject(args.includes("rate_limit") ? new Error("offline") : rateLimited());

    await expect(new GitHubReleases(gh).latestTag()).rejects.toThrow(/resets within the hour/);
  });

  it("passes any other failure on unchanged, and leaves no download folder behind", async () => {
    const broken = new Error("network down");
    const { gh } = fakeGh((args) => (args.some((a) => a.endsWith("/assets/12")) ? broken : undefined));

    await expect(new GitHubReleases(gh).download(TAG)).rejects.toBe(broken);
  });

  it("says times in the computer's own clock, like 10:40 PM", () => {
    expect(localTime(new Date(Date.UTC(2026, 11, 5, 5, 40)))).toMatch(/\d{1,2}:40/);
  });

  it("reads releases from the project it was given, not a fixed one", async () => {
    const { gh, calls } = fakeGh();
    await new GitHubReleases(gh, localTime, "alex/my-office").latestTag();

    expect(calls[0]).toContain("repos/alex/my-office/releases/latest");
  });

  it("says the project has no releases when GitHub answers Not Found", async () => {
    const { gh } = fakeGh(() =>
      Object.assign(new Error("Command failed"), { stderr: "gh: Not Found (HTTP 404)\n" }),
    );

    await expect(new GitHubReleases(gh, localTime, "alex/my-office").latestTag()).rejects.toBeInstanceOf(
      NoReleasesError,
    );
  });
});
