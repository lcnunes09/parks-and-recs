import { describe, expect, it } from "vitest";
import { createMainLineRule, mainLineRuleBody, type GhRun } from "./main-line-rule.ts";

const ok = (stdout = "{}"): ReturnType<GhRun> => Promise.resolve({ code: 0, stdout, stderr: "" });
const fail = (stderr: string, code = 1): ReturnType<GhRun> => Promise.resolve({ code, stdout: "", stderr });

describe("mainLineRuleBody (the fixed template)", () => {
  const body = mainLineRuleBody();

  it("needs a pull request on the default branch and lets nobody skip it", () => {
    expect(body.bypass_actors).toEqual([]);
    expect(body.enforcement).toBe("active");
    expect(body.target).toBe("branch");
    expect(body.conditions.ref_name.include).toEqual(["~DEFAULT_BRANCH"]);
    expect(body.rules.map((r) => r.type)).toEqual(["pull_request"]);
    expect(body.rules[0]?.parameters.required_approving_review_count).toBe(0);
  });

  it("is the same every time, whatever is asked", () => {
    expect(mainLineRuleBody()).toEqual(body);
  });
});

describe("createMainLineRule (made with the owner's own GitHub sign-in)", () => {
  it("posts the template through gh with arguments only, no shell, and returns the new rule's number", async () => {
    const calls: { args: readonly string[]; input: string }[] = [];
    const run: GhRun = (args, input) => {
      calls.push({ args, input });
      return ok(JSON.stringify({ id: 99 }));
    };
    expect(await createMainLineRule("o/new", run)).toEqual({ kind: "created", ruleId: 99 });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.args).toEqual(["api", "-X", "POST", "repos/o/new/rulesets", "--input", "-"]);
    expect(JSON.parse(calls[0]?.input ?? "{}")).toEqual(mainLineRuleBody());
  });

  it("refuses a name that is not a plain owner/name before running anything", async () => {
    let ran = false;
    const run: GhRun = () => {
      ran = true;
      return ok();
    };
    expect(await createMainLineRule("o/r --method DELETE", run)).toEqual({ kind: "failed" });
    expect(await createMainLineRule("../x", run)).toEqual({ kind: "failed" });
    expect(ran).toBe(false);
  });

  it("says plainly when gh is not installed or not signed in", async () => {
    expect(await createMainLineRule("o/r", () => Promise.reject(new Error("spawn gh ENOENT")))).toEqual({
      kind: "no-sign-in",
    });
    expect(
      await createMainLineRule("o/r", () =>
        fail("To get started with GitHub CLI, please run:  gh auth login", 4),
      ),
    ).toEqual({ kind: "no-sign-in" });
  });

  it("says plainly when her sign-in may not change the project's rules", async () => {
    expect(
      await createMainLineRule("o/r", () => fail("gh: Must have admin rights to Repository. (HTTP 403)")),
    ).toEqual({ kind: "no-rights" });
    expect(await createMainLineRule("o/r", () => fail("gh: Not Found (HTTP 404)"))).toEqual({
      kind: "no-rights",
    });
  });

  it("says plainly when the plan does not allow rules on a private project", async () => {
    expect(
      await createMainLineRule("o/r", () =>
        fail("gh: Upgrade to GitHub Pro or make this repository public to enable this feature. (HTTP 403)"),
      ),
    ).toEqual({ kind: "plan-limit" });
  });

  it("keeps nothing of gh's output but the rule's number", async () => {
    const result = await createMainLineRule("o/r", () =>
      fail("secret ghp_abcdefghijklmnopqrstuvwxyz0123456789 boom"),
    );
    expect(result).toEqual({ kind: "failed" });
    expect(JSON.stringify(result)).not.toContain("ghp_");
  });

  it("is a failure, not a created rule, when gh answers without a number", async () => {
    expect(await createMainLineRule("o/r", () => ok("{}"))).toEqual({ kind: "failed" });
    expect(await createMainLineRule("o/r", () => ok("not json"))).toEqual({ kind: "failed" });
  });
});
