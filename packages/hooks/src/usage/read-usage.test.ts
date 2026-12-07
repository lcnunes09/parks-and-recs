import { describe, expect, it } from "vitest";
import { readUsage, type UsageFiles } from "./read-usage.ts";

const SESSION = "6b1f0c2e-1111-2222-3333-444455556666";
const ROOT = "/home/me/.claude/projects";
const LOG = `${ROOT}/-home-me-dev/${SESSION}.jsonl`;

const answer = (id: string, input = 10, model = "claude-sonnet-5-5") =>
  JSON.stringify({
    type: "assistant",
    sessionId: SESSION,
    message: { id, model, usage: { input_tokens: input, output_tokens: 1 } },
  }) + "\n";

/** An in-memory stand-in for the disk, so tests need no real files. */
function fakeFiles(files: Record<string, string>, links: Record<string, string> = {}) {
  const store = new Map(Object.entries(files));
  const reads: Array<{ path: string; start: number; length: number }> = [];
  const modes = new Map<string, number>();
  const files_: UsageFiles = {
    realPath: (path) => {
      const target = new Map(Object.entries(links)).get(path) ?? path;
      if (!store.has(target)) throw new Error("ENOENT");
      return target;
    },
    size: (path) => Buffer.byteLength(store.get(path) ?? ""),
    read: (path, start, length) => {
      reads.push({ path, start, length });
      return Buffer.from(store.get(path) ?? "").subarray(start, start + length);
    },
    readCache: (path) => {
      const text = store.get(path);
      if (text === undefined) throw new Error("ENOENT");
      return text;
    },
    writeCache: (path, text, mode) => {
      store.set(path, text);
      modes.set(path, mode);
    },
  };
  return { files: files_, store, reads, modes };
}

const options = (files: UsageFiles, maxRead = 16 * 1024 * 1024) => ({
  files,
  logRoots: [ROOT],
  cacheDir: "/home/me/.parks-and-recs/usage",
  maxRead,
});
const main = { path: LOG, sessionId: SESSION, part: "main", main: true };

describe("readUsage (spec: Token counts come from the session's own log)", () => {
  it("returns the log's totals per model", () => {
    const fake = fakeFiles({ [LOG]: answer("a") + answer("b") });
    expect(readUsage(main, options(fake.files))).toEqual({
      models: { "claude-sonnet-5-5": { input: 20, cacheWrite: 0, cacheRead: 0, output: 2 } },
      latest: "claude-sonnet-5-5",
    });
  });

  it("reads only what was added since it last counted, and still returns the full totals (A long session stays quick)", () => {
    const fake = fakeFiles({ [LOG]: answer("a") });
    readUsage(main, options(fake.files));
    fake.store.set(LOG, answer("a") + answer("b", 5));
    const totals = readUsage(main, options(fake.files));
    expect(totals?.models["claude-sonnet-5-5"]?.input).toBe(15);
    expect(fake.reads.at(-1)?.start).toBe(Buffer.byteLength(answer("a")));
  });

  it("keeps its notes in a private file (numbers and answer ids only)", () => {
    const fake = fakeFiles({ [LOG]: answer("a") });
    readUsage(main, options(fake.files));
    const [cachePath, mode] = [...fake.modes.entries()][0] ?? [];
    expect(mode).toBe(0o600);
    expect(cachePath?.startsWith("/home/me/.parks-and-recs/usage/")).toBe(true);
    expect(fake.store.get(cachePath ?? "")).not.toContain("assistant");
  });

  it("reads at most the limit per run and finishes over the next turns", () => {
    const log = answer("a") + answer("b") + answer("c");
    const fake = fakeFiles({ [LOG]: log });
    const limit = Buffer.byteLength(answer("a")) + 5;
    expect(readUsage(main, options(fake.files, limit))?.models["claude-sonnet-5-5"]?.input).toBe(10);
    expect(readUsage(main, options(fake.files, limit))?.models["claude-sonnet-5-5"]?.input).toBe(20);
    expect(readUsage(main, options(fake.files, limit))?.models["claude-sonnet-5-5"]?.input).toBe(30);
  });

  it("waits for a line that is still being written", () => {
    const fake = fakeFiles({ [LOG]: answer("a") + answer("b").slice(0, 20) });
    expect(readUsage(main, options(fake.files))?.models["claude-sonnet-5-5"]?.input).toBe(10);
    fake.store.set(LOG, answer("a") + answer("b"));
    expect(readUsage(main, options(fake.files))?.models["claude-sonnet-5-5"]?.input).toBe(20);
  });

  it("starts again when the log got shorter (a new log in the same place)", () => {
    const fake = fakeFiles({ [LOG]: answer("a") + answer("b") });
    readUsage(main, options(fake.files));
    fake.store.set(LOG, answer("c", 3));
    expect(readUsage(main, options(fake.files))?.models["claude-sonnet-5-5"]?.input).toBe(3);
  });

  it("starts from 0 when its notes are damaged, and still gets the totals right", () => {
    const fake = fakeFiles({ [LOG]: answer("a") });
    readUsage(main, options(fake.files));
    for (const path of fake.modes.keys()) fake.store.set(path, "{broken");
    expect(readUsage(main, options(fake.files))?.models["claude-sonnet-5-5"]?.input).toBe(10);
  });

  it("keeps a session's own count and a helper's count apart", () => {
    const helperLog = `${ROOT}/-home-me-dev/${SESSION}/subagents/agent-x.jsonl`;
    const fake = fakeFiles({ [LOG]: answer("a"), [helperLog]: answer("h", 7) });
    readUsage(main, options(fake.files));
    const helper = readUsage(
      { path: helperLog, sessionId: SESSION, part: "x", main: false },
      options(fake.files),
    );
    expect(helper?.models["claude-sonnet-5-5"]?.input).toBe(7);
  });

  it.each([
    ["a relative path", "relative/log.jsonl"],
    ["a file that is not a log", `${ROOT}/-home-me-dev/${SESSION}.txt`],
    ["a log outside Claude Code's folder", "/etc/secrets.jsonl"],
    ["a folder name that only starts like Claude Code's", "/home/me/.claude/projects-evil/x.jsonl"],
  ])("returns nothing for %s", (_name, path) => {
    const fake = fakeFiles({ [path]: answer("a") });
    expect(readUsage({ ...main, path }, options(fake.files))).toBeUndefined();
  });

  it("returns nothing for a missing log (No log)", () => {
    const fake = fakeFiles({});
    expect(readUsage(main, options(fake.files))).toBeUndefined();
  });

  it("returns nothing for a link that leads out of Claude Code's folder", () => {
    const link = `${ROOT}/-home-me-dev/link.jsonl`;
    const fake = fakeFiles({ "/etc/other.jsonl": answer("a") }, { [link]: "/etc/other.jsonl" });
    expect(readUsage({ ...main, path: link }, options(fake.files))).toBeUndefined();
  });

  it("returns nothing for a log with no answers yet", () => {
    const fake = fakeFiles({ [LOG]: JSON.stringify({ type: "user" }) + "\n" });
    expect(readUsage(main, options(fake.files))).toBeUndefined();
  });

  it("still returns the totals when it cannot keep its notes (the next run reads from the start)", () => {
    const fake = fakeFiles({ [LOG]: answer("a") });
    const files: UsageFiles = {
      ...fake.files,
      writeCache: () => {
        throw new Error("EACCES");
      },
    };
    expect(readUsage(main, options(files))?.models["claude-sonnet-5-5"]?.input).toBe(10);
  });

  it("names the model of the latest answer, and keeps it between reads (The model follows the latest answer)", () => {
    const fake = fakeFiles({ [LOG]: answer("a", 10, "claude-opus-5-5") });
    expect(readUsage(main, options(fake.files))?.latest).toBe("claude-opus-5-5");
    fake.store.set(LOG, answer("a", 10, "claude-opus-5-5") + answer("b", 10, "claude-sonnet-5-5"));
    expect(readUsage(main, options(fake.files))?.latest).toBe("claude-sonnet-5-5");
    // Nothing new in the log: the last known model stays.
    expect(readUsage(main, options(fake.files))?.latest).toBe("claude-sonnet-5-5");
  });

  it("still reads notes written before the latest model was kept", () => {
    const fake = fakeFiles({ [LOG]: answer("a") });
    readUsage(main, options(fake.files));
    const [notesPath] = [...fake.store.keys()].filter((path) => path.endsWith(".json"));
    const old = JSON.parse(fake.store.get(notesPath ?? "") ?? "{}") as Record<string, unknown>;
    delete old.latest;
    fake.store.set(notesPath ?? "", JSON.stringify(old));
    fake.store.set(LOG, answer("a") + answer("b"));
    expect(readUsage(main, options(fake.files))?.models["claude-sonnet-5-5"]?.input).toBe(20);
  });
});
