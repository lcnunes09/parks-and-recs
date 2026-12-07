import {
  mkdirSync,
  mkdtempSync,
  readlinkSync,
  symlinkSync,
  writeFileSync,
  lstatSync,
  existsSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { linkTeam, planTeamLinks, unlinkTeam } from "./team-links.ts";

function folders() {
  const home = mkdtempSync(join(tmpdir(), "team-links-"));
  const source = join(home, "office", "team", "agents");
  const target = join(home, ".claude", "agents");
  mkdirSync(source, { recursive: true });
  for (const name of ["builder.md", "reviewer.md"]) writeFileSync(join(source, name), `# ${name}\n`);
  writeFileSync(join(source, "README.txt"), "not a helper");
  return { source, target };
}

describe("team links", () => {
  it("plans a link for each helper definition, and nothing for other files", () => {
    const { source, target } = folders();
    expect(planTeamLinks(source, target)).toEqual({
      toLink: ["builder.md", "reviewer.md"],
      yours: [],
      alreadyLinked: [],
    });
  });

  it("links the helpers into the user's agents folder", () => {
    const { source, target } = folders();
    linkTeam(source, target);
    expect(readlinkSync(join(target, "builder.md"))).toBe(join(source, "builder.md"));
    expect(existsSync(join(target, "README.txt"))).toBe(false);
    expect(planTeamLinks(source, target).alreadyLinked).toEqual(["builder.md", "reviewer.md"]);
  });

  it("never overwrites a file the owner already has with the same name", () => {
    const { source, target } = folders();
    mkdirSync(target, { recursive: true });
    writeFileSync(join(target, "builder.md"), "my own builder");

    expect(planTeamLinks(source, target)).toMatchObject({ toLink: ["reviewer.md"], yours: ["builder.md"] });
    linkTeam(source, target);
    expect(lstatSync(join(target, "builder.md")).isSymbolicLink()).toBe(false);
    expect(lstatSync(join(target, "reviewer.md")).isSymbolicLink()).toBe(true);
  });

  it("removes only the links that point into the office", () => {
    const { source, target } = folders();
    linkTeam(source, target);
    writeFileSync(join(target, "mine.md"), "mine");
    symlinkSync("/somewhere/else.md", join(target, "other.md"));

    expect(unlinkTeam(source, target)).toEqual(["builder.md", "reviewer.md"]);
    expect(existsSync(join(target, "mine.md"))).toBe(true);
    expect(lstatSync(join(target, "other.md")).isSymbolicLink()).toBe(true);
    expect(existsSync(join(target, "builder.md"))).toBe(false);
  });

  it("does nothing, without failing, when the folders are missing", () => {
    const { target } = folders();
    expect(planTeamLinks("/no/such/folder", target).toLink).toEqual([]);
    expect(unlinkTeam("/no/such/folder", target)).toEqual([]);
  });
});
