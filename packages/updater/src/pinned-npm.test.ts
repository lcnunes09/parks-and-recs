import { describe, expect, it } from "vitest";
import {
  PINNED_NPM,
  engineProblemHint,
  installReleaseDependencies,
  pinnedNpm,
  type CommandRunner,
} from "./pinned-npm.ts";

/** A fake computer whose own npm is too old: any command that calls `npm` directly fails the engine check. */
function computerWithOldNpm(calls: string[]): CommandRunner {
  return (command, args) => {
    calls.push([command, ...args].join(" "));
    if (command === "npm") {
      return Promise.reject(
        Object.assign(new Error("Command failed: npm ci"), {
          stderr: "npm error code EBADENGINE\nnpm error engine Unsupported engine",
        }),
      );
    }
    return Promise.resolve();
  };
}

describe("pinnedNpm", () => {
  it("borrows the pinned npm through npx instead of the npm on the computer", () => {
    expect(pinnedNpm(["ci", "--omit=dev"])).toEqual({
      command: "npx",
      args: ["-y", PINNED_NPM, "ci", "--omit=dev"],
    });
  });
});

describe("installReleaseDependencies", () => {
  it("installs with the pinned npm, so an old npm on the computer cannot stop it", async () => {
    const calls: string[] = [];
    await installReleaseDependencies(computerWithOldNpm(calls), "/release");
    expect(calls).toEqual([
      `npx -y ${PINNED_NPM} ci --omit=dev --ignore-scripts`,
      `npx -y ${PINNED_NPM} rebuild better-sqlite3`,
    ]);
  });

  it("never calls the computer's own npm", async () => {
    const calls: string[] = [];
    await installReleaseDependencies(computerWithOldNpm(calls), "/release");
    expect(calls.some((call) => call.startsWith("npm "))).toBe(false);
  });

  it("explains an engine failure in plain words with the one command to run", async () => {
    const run: CommandRunner = () =>
      Promise.reject(Object.assign(new Error("Command failed"), { stderr: "npm error code EBADENGINE" }));
    await expect(installReleaseDependencies(run, "/release")).rejects.toThrow(`npx -y ${PINNED_NPM} ci`);
  });

  it("passes other failures through unchanged", async () => {
    const run: CommandRunner = () => Promise.reject(new Error("disk full"));
    await expect(installReleaseDependencies(run, "/release")).rejects.toThrow("disk full");
  });
});

describe("engineProblemHint", () => {
  it("recognises an engine failure from the error text or the npm output", () => {
    expect(engineProblemHint(new Error("npm error code EBADENGINE"))).toContain("npm");
    expect(engineProblemHint(Object.assign(new Error("x"), { stderr: "EBADENGINE" }))).toBeDefined();
  });

  it("stays quiet for anything else", () => {
    expect(engineProblemHint(new Error("network down"))).toBeUndefined();
    expect(engineProblemHint("EBADENGINE")).toBeUndefined();
  });

  it("never asks for a global npm update", () => {
    expect(engineProblemHint(new Error("EBADENGINE"))).not.toMatch(/install -g|update npm/i);
  });
});
