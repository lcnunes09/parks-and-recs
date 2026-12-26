import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { AddedProjects, releaseList } from "./added-projects.ts";

describe("AddedProjects (the release list the office fills in by itself)", () => {
  let dir: string;
  let file: string;
  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), "added-"));
    file = join(dir, "rosa-added-projects.json");
  });
  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  it("keeps the list in memory when it has no file", () => {
    const list = new AddedProjects(undefined);
    list.add("o/new");
    expect(list.includes("o/new")).toBe(true);
  });

  it("starts empty when there is no file", () => {
    expect(new AddedProjects(file).all()).toEqual([]);
  });

  it("keeps an added project across a restart (a new object reading the same file)", () => {
    new AddedProjects(file).add("o/new");
    expect(new AddedProjects(file).all()).toEqual(["o/new"]);
    expect(new AddedProjects(file).includes("o/new")).toBe(true);
  });

  it("adds a name once", () => {
    const list = new AddedProjects(file);
    list.add("o/new");
    list.add("o/new");
    expect(list.all()).toEqual(["o/new"]);
  });

  it("refuses a name that is not a plain owner/name", () => {
    const list = new AddedProjects(file);
    expect(list.add("../etc/passwd")).toBe(false);
    expect(list.add("o/r; rm -rf")).toBe(false);
    expect(list.all()).toEqual([]);
  });

  it("reads the file at every look, so another start's change shows without a restart", () => {
    const list = new AddedProjects(file);
    new AddedProjects(file).add("o/other");
    expect(list.includes("o/other")).toBe(true);
  });

  it("reads a damaged file as empty and keeps only plain names from a hand-edited one", () => {
    writeFileSync(file, "{ not json");
    expect(new AddedProjects(file).all()).toEqual([]);
    writeFileSync(file, JSON.stringify({ projects: [{ repo: "o/ok" }, { repo: "../bad" }, 7] }));
    expect(new AddedProjects(file).all()).toEqual(["o/ok"]);
  });

  it("remembers the rule it made, and forgets it when asked", () => {
    const list = new AddedProjects(file);
    list.add("o/new");
    list.setRule("o/new", 42);
    expect(new AddedProjects(file).ruleOf("o/new")).toBe(42);
    list.setRule("o/new", undefined);
    expect(list.ruleOf("o/new")).toBeUndefined();
  });

  it("never writes secrets: the file holds names and a rule number only", () => {
    const list = new AddedProjects(file);
    list.add("o/new");
    list.setRule("o/new", 7);
    expect(JSON.parse(readFileSync(file, "utf8"))).toEqual({ projects: [{ repo: "o/new", ruleId: 7 }] });
  });
});

describe("releaseList (the settings line plus the added projects)", () => {
  it("joins both, without repeats, and reads the added ones at each look", () => {
    let added: string[] = [];
    const list = releaseList(["o/a", "o/b"], { all: () => added, includes: (r) => added.includes(r) });
    expect(list.all()).toEqual(["o/a", "o/b"]);
    added = ["o/b", "o/c"];
    expect(list.all()).toEqual(["o/a", "o/b", "o/c"]);
    expect(list.includes("o/c")).toBe(true);
    expect(list.includes("o/z")).toBe(false);
  });
});
