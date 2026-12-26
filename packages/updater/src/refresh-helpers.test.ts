/* eslint-disable security/detect-object-injection -- an in-memory fake folder keyed by the test's own file names */
import { describe, expect, it } from "vitest";
import { decideLink, refreshHelpers, type HelperAnswer, type HelperPorts } from "./refresh-helpers.ts";

const answer = (...files: { name: string; text: string }[]): HelperAnswer => ({ files, skipped: 0 });
const file = (slug: string, version: number, body = "## Role\nYou work.") => ({
  name: `${slug}.md`,
  text: `---\nname: ${slug}\nversion: ${String(version)}\n---\n\n${body}\n`,
});

/** A fake library (the office's answer) and an in-memory helper folder. */
function fakes(answer: HelperAnswer | undefined, files: Record<string, string> = {}) {
  const logs: string[] = [];
  const linked: string[] = [];
  const ports: HelperPorts = {
    library: { files: () => Promise.resolve(answer) },
    files: {
      read: (name) => Promise.resolve(files[name]),
      write: (name, text) => {
        files[name] = text;
        return Promise.resolve();
      },
    },
    links: {
      point: (name) => {
        linked.push(name);
        return Promise.resolve();
      },
    },
    log: (message) => logs.push(message),
  };
  return { ports, files, logs, linked };
}

describe("refreshHelpers (parks-update regenerates local helper files from the library)", () => {
  it("writes one file per agent, with the version inside, and points the links at them", async () => {
    const { ports, files, linked, logs } = fakes(answer(file("reviewer", 4), file("builder", 2)));
    const result = await refreshHelpers(ports);
    expect(Object.keys(files).sort()).toEqual(["builder.md", "reviewer.md"]);
    expect(files["reviewer.md"]).toContain("version: 4");
    expect(files["reviewer.md"]).toContain("## Role\nYou work.");
    expect(linked.sort()).toEqual(["builder.md", "reviewer.md"]);
    expect(result).toEqual({ written: 2, unchanged: 0, skipped: 0 });
    expect(logs).toEqual(["Helpers: 2 updated from the agent library."]);
  });

  it("after the owner edits the Reviewer, the next run carries the new rules and version", async () => {
    const files: Record<string, string> = {};
    await refreshHelpers(fakes(answer(file("reviewer", 1)), files).ports);
    const second = fakes(answer(file("reviewer", 2, "## Role\nYou review harder.")), files);
    expect(await refreshHelpers(second.ports)).toMatchObject({ written: 1, unchanged: 0 });
    expect(files["reviewer.md"]).toContain("version: 2");
    expect(files["reviewer.md"]).toContain("You review harder.");
  });

  it("does not rewrite a file that is already the same, and says nothing changed", async () => {
    const files: Record<string, string> = {};
    await refreshHelpers(fakes(answer(file("reviewer", 1)), files).ports);
    const again = fakes(answer(file("reviewer", 1)), files);
    expect(await refreshHelpers(again.ports)).toEqual({ written: 0, unchanged: 1, skipped: 0 });
    expect(again.logs).toEqual(["Helpers: already match the agent library."]);
  });

  it("leaves the files alone and says so when the office does not answer", async () => {
    const { ports, files, logs } = fakes(undefined, { "reviewer.md": "old" });
    expect(await refreshHelpers(ports)).toEqual({ written: 0, unchanged: 0, skipped: 0 });
    expect(files["reviewer.md"]).toBe("old");
    expect(logs).toEqual(["Helpers: the office is not running, so the helper files were left as they are."]);
  });

  it("skips a file with an unsafe name, one that is not a helper file, or one that is too large, and counts what the office left out", async () => {
    const { ports, files, logs } = fakes({
      files: [
        file("good", 1),
        { name: "../evil.md", text: "---\nname: x\n---\n" },
        { name: "plain.md", text: "no front matter" },
        file("big", 1, "x".repeat(20_000)),
      ],
      skipped: 1,
    });
    const result = await refreshHelpers(ports);
    expect(Object.keys(files)).toEqual(["good.md"]);
    expect(result).toMatchObject({ written: 1, skipped: 4 });
    expect(logs[0]).toContain("4 skipped");
  });

  it("one failing write does not stop the others and never throws", async () => {
    const { ports, logs } = fakes(answer(file("a", 1), file("b", 1)));
    let calls = 0;
    const failing: HelperPorts = {
      ...ports,
      files: {
        read: () => Promise.resolve(undefined),
        write: () => {
          calls += 1;
          return calls === 1 ? Promise.reject(new Error("disk full")) : Promise.resolve();
        },
      },
    };
    const result = await refreshHelpers(failing);
    expect(result).toMatchObject({ written: 1, skipped: 1 });
    expect(logs.join("\n")).not.toContain("disk full");
  });
});

describe("decideLink (which links in ~/.claude/agents move to the generated files)", () => {
  const generated = "/home/me/.parks-and-recs/agents/reviewer.md";
  const team = "/home/me/dev/parks/team/agents";
  it("keeps a link that already points at the generated file", () => {
    expect(decideLink({ target: generated }, generated, team, true)).toBe("keep");
  });
  it("moves a link that points into the office's own team folder", () => {
    expect(decideLink({ target: `${team}/reviewer.md` }, generated, team, true)).toBe("replace");
  });
  it("never touches a file or a link the owner made", () => {
    expect(decideLink({ target: "/home/me/mine/reviewer.md" }, generated, team, true)).toBe("leave");
    expect(decideLink({ target: undefined, isFile: true }, generated, team, true)).toBe("leave");
  });
  it("adds a new link only where the owner is already connected", () => {
    expect(decideLink(undefined, generated, team, true)).toBe("create");
    expect(decideLink(undefined, generated, team, false)).toBe("leave");
  });
});
