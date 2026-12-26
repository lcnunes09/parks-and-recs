import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  EMPTY_STATE,
  FileFreeTimeStore,
  MemoryFreeTimeStore,
  type FreeTimeState,
} from "./free-time-store.ts";

const dirs: string[] = [];
const fileIn = () => {
  const dir = mkdtempSync(join(tmpdir(), "free-time-"));
  dirs.push(dir);
  return join(dir, "nested", "free-time.json");
};
afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

const STATE: FreeTimeState = {
  ...EMPTY_STATE,
  chat: [{ pair: "iris|sam", at: 5 }],
  refused: { day: "2026-12-26", count: 2 },
};

describe("FileFreeTimeStore", () => {
  it("reads back what it wrote, creating the folder", () => {
    const store = new FileFreeTimeStore(fileIn());
    store.write(STATE);
    expect(store.read()).toEqual(STATE);
  });

  it("a missing file is empty", () => {
    expect(new FileFreeTimeStore(fileIn()).read()).toEqual(EMPTY_STATE);
  });

  it("damaged or odd content is empty, field by field", () => {
    const path = fileIn();
    const store = new FileFreeTimeStore(path);
    store.write(STATE);
    writeFileSync(path, "{nope");
    expect(store.read()).toEqual(EMPTY_STATE);
    writeFileSync(path, "42");
    expect(store.read()).toEqual(EMPTY_STATE);
    writeFileSync(
      path,
      JSON.stringify({ diaries: "x", wants: 1, requests: null, choices: {}, chat: 3, refused: "no" }),
    );
    expect(store.read()).toEqual(EMPTY_STATE);
  });
});

describe("MemoryFreeTimeStore", () => {
  it("keeps the last state written", () => {
    const store = new MemoryFreeTimeStore();
    expect(store.read()).toEqual(EMPTY_STATE);
    store.write(STATE);
    expect(store.read()).toEqual(STATE);
  });
});
