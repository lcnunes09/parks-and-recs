import {
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readlinkSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { FolderFiles, ClaudeAgentLinks, fetchHelperFiles } from "./helper-adapters.ts";

const temp = () => mkdtempSync(join(tmpdir(), "helpers-"));

describe("FolderFiles", () => {
  it("writes into the generated folder (made on first use) and reads back, or nothing when missing", async () => {
    const files = new FolderFiles(join(temp(), "agents"));
    expect(await files.read("reviewer.md")).toBeUndefined();
    await files.write("reviewer.md", "---\nx\n---\n");
    expect(await files.read("reviewer.md")).toBe("---\nx\n---\n");
  });
});

describe("ClaudeAgentLinks", () => {
  function layout() {
    const root = temp();
    const generated = join(root, "office", "agents");
    const team = join(root, "repo", "team", "agents");
    const claude = join(root, ".claude", "agents");
    for (const dir of [generated, team, claude]) mkdirSync(dir, { recursive: true });
    for (const name of ["reviewer.md", "builder.md"]) {
      writeFileSync(join(generated, name), "generated");
      writeFileSync(join(team, name), "shipped");
    }
    return { generated, team, claude, links: new ClaudeAgentLinks(claude, generated, team) };
  }

  it("moves the office's old link to the generated file", async () => {
    const { generated, team, claude, links } = layout();
    symlinkSync(join(team, "reviewer.md"), join(claude, "reviewer.md"));
    await links.point("reviewer.md");
    expect(readlinkSync(join(claude, "reviewer.md"))).toBe(join(generated, "reviewer.md"));
  });

  it("adds a link for a new agent where the owner is already connected", async () => {
    const { generated, team, claude, links } = layout();
    symlinkSync(join(team, "reviewer.md"), join(claude, "reviewer.md"));
    await links.point("builder.md");
    expect(readlinkSync(join(claude, "builder.md"))).toBe(join(generated, "builder.md"));
  });

  it("does nothing where the owner never connected, and never overwrites the owner's own file", async () => {
    const { claude, links } = layout();
    await links.point("builder.md");
    expect(existsSync(join(claude, "builder.md"))).toBe(false);
    writeFileSync(join(claude, "reviewer.md"), "mine");
    await links.point("reviewer.md");
    expect(lstatSync(join(claude, "reviewer.md")).isSymbolicLink()).toBe(false);
    expect(readFileSync(join(claude, "reviewer.md"), "utf8")).toBe("mine");
  });
});

describe("fetchHelperFiles", () => {
  it("asks the office with its key and returns the files, or nothing when it is not running", async () => {
    const seen: { url: string; auth: string | null }[] = [];
    const ask =
      (body: unknown, ok = true) =>
      (url: string, init?: RequestInit) => {
        seen.push({ url, auth: new Headers(init?.headers).get("authorization") });
        return Promise.resolve(new Response(JSON.stringify(body), { status: ok ? 200 : 401 }));
      };
    const env = "OFFICE_TOKEN=abc\nOFFICE_PORT=4400\n";
    const answer = { files: [{ name: "a.md", text: "---\n" }], skipped: 1 };
    expect(await fetchHelperFiles(env, ask(answer))).toEqual(answer);
    expect(seen[0]).toEqual({ url: "http://127.0.0.1:4400/agent-helpers", auth: "Bearer abc" });
    expect(await fetchHelperFiles(env, ask({}, false))).toBeUndefined();
    expect(await fetchHelperFiles(env, ask({ files: "no" }))).toBeUndefined();
    expect(await fetchHelperFiles("", ask(answer))).toBeUndefined();
    expect(await fetchHelperFiles(env, () => Promise.reject(new Error("refused")))).toBeUndefined();
  });
});
