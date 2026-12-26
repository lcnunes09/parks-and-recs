import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { FileLocalSettings, MemoryLocalSettings } from "./local-settings.ts";

describe.each([
  ["memory", () => new MemoryLocalSettings()],
  ["file", () => new FileLocalSettings(join(mkdtempSync(join(tmpdir(), "local-fun-")), "local-fun.json"))],
])("%s settings store", (_name, make) => {
  it("is off, back-up, no choices until the owner chooses", () => {
    expect(make().read()).toEqual({ on: false, mode: "backup", choices: false, countRequests: false });
  });

  it("remembers what was chosen", () => {
    const store = make();
    store.write({ on: true, mode: "replace", choices: true, countRequests: true });
    expect(store.read()).toEqual({ on: true, mode: "replace", choices: true, countRequests: true });
  });

  it("turning Local fun off turns free-time choices off with it", () => {
    const store = make();
    store.write({ on: true, mode: "backup", choices: true, countRequests: true });
    store.write({ on: false, mode: "backup", choices: true, countRequests: true });
    expect(store.read().choices).toBe(false);
    expect(store.read().countRequests).toBe(false);
  });
});

describe("FileLocalSettings", () => {
  it("falls back to off when the file is damaged", () => {
    const path = join(mkdtempSync(join(tmpdir(), "local-fun-")), "local-fun.json");
    writeFileSync(path, "{ nope");
    expect(new FileLocalSettings(path).read().on).toBe(false);
  });

  it("writes only the four settings", () => {
    const path = join(mkdtempSync(join(tmpdir(), "local-fun-")), "local-fun.json");
    new FileLocalSettings(path).write({
      on: true,
      mode: "backup",
      choices: false,
      countRequests: false,
    });
    expect(JSON.parse(readFileSync(path, "utf8"))).toEqual({
      on: true,
      mode: "backup",
      choices: false,
      countRequests: false,
    });
  });
});
