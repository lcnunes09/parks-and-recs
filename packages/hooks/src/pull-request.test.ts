import { describe, expect, it } from "vitest";
import { pullRequestOpened } from "./pull-request.ts";

const URL_246 = "https://github.com/lcnunes09/parks-and-recs/pull/246";

const bash = (command: string, response: unknown) => ({
  session_id: "s1",
  cwd: "/work/parks-and-recs",
  tool_name: "Bash",
  tool_input: { command },
  tool_response: response,
});

describe("pullRequestOpened (spec: show-me-opens-pr-or-thread, Which pull request)", () => {
  it("reads the pull request from the output of gh pr create", () => {
    const payload = bash("gh pr create --fill", { stdout: `${URL_246}\n`, stderr: "" });
    expect(pullRequestOpened("PostToolUse", payload)).toBe("lcnunes09/parks-and-recs#246");
  });

  it("reads it from a text response too", () => {
    expect(pullRequestOpened("PostToolUse", bash("gh pr create", `Creating pull request\n${URL_246}`))).toBe(
      "lcnunes09/parks-and-recs#246",
    );
  });

  it("reads it from the answer to a post to the pulls endpoint", () => {
    const json = JSON.stringify({
      number: 246,
      html_url: URL_246,
      url: "https://api.github.com/x/pulls/246",
    });
    const command = "gh api repos/lcnunes09/parks-and-recs/pulls -f title=x -f head=a -f base=main";
    expect(pullRequestOpened("PostToolUse", bash(command, { stdout: json }))).toBe(
      "lcnunes09/parks-and-recs#246",
    );
  });

  it("takes the last pull request the command printed", () => {
    const out = `${URL_246}\nhttps://github.com/lcnunes09/parks-and-recs/pull/247\n`;
    expect(pullRequestOpened("PostToolUse", bash("gh pr create", { stdout: out }))).toBe(
      "lcnunes09/parks-and-recs#247",
    );
  });

  it.each([
    ["a command that only prints an address", bash("echo " + URL_246, { stdout: URL_246 })],
    ["reading a pull request", bash("gh api repos/a/b/pulls/12", { stdout: URL_246 })],
    ["listing pull requests", bash("gh api repos/a/b/pulls?state=open", { stdout: URL_246 })],
    ["listing another repository's pull requests", bash("gh api repos/a/b/pulls", { stdout: URL_246 })],
    ["listing with an explicit GET", bash("gh api -X GET repos/a/b/pulls", { stdout: URL_246 })],
    ["listing with a page size only", bash("gh api repos/a/b/pulls --paginate", { stdout: URL_246 })],
    ["a tool that is not the shell", { ...bash("gh pr create", { stdout: URL_246 }), tool_name: "Read" }],
    ["a failed create with no address", bash("gh pr create", { stdout: "", stderr: "failed" })],
    ["an address on another host", bash("gh pr create", { stdout: "https://evil.example/a/b/pull/1" })],
    [
      "an address with a look-alike number",
      bash("gh pr create", { stdout: "https://github.com/a/b/pull/12345678" }),
    ],
    ["no response at all", { ...bash("gh pr create", undefined) }],
  ])("sends nothing for %s", (_name, payload) => {
    expect(pullRequestOpened("PostToolUse", payload)).toBeUndefined();
  });

  it("only looks when a tool has finished", () => {
    expect(pullRequestOpened("PreToolUse", bash("gh pr create", { stdout: URL_246 }))).toBeUndefined();
  });

  it("never throws on odd payloads", () => {
    for (const odd of [null, 4, "x", [], { tool_name: "Bash" }, { tool_name: "Bash", tool_input: 3 }])
      expect(pullRequestOpened("PostToolUse", odd)).toBeUndefined();
  });
});
