import { execFileSync } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { UPSTREAM_REPO } from "./update-repo.ts";
import { updateRepoFor } from "./update-repo-source.ts";

const copyWithOrigin = (url?: string): string => {
  const dir = mkdtempSync(join(tmpdir(), "office-copy-"));
  execFileSync("git", ["init", "-q", dir]);
  if (url !== undefined) execFileSync("git", ["-C", dir, "remote", "add", "origin", url]);
  return dir;
};

describe("updateRepoFor", () => {
  it("follows the copy's own origin, so a fork updates from itself", () => {
    expect(updateRepoFor(copyWithOrigin("https://github.com/alex/my-office.git"))).toBe("alex/my-office");
  });

  it("follows the original when the copy has no origin", () => {
    expect(updateRepoFor(copyWithOrigin())).toBe(UPSTREAM_REPO);
  });
});
