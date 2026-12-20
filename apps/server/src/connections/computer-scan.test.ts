import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  decodeFolder,
  folderLabel,
  hasReporterHooks,
  REPORTER_TAG,
  scanComputer,
  type ScanFiles,
} from "./computer-scan.ts";

const NOW = Date.UTC(2026, 11, 20, 12, 0);
const DAY = 86_400_000;
const TAG = REPORTER_TAG;

/** A fake disk: folders by path, files by path (text), and mtimes for the folders. Records every read. */
function disk(spec: {
  dirs?: Record<string, number>;
  files?: Record<string, string>;
  lists?: Record<string, string[]>;
}) {
  const reads: string[] = [];
  const dirs = new Map(Object.entries(spec.dirs ?? {}));
  const texts = new Map(Object.entries(spec.files ?? {}));
  const lists = new Map(Object.entries(spec.lists ?? {}));
  const files: ScanFiles = {
    readText: (path) => {
      reads.push(path);
      return texts.get(path);
    },
    listDir: (path) => lists.get(path),
    modifiedMs: (path) => dirs.get(path),
    isDirectory: (path) => dirs.has(path),
  };
  return { files, reads };
}

const hooked = JSON.stringify({ hooks: { SessionStart: [{ hooks: [{ command: `node x ${TAG}` }] }] } });

describe("is the terminal connected", () => {
  it("finds the office's own tagged hook", () => {
    expect(hasReporterHooks(hooked)).toBe(true);
  });
  it("is false for no file, other hooks, or text that is not settings", () => {
    expect(hasReporterHooks(undefined)).toBe(false);
    expect(hasReporterHooks(JSON.stringify({ hooks: { Stop: [{ hooks: [{ command: "echo hi" }] }] } }))).toBe(
      false,
    );
    expect(hasReporterHooks("{not json")).toBe(false);
  });
  it("does not take the tag inside another word as ours", () => {
    expect(
      hasReporterHooks(
        JSON.stringify({ hooks: { Stop: [{ hooks: [{ command: `echo ${TAG}-not-really` }] }] } }),
      ),
    ).toBe(false);
  });
});

describe("a session folder's name", () => {
  it("drops the home folder's part, and keeps the rest as it is", () => {
    expect(folderLabel("-home-sonctka-dev-hub-site", "-home-sonctka")).toBe("dev-hub-site");
    expect(folderLabel("-tmp-scratch", "-home-sonctka")).toBe("tmp-scratch");
  });
  it("is decoded to a real folder only when each step exists, even when the name has dashes", () => {
    const { files } = disk({
      dirs: { "/home": 1, "/home/me": 1, "/home/me/dev": 1, "/home/me/dev/hub-site": 1 },
    });
    expect(decodeFolder(files, "-home-me-dev-hub-site")).toBe("/home/me/dev/hub-site");
    expect(decodeFolder(files, "-home-me-dev-gone")).toBeUndefined();
  });
});

describe("scanComputer reads only names and times", () => {
  const home = "/home/me";
  const root = `${home}/.claude/projects`;
  const base = {
    home,
    env: {} as NodeJS.ProcessEnv,
    now: NOW,
    reportedProjects: ["parks-and-recs"],
  };

  it("lists recently used session folders by name and time, and never opens a session file", () => {
    const { files, reads } = disk({
      dirs: {
        [root]: NOW,
        [`${root}/-home-me-dev-parks-and-recs`]: NOW - 1000,
        [`${root}/-home-me-dev-hub-site`]: NOW - DAY,
        [`${root}/-home-me-dev-old`]: NOW - 60 * DAY,
      },
      lists: {
        [root]: ["-home-me-dev-parks-and-recs", "-home-me-dev-hub-site", "-home-me-dev-old"],
      },
      files: { [`${home}/.claude/settings.json`]: hooked },
    });
    const scan = scanComputer({ ...base, files });
    expect(scan.localProjects).toEqual([
      { name: "parks-and-recs", lastUsed: NOW - 1000 },
      { name: "dev-hub-site", lastUsed: NOW - DAY },
    ]);
    // The only file read is the settings file (and a project's own settings): never anything under the session folders.
    expect(reads.every((path) => !path.startsWith(root))).toBe(true);
  });

  it("says the terminal is connected when its settings hold the hooks", () => {
    const { files } = disk({ files: { [`${home}/.claude/settings.json`]: hooked } });
    expect(scanComputer({ ...base, files }).computerApps).toEqual([
      { name: "Claude in the terminal", connected: true },
    ]);
    const bare = disk({});
    expect(scanComputer({ ...base, files: bare.files }).computerApps[0]).toMatchObject({ connected: false });
  });

  it("follows CLAUDE_CONFIG_DIR for both the settings and the session folders", () => {
    const { files } = disk({
      dirs: { "/cfg/projects": NOW, "/cfg/projects/-x-y": NOW },
      lists: { "/cfg/projects": ["-x-y"] },
      files: { "/cfg/settings.json": hooked },
    });
    const scan = scanComputer({ ...base, env: { CLAUDE_CONFIG_DIR: "/cfg" }, files });
    expect(scan.computerApps[0]?.connected).toBe(true);
    expect(scan.localProjects).toHaveLength(1);
  });

  it("reports a project whose own settings switch every hook off, reading only that one setting", () => {
    const { files } = disk({
      dirs: {
        [root]: NOW,
        [`${root}/-home-me-dev-hub-site`]: NOW - 1000,
        "/home": 1,
        "/home/me": 1,
        "/home/me/dev": 1,
        "/home/me/dev/hub-site": 1,
      },
      lists: { [root]: ["-home-me-dev-hub-site"] },
      files: {
        "/home/me/dev/hub-site/.claude/settings.json": JSON.stringify({ disableAllHooks: true, secret: "x" }),
      },
    });
    const scan = scanComputer({ ...base, files });
    expect(scan.hooksOffProjects).toEqual(["dev-hub-site"]);
  });

  it("shows no Windows row outside Ubuntu on Windows", () => {
    expect(scanComputer({ ...base, files: disk({}).files }).computerApps.map((a) => a.name)).toEqual([
      "Claude in the terminal",
    ]);
  });

  it("shows the Windows app as not connected, folder not found, when Ubuntu on Windows has none", () => {
    const { files } = disk({ lists: { "/mnt/c/Users": ["Public"] } });
    const scan = scanComputer({ ...base, env: { WSL_DISTRO_NAME: "Ubuntu" }, files });
    expect(scan.computerApps.at(-1)).toEqual({
      name: "Claude desktop app (Windows)",
      connected: false,
      settingsFolderFound: false,
    });
  });

  it("shows the Windows app as connected once its own settings hold the hooks", () => {
    const { files } = disk({
      dirs: { "/mnt/c/Users/Me/.claude": 1 },
      lists: { "/mnt/c/Users": ["Me", "Public"] },
      files: { "/mnt/c/Users/Me/.claude/settings.json": hooked },
    });
    const scan = scanComputer({ ...base, env: { WSL_DISTRO_NAME: "Ubuntu" }, files });
    expect(scan.computerApps.at(-1)).toEqual({ name: "Claude desktop app (Windows)", connected: true });
  });

  it("is quiet and empty when the session folder is missing", () => {
    const scan = scanComputer({ ...base, files: disk({}).files });
    expect(scan.localProjects).toEqual([]);
    expect(scan.hooksOffProjects).toEqual([]);
  });
});

describe("the tag", () => {
  it("is the one the connect command writes, so a rename cannot silently blind the card", () => {
    const settings = readFileSync(
      new URL("../../../../packages/hooks/src/settings.ts", import.meta.url),
      "utf8",
    );
    expect(settings).toContain(`export const REPORTER_TAG = "${REPORTER_TAG}"`);
  });
});
