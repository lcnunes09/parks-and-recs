import { describe, expect, it } from "vitest";
import { missingShellCommandHint } from "./shell-hint.ts";

const WITH = "# >>> parks-and-recs >>>\nparks-update() { echo hi; }\n# <<< parks-and-recs <<<\n";

describe("missingShellCommandHint", () => {
  it("says nothing when a shell file defines parks-update", () => {
    expect(missingShellCommandHint(["export A=1\n", WITH])).toBeUndefined();
  });

  it("gives the one setup command when no shell file has it", () => {
    const hint = missingShellCommandHint(["export A=1\n", undefined]);
    expect(hint).toContain("npm run office:setup");
    expect(hint).toContain("parks-update");
  });

  it("does not take a mention in a comment for the command", () => {
    expect(missingShellCommandHint(["# run parks-update sometimes\n"])).toBeDefined();
  });

  it("stays quiet when no shell file could be read at all, since the shell is unknown", () => {
    expect(missingShellCommandHint([undefined, undefined])).toBeUndefined();
  });
});
