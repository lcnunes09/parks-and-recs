import { describe, expect, it } from "vitest";
import { formatReport, runSetup, starterResults } from "./runner.ts";
import type { SetupContext, SetupStep, StepResult } from "./setup-system.ts";
import { fakeSystem } from "../test-support/fake-setup-system.ts";

const step = (name: string, results: readonly StepResult[] | Error): SetupStep => ({
  name,
  run: () => (results instanceof Error ? Promise.reject(results) : Promise.resolve(results)),
});

const context = (): SetupContext => ({
  system: fakeSystem().system,
  askSkipped: false,
  settingsChanged: false,
});

describe("runSetup", () => {
  it("runs every step in order and collects their results", async () => {
    const outcome = await runSetup(
      [step("A", [{ name: "A", status: "done" }]), step("B", [{ name: "B", status: "already" }])],
      context(),
    );
    expect(outcome.results.map((r) => r.name)).toEqual(["A", "B"]);
    expect(outcome.failed).toBeUndefined();
  });

  it("stops at the first failing step and names it, keeping what was done before", async () => {
    let ranLast = false;
    const outcome = await runSetup(
      [
        step("A", [{ name: "A", status: "done" }]),
        step("Install the office", new Error("GitHub could not be reached")),
        { name: "C", run: () => ((ranLast = true), Promise.resolve([])) },
      ],
      context(),
    );
    expect(ranLast).toBe(false);
    expect(outcome.results).toEqual([{ name: "A", status: "done" }]);
    expect(outcome.failed).toEqual({ step: "Install the office", reason: "GitHub could not be reached" });
  });
});

describe("formatReport", () => {
  it("leads with the plain address, then one line per step grouped by what happened", () => {
    const text = formatReport(
      {
        results: [
          { name: "Office", status: "done" },
          { name: "Read key", status: "already" },
          { name: "Fun-budget key", status: "skipped" },
          { name: "Keep WSL awake", status: "needs_you", note: "See docs/windows-wsl.md step 5" },
        ],
      },
      4317,
    );
    expect(text).toContain("Your office: http://localhost:4317/");
    expect(text).toContain("New browser? Run parks-open");
    expect(text).toMatch(/Done just now:\n {2}Office/);
    expect(text).toMatch(/Already set, nothing to do:\n {2}Read key/);
    expect(text).toMatch(/Skipped, still missing:\n {2}Fun-budget key/);
    expect(text).toContain(
      "To add what you skipped: cd ~/dev/parks-and-recs && bash scripts/setup.sh --ask-skipped",
    );
    expect(text).toMatch(/Needs you:\n {2}Keep WSL awake: See docs\/windows-wsl.md step 5/);
  });

  it("gives no 'add what you skipped' line when nothing was skipped", () => {
    const text = formatReport({ results: [{ name: "Read key", status: "already" }] }, 4317);
    expect(text).not.toContain("--ask-skipped");
  });

  it("says where it stopped and that running it again carries on", () => {
    const text = formatReport(
      { results: [], failed: { step: "Install the office", reason: "offline" } },
      4317,
    );
    expect(text).toContain("Stopped at: Install the office (offline)");
    expect(text).toContain("run the setup again");
    expect(text).not.toContain("Your office:");
  });
});

describe("starterResults", () => {
  it("reads the starter script's lines and drops anything that doesn't fit", () => {
    expect(
      starterResults("already|Node|v22.22.2\ndone|Project|/home/me/dev/x|y\nbogus|A|\n|B|\ndone||\n"),
    ).toEqual([
      { name: "Node", status: "already", note: "v22.22.2" },
      { name: "Project", status: "done", note: "/home/me/dev/x|y" },
    ]);
    expect(starterResults(undefined)).toEqual([]);
    expect(starterResults("already|git|\n")).toEqual([{ name: "git", status: "already" }]);
  });
});
