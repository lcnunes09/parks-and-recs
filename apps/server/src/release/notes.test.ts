import { describe, expect, it } from "vitest";
import { buildNotes, kindOf } from "./notes.ts";

const pull = (number: number, title: string, body = "") => ({
  number,
  title,
  body,
  url: `https://github.com/o/r/pull/${String(number)}`,
});

describe("notes from merged work (spec: Notes are plain and come from public information)", () => {
  it("lists what each pull request changed, grouped by kind, with a link to each", async () => {
    const notes = await buildNotes([
      pull(1, "feat: add a lamp"),
      pull(2, "fix(ui): stop the flicker"),
      pull(3, "docs: explain setup"),
    ]);
    expect(notes).toContain("## New");
    expect(notes).toContain("- Add a lamp ([#1](https://github.com/o/r/pull/1))");
    expect(notes).toContain("## Fixed");
    expect(notes).toContain("- Stop the flicker ([#2](https://github.com/o/r/pull/2))");
    expect(notes).toContain("## Other");
    expect(notes.indexOf("## New")).toBeLessThan(notes.indexOf("## Fixed"));
  });

  it("is empty when nothing was merged", async () => {
    expect(await buildNotes([])).toBe("");
  });

  it("removes anything that looks like a key from a title", async () => {
    const key = `sk-ant-api03-${"x".repeat(40)}`;
    const notes = await buildNotes([pull(1, `fix: rotate ${key}`)]);
    expect(notes).not.toContain(key);
  });

  it("uses the polish step when it keeps the notes clean, and ignores it when it adds a secret or fails", async () => {
    const plain = await buildNotes([pull(1, "feat: a")]);
    expect(await buildNotes([pull(1, "feat: a")], () => Promise.resolve("Friendly notes"))).toBe(
      "Friendly notes",
    );
    expect(
      await buildNotes([pull(1, "feat: a")], () => Promise.resolve(`key sk-ant-api03-${"y".repeat(40)}`)),
    ).toBe(plain);
    expect(await buildNotes([pull(1, "feat: a")], () => Promise.reject(new Error("no budget")))).toBe(plain);
  });

  it("reads the kind from a Conventional Commit title", () => {
    expect(kindOf("feat!: big")).toBe("feat!");
    expect(kindOf("fix(x): y")).toBe("fix");
    expect(kindOf("random title")).toBe("other");
  });
});
