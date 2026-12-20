import { describe, expect, it } from "vitest";
import { scanLocalRepos, type LocalFolders } from "./local-repos.ts";

const config = (url: string) => `[core]\n\tbare = false\n[remote "origin"]\n\turl = ${url}\n`;

/** A pretend set of folders: the folder names inside each folder, and the text of some files. */
function folders(
  tree: Record<string, string[]>,
  files: Record<string, string>,
): LocalFolders & { reads: string[] } {
  const reads: string[] = [];
  return {
    reads,
    subfolders: (path) => new Map(Object.entries(tree)).get(path) ?? [],
    readFile: (path) => {
      reads.push(path);
      return new Map(Object.entries(files)).get(path);
    },
  };
}

describe("finding the repositories kept on this computer", () => {
  const tree = { "/home/me/dev": ["office", "hub", "notes", "mirror", "odd name"] };
  const files = {
    "/home/me/dev/office/.git/config": config("git@github.com:me/office.git"),
    "/home/me/dev/hub/.git/config": config("https://github.com/acme/hub.git"),
    "/home/me/dev/mirror/.git/config": config("https://gitlab.com/acme/mirror.git"),
    "/home/me/dev/odd name/.git/config": config("https://github.com/acme/../evil.git"),
  };

  it("keeps the github.com ones, one level down, with the folder each was found in", () => {
    const found = scanLocalRepos(folders(tree, files), ["/home/me/dev"]);
    expect(found).toEqual([
      { repo: "me/office", folder: "/home/me/dev/office" },
      { repo: "acme/hub", folder: "/home/me/dev/hub" },
    ]);
  });

  it("reads only each folder's git config, never any other file", () => {
    const fake = folders(tree, files);
    scanLocalRepos(fake, ["/home/me/dev"]);
    expect(fake.reads.every((p) => p.endsWith("/.git/config"))).toBe(true);
  });

  it("lists a repository once when two folders hold it, and looks in every folder it is given", () => {
    const more = {
      ...tree,
      "/work": ["hub-again"],
    };
    const found = scanLocalRepos(
      folders(more, { ...files, "/work/hub-again/.git/config": config("git@github.com:ACME/hub.git") }),
      ["/home/me/dev", "/work"],
    );
    expect(found.map((f) => f.repo)).toEqual(["me/office", "acme/hub"]);
  });

  it("finds nothing in a folder that does not exist", () => {
    expect(scanLocalRepos(folders({}, {}), ["/nope"])).toEqual([]);
  });
});
