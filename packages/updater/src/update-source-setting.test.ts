import { mkdtemp, readFile, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { followOriginalProject, readUpdateSetting } from "./update-source-setting.ts";
import { UPSTREAM_REPO } from "./update-repo.ts";

async function home(envText?: string) {
  const dir = await mkdtemp(join(tmpdir(), "office-home-"));
  if (envText !== undefined) await writeFile(join(dir, "office.env"), envText, { mode: 0o600 });
  return dir;
}

describe("the update source setting", () => {
  it("reads nothing when there is no settings file", async () => {
    expect(readUpdateSetting(await home())).toBeUndefined();
  });

  it("reads the named project", async () => {
    expect(readUpdateSetting(await home("A=1\nOFFICE_UPDATE_REPO=sam/office\n"))).toBe("sam/office");
  });

  it("follow-original adds the line and keeps the other settings and the owner-only permission", async () => {
    const dir = await home("OFFICE_TOKEN=secret\n");

    await followOriginalProject(dir);

    expect(await readFile(join(dir, "office.env"), "utf8")).toBe(
      `OFFICE_TOKEN=secret\nOFFICE_UPDATE_REPO=${UPSTREAM_REPO}\n`,
    );
    expect((await stat(join(dir, "office.env"))).mode & 0o777).toBe(0o600);
  });

  it("follow-original replaces an earlier choice instead of adding a second line", async () => {
    const dir = await home("OFFICE_UPDATE_REPO=sam/office\nB=2\n");

    await followOriginalProject(dir);

    expect(await readFile(join(dir, "office.env"), "utf8")).toBe(
      `B=2\nOFFICE_UPDATE_REPO=${UPSTREAM_REPO}\n`,
    );
  });
});
