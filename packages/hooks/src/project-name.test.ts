import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { fromWindowsPath, projectNameFor } from "./project-name.ts";

const dirs: string[] = [];
afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

describe("projectNameFor", () => {
  it("names the repository folder, even from deep inside it", () => {
    const root = mkdtempSync(join(tmpdir(), "proj-"));
    dirs.push(root);
    const repo = join(root, "parks-and-recs");
    mkdirSync(join(repo, ".git"), { recursive: true });
    mkdirSync(join(repo, "apps", "server"), { recursive: true });

    expect(projectNameFor(join(repo, "apps", "server"))).toBe("parks-and-recs");
  });

  it("falls back to the folder's own name outside a repository", () => {
    const root = mkdtempSync(join(tmpdir(), "loose-"));
    dirs.push(root);
    const folder = join(root, "notes");
    mkdirSync(folder);

    expect(projectNameFor(folder)).toBe("notes");
  });

  /** A repository folder with a git config naming its "origin" remote (or none), as `git clone` leaves it. */
  function repoIn(parent: string, folder: string, origin?: string): string {
    const repo = join(parent, folder);
    mkdirSync(join(repo, ".git"), { recursive: true });
    const config = "[core]\n\trepositoryformatversion = 0\n";
    const remote =
      origin === undefined
        ? ""
        : `[remote "origin"]\n\turl = ${origin}\n\tfetch = +refs/heads/*:refs/remotes/origin/*\n`;
    writeFileSync(join(repo, ".git", "config"), config + remote);
    return repo;
  }
  const scratch = (prefix: string): string => {
    const root = mkdtempSync(join(tmpdir(), prefix));
    dirs.push(root);
    return root;
  };

  describe("named after the repository (tidy-office-panels)", () => {
    it.each([
      ["https://github.com/lcnunes09/parks-and-recs.git", "parks-and-recs"],
      ["https://github.com/lcnunes09/parks-and-recs", "parks-and-recs"],
      ["git@github.com:lcnunes09/parks-and-recs.git", "parks-and-recs"],
      ["ssh://git@gitlab.example.com:2222/team/sub/parks-and-recs.git", "parks-and-recs"],
      ["https://user:token@github.com/lcnunes09/parks-and-recs.git/", "parks-and-recs"],
    ])("A folder named differently: origin %s names the project %s", (origin, name) => {
      const repo = repoIn(scratch("named-"), "office", origin);

      expect(projectNameFor(repo)).toBe(name);
    });

    it("never lets the owner, host or token out: only the last name comes back", () => {
      const repo = repoIn(
        scratch("secret-"),
        "office",
        "https://me:s3cret@github.com/owner/parks-and-recs.git",
      );

      const name = projectNameFor(repo);

      expect(name).toBe("parks-and-recs");
      expect(name).not.toMatch(/s3cret|owner|github/);
    });

    it("uses the folder's name when the repository has no origin", () => {
      const repo = repoIn(scratch("noorigin-"), "side-project");

      expect(projectNameFor(repo)).toBe("side-project");
    });

    it("uses the folder's name when the origin cannot be read as a name", () => {
      const repo = repoIn(scratch("odd-"), "side-project", "???");

      expect(projectNameFor(repo)).toBe("side-project");
    });

    it("names the project from deep inside the repository", () => {
      const repo = repoIn(scratch("deep-"), "office", "git@github.com:o/parks-and-recs.git");
      mkdirSync(join(repo, "apps", "server"), { recursive: true });

      expect(projectNameFor(join(repo, "apps", "server"))).toBe("parks-and-recs");
    });

    it("A cloud thread: a home folder holding one repository names that repository", () => {
      const home = scratch("home-");
      repoIn(home, "parks-and-recs", "https://github.com/o/parks-and-recs.git");
      mkdirSync(join(home, ".claude"));

      expect(projectNameFor(home)).toBe("parks-and-recs");
    });

    it("a start folder holding two repositories is not guessed: it keeps its own name", () => {
      const home = scratch("two-");
      repoIn(home, "one", "https://github.com/o/one.git");
      repoIn(home, "two", "https://github.com/o/two.git");

      expect(projectNameFor(home)).toBe(home.split("/").pop());
    });

    it("a start folder holding no repository keeps its own name", () => {
      const folder = join(scratch("loose-"), "notes");
      mkdirSync(folder);

      expect(projectNameFor(folder)).toBe("notes");
    });

    it("ignores a huge git config rather than reading it all", () => {
      const repo = repoIn(scratch("huge-"), "office");
      writeFileSync(
        join(repo, ".git", "config"),
        `${"#".repeat(70_000)}\n[remote "origin"]\n\turl = https://github.com/o/late.git\n`,
      );

      expect(projectNameFor(repo)).toBe("office");
    });
  });
});

describe("projectNameFor never names a project after a home or system folder (tidy-office-panels)", () => {
  it.each(["user", "root", "home", "tmp", "temp"])("reports unknown for a plain folder called %s", (name) => {
    const root = mkdtempSync(join(tmpdir(), "generic-"));
    dirs.push(root);
    const folder = join(root, name);
    mkdirSync(folder);

    expect(projectNameFor(folder)).toBe("unknown");
  });

  it("reports unknown for the system temporary folder", () => {
    expect(projectNameFor(tmpdir())).toBe("unknown");
  });

  it("still uses the one repository inside a generic folder", () => {
    const root = mkdtempSync(join(tmpdir(), "generic-"));
    dirs.push(root);
    const home = join(root, "user");
    mkdirSync(join(home, "parks-and-recs", ".git"), { recursive: true });

    expect(projectNameFor(home)).toBe("parks-and-recs");
  });

  it("keeps an ordinary folder's name", () => {
    const root = mkdtempSync(join(tmpdir(), "generic-"));
    dirs.push(root);
    const folder = join(root, "taxes");
    mkdirSync(folder);

    expect(projectNameFor(folder)).toBe("taxes");
  });
});

describe("projectNameFor a Windows folder (connect-codex-windows-app)", () => {
  it("names only the folder when the Windows Codex app reports a Windows path, never the path", () => {
    expect(projectNameFor("C:\\Users\\owner\\dev\\mobile-app")).toBe("mobile-app");
  });

  it("reads a folder inside Ubuntu, as Windows names it, as the Ubuntu folder", () => {
    expect(projectNameFor("\\\\wsl.localhost\\Ubuntu\\home\\owner\\dev\\parks-and-recs")).toBe(
      "parks-and-recs",
    );
    expect(projectNameFor("\\\\wsl$\\Ubuntu\\home\\owner\\notes\\")).toBe("notes");
  });
});

describe("fromWindowsPath", () => {
  it("turns a drive path into the same folder as Ubuntu sees it", () => {
    expect(fromWindowsPath("C:\\Users\\owner\\dev\\app")).toBe("/mnt/c/Users/owner/dev/app");
    expect(fromWindowsPath("d:/work")).toBe("/mnt/d/work");
  });

  it("turns a path into Ubuntu back into the Ubuntu path", () => {
    expect(fromWindowsPath("\\\\wsl.localhost\\Ubuntu\\home\\owner\\dev")).toBe("/home/owner/dev");
  });

  it("leaves an ordinary Linux path alone", () => {
    expect(fromWindowsPath("/home/owner/dev")).toBe("/home/owner/dev");
  });

  it("never keeps a backslash, whatever the path looks like", () => {
    expect(fromWindowsPath("\\\\server\\share\\project")).not.toContain("\\");
  });
});
