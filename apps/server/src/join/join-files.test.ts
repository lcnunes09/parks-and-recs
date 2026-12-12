import { mkdtempSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { ApprovalFile, runOfficeCodeCommand } from "./join-files.ts";

const home = () => mkdtempSync(join(tmpdir(), "office-home-"));

describe("the approval switch kept on disk", () => {
  it("starts on", () => {
    expect(new ApprovalFile(home()).isOn()).toBe(true);
  });

  it("remembers off and on, in a file only you can read", () => {
    const dir = home();
    const file = new ApprovalFile(dir);

    file.set(false);
    expect(new ApprovalFile(dir).isOn()).toBe(false);
    expect(statSync(join(dir, "join-approval.json")).mode & 0o777).toBe(0o600);

    file.set(true);
    expect(new ApprovalFile(dir).isOn()).toBe(true);
  });

  it("stays on when the file is damaged (fails closed)", () => {
    const dir = home();
    writeFileSync(join(dir, "join-approval.json"), "not json");

    expect(new ApprovalFile(dir).isOn()).toBe(true);
  });
});

describe("making a new code from the card", () => {
  it("says the command to run in a terminal when it does not know where the project is", async () => {
    expect(await runOfficeCodeCommand(home())("new")).toEqual({
      ok: false,
      why: "Run this in your project folder: npm run office:code -- new",
    });
  });
});
