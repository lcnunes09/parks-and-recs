import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { planConnect, reporterCommand } from "./settings.ts";
import { approvalsPath, clearApproval, recordApproval, repairConnection } from "./repair.ts";

const command = (hook: string) => reporterCommand("/usr/bin/node", "/home/me/.parks-and-recs/current", hook);

function computer() {
  const dir = mkdtempSync(join(tmpdir(), "repair-"));
  const settingsPath = join(dir, ".claude", "settings.json");
  mkdirSync(join(dir, ".claude"), { recursive: true });
  const officeHome = join(dir, "office");
  mkdirSync(officeHome, { recursive: true });
  return {
    settingsPath,
    officeHome,
    run: () =>
      repairConnection({
        settingsPath,
        backupPath: `${settingsPath}.parks-and-recs-backup`,
        officeHome,
        command,
      }),
  };
}

const connected = (extra: Record<string, unknown> = {}) =>
  planConnect(JSON.stringify(extra), command).newText;

describe("repair on update (connect-every-project)", () => {
  it("says nothing and changes nothing when the connection is complete", () => {
    const c = computer();
    const text = connected({ theme: "dark" });
    writeFileSync(c.settingsPath, text);
    expect(c.run()).toEqual({ status: "complete" });
    expect(readFileSync(c.settingsPath, "utf8")).toBe(text);
  });

  it("remembers that a connected computer was approved, so a later reset can be put back", () => {
    const c = computer();
    writeFileSync(c.settingsPath, connected());
    c.run();
    expect(existsSync(approvalsPath(c.officeHome))).toBe(true);
    // The settings are reset by something else.
    writeFileSync(c.settingsPath, JSON.stringify({ theme: "light" }));
    const result = c.run();
    expect(result.status).toBe("repaired");
    const after = readFileSync(c.settingsPath, "utf8");
    expect(planConnect(after, command).added).toEqual([]);
    expect((JSON.parse(after) as { theme: string }).theme).toBe("light");
    expect(readFileSync(`${c.settingsPath}.parks-and-recs-backup`, "utf8")).toBe(
      JSON.stringify({ theme: "light" }),
    );
  });

  it("never connects a computer the owner did not approve: it only reports", () => {
    const c = computer();
    writeFileSync(c.settingsPath, JSON.stringify({ theme: "light" }));
    expect(c.run()).toEqual({ status: "not-approved" });
    expect(readFileSync(c.settingsPath, "utf8")).toBe(JSON.stringify({ theme: "light" }));
  });

  it("records approval when she says yes in the connect command", () => {
    const c = computer();
    recordApproval(c.officeHome);
    writeFileSync(c.settingsPath, JSON.stringify({}));
    expect(c.run().status).toBe("repaired");
  });

  it("leaves a settings file it cannot read untouched and says why", () => {
    const c = computer();
    recordApproval(c.officeHome);
    writeFileSync(c.settingsPath, "{not json");
    const result = c.run();
    expect(result.status).toBe("unreadable");
    expect(readFileSync(c.settingsPath, "utf8")).toBe("{not json");
  });

  it("does not undo a disconnect: forgetting the approval stops repairs", () => {
    const c = computer();
    writeFileSync(c.settingsPath, connected());
    c.run();
    clearApproval(c.officeHome);
    writeFileSync(c.settingsPath, JSON.stringify({}));
    expect(c.run()).toEqual({ status: "not-approved" });
  });
});
