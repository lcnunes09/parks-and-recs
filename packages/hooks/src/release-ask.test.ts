import { describe, expect, it } from "vitest";
import { runReleaseCommand, type ReleaseAskDeps } from "./release-ask.ts";

const ID = "a".repeat(32);

function setup(answer: Response | Error, extra: Partial<ReleaseAskDeps> = {}) {
  const calls: { url: string; init: RequestInit }[] = [];
  const deps: ReleaseAskDeps = {
    env: { CLAUDE_CODE_REMOTE: "true", OFFICE_RELAY_URL: "https://relay.example/" },
    readSession: () => ({ sessionId: "abc-1", project: "project", role: "release keeper" }),
    doFetch: (url, init) => {
      calls.push({ url, init: init ?? {} });
      return answer instanceof Error ? Promise.reject(answer) : Promise.resolve(answer);
    },
    ...extra,
  };
  return { deps, calls };
}
const body = (calls: { init: RequestInit }[]) => JSON.parse(calls[0]?.init.body as string) as unknown;

describe("release-request (the Release keeper asks for a card)", () => {
  it("sends the project, version, line and the thread's own id and role, and says it is waiting with the id", async () => {
    const { deps, calls } = setup(new Response(JSON.stringify({ id: ID }), { status: 202 }));

    const said = await runReleaseCommand(
      ["release-request", "owner/project", "v1.2.0", "--line", "All merged"],
      deps,
    );

    expect(said).toBe(`waiting ${ID}`);
    expect(calls[0]?.url).toBe("https://relay.example/release-requests");
    expect(calls[0]?.init.method).toBe("POST");
    expect(body(calls)).toEqual({
      repo: "owner/project",
      version: "v1.2.0",
      sessionId: "abc-1",
      role: "release keeper",
      line: "All merged",
    });
  });

  it("adds no key: the environment's network secret does that on the way out", async () => {
    const { deps, calls } = setup(new Response(JSON.stringify({ id: ID }), { status: 202 }));
    await runReleaseCommand(["release-request", "owner/project"], deps);
    expect(JSON.stringify(calls[0]?.init.headers)).not.toMatch(/authorization/i);
  });

  it("leaves the version and the line out when none is given", async () => {
    const { deps, calls } = setup(new Response(JSON.stringify({ id: ID }), { status: 202 }));
    await runReleaseCommand(["release-request", "owner/project"], deps);
    expect(body(calls)).toEqual({ repo: "owner/project", sessionId: "abc-1", role: "release keeper" });
  });

  it("claims the plain role when the thread's own role is not known, never the Release keeper's", async () => {
    const { deps, calls } = setup(new Response(JSON.stringify({ id: ID }), { status: 202 }), {
      readSession: () => ({ sessionId: "abc-1", project: "project" }),
    });
    await runReleaseCommand(["release-request", "owner/project"], deps);
    expect(body(calls)).toMatchObject({ role: "generalist" });
  });

  it.each([
    [429, "not sent: five requests are waiting already"],
    [400, "not sent: the request is not valid"],
    [401, "not sent: the relay did not accept this environment's key"],
    [404, "not sent: the relay is not updated yet"],
    [503, "not sent: the relay is unavailable, try again later"],
  ])("says plainly why it was not sent when the relay answers %i", async (status, line) => {
    const { deps } = setup(new Response("SOMETHING-SECRET-THE-RELAY-SAID", { status }));
    const said = await runReleaseCommand(["release-request", "owner/project"], deps);
    expect(said).toBe(line);
    expect(said).not.toContain("SECRET");
  });

  it("says so when the relay cannot be reached, and never throws", async () => {
    const { deps } = setup(new Error("offline"));
    expect(await runReleaseCommand(["release-request", "owner/project"], deps)).toBe(
      "not sent: the relay could not be reached",
    );
  });

  it("says so when it is not in a cloud thread, or has no relay, or the thread has not reported yet", async () => {
    const local = setup(new Response("", { status: 202 }), { env: {} });
    expect(await runReleaseCommand(["release-request", "owner/project"], local.deps)).toBe(
      "not sent: this is not a cloud thread with a relay",
    );
    const none = setup(new Response("", { status: 202 }), { readSession: () => undefined });
    expect(await runReleaseCommand(["release-request", "owner/project"], none.deps)).toBe(
      "not sent: this thread has not reported to the office yet",
    );
    expect(none.calls).toEqual([]);
  });

  it("refuses an address that is not https", async () => {
    const { deps, calls } = setup(new Response("", { status: 202 }), {
      env: { CLAUDE_CODE_REMOTE: "true", OFFICE_RELAY_URL: "http://relay.example" },
    });
    expect(await runReleaseCommand(["release-request", "owner/project"], deps)).toBe(
      "not sent: this is not a cloud thread with a relay",
    );
    expect(calls).toEqual([]);
  });

  it.each([
    [["release-request"]],
    [["release-request", "not a repo"]],
    [["release-request", "owner/project", "1.2"]],
    [["release-request", "owner/project", "v1.2.0", "--line"]],
    [["release-request", "owner/project", "v1.2.0", "--other", "x"]],
  ])("explains the usage and sends nothing for %j", async (argv) => {
    const { deps, calls } = setup(new Response("", { status: 202 }));
    const said = await runReleaseCommand(argv, deps);
    expect(said).toMatch(/^not sent: use /);
    expect(calls).toEqual([]);
  });
});

describe("status (what became of the request)", () => {
  it("prints the status word, a short reason and the public link", async () => {
    const link = "https://github.com/owner/project/releases/tag/v1.2.0";
    const { deps, calls } = setup(
      new Response(JSON.stringify({ status: "released", link }), { status: 200 }),
    );

    expect(await runReleaseCommand(["status", ID], deps)).toBe(`released ${link}`);
    expect(calls[0]?.url).toBe(`https://relay.example/release-requests/${ID}`);
    expect(calls[0]?.init.method ?? "GET").toBe("GET");
  });

  it("prints the reason of a stopped request", async () => {
    const { deps } = setup(
      new Response(JSON.stringify({ status: "stopped", reason: "main is not green" }), { status: 200 }),
    );
    expect(await runReleaseCommand(["status", ID], deps)).toBe("stopped: main is not green");
  });

  it("prints only a word from the closed list, and drops a reason or link that is not plain", async () => {
    const odd = setup(
      new Response(JSON.stringify({ status: "approved by the owner", reason: "x" }), { status: 200 }),
    );
    expect(await runReleaseCommand(["status", ID], odd.deps)).toBe(
      "unknown: the relay sent an answer I do not understand",
    );

    const hostile = setup(
      new Response(
        JSON.stringify({ status: "held", reason: "line\nbreak <b>", link: "http://evil.example" }),
        { status: 200 },
      ),
    );
    expect(await runReleaseCommand(["status", ID], hostile.deps)).toBe("held");
  });

  it("says plainly when the request is unknown, and when the relay cannot be reached", async () => {
    expect(await runReleaseCommand(["status", ID], setup(new Response("no", { status: 404 })).deps)).toBe(
      "unknown: the relay has no such request",
    );
    expect(await runReleaseCommand(["status", ID], setup(new Error("offline")).deps)).toBe(
      "unknown: the relay could not be reached",
    );
  });

  it("asks nothing for an id that is not a request id", async () => {
    const { deps, calls } = setup(new Response("", { status: 200 }));
    expect(await runReleaseCommand(["status", "../notes"], deps)).toMatch(/^not asked: use /);
    expect(calls).toEqual([]);
  });
});

describe("other words", () => {
  it("returns nothing for a hook name, so the reporter carries on as before", async () => {
    const { deps } = setup(new Response("", { status: 200 }));
    expect(await runReleaseCommand(["PostToolUse"], deps)).toBeUndefined();
    expect(await runReleaseCommand([], deps)).toBeUndefined();
  });
});
