import { describe, expect, it, vi } from "vitest";
import { parseArgs, runIntroduce } from "./introduce-cli.ts";

const TOKEN = "office-secret-token-value-1234567890";

describe("parseArgs", () => {
  it("builds an introduction object from CLI flags", () => {
    const parsed = parseArgs([
      "--id",
      "playtester",
      "--name",
      "Playtester",
      "--title",
      "Game QA helper",
      "--role",
      "Plays builds and logs bugs",
      "--runs-on",
      "local",
      "--model",
      "claude-sonnet-4-6",
      "--project",
      "sonctka-plays",
      "--area",
      "Testing",
      "--schedule-words",
      "When you run it",
      "--sign-off",
      "merge-to-main",
      "--sign-off",
      "delete-data",
    ]);

    expect(parsed).toEqual({
      kind: "inline",
      payload: {
        agentId: "playtester",
        name: "Playtester",
        title: "Game QA helper",
        role: "Plays builds and logs bugs",
        runsOn: "local",
        model: "claude-sonnet-4-6",
        project: "sonctka-plays",
        area: "Testing",
        scheduleWords: "When you run it",
        signOff: ["merge-to-main", "delete-data"],
      },
    });
  });

  it("supports --json <file|->", () => {
    expect(parseArgs(["--json", "agent.json"])).toEqual({ kind: "json", path: "agent.json" });
    expect(parseArgs(["--json", "-"])).toEqual({ kind: "json", path: "-" });
  });
});

describe("runIntroduce", () => {
  const validArgs = [
    "--id",
    "playtester",
    "--name",
    "Playtester",
    "--title",
    "Game QA helper",
    "--runs-on",
    "local",
    "--model",
    "claude-sonnet-4-6",
    "--project",
    "sonctka-plays",
  ];

  it("reads OFFICE_TOKEN from office.env, posts to 127.0.0.1:4317/hires, and never logs the token", async () => {
    const out: string[] = [];
    const err: string[] = [];
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(JSON.stringify({ status: "accepted" }), {
        status: 202,
        headers: { "content-type": "application/json" },
      }),
    );

    const code = await runIntroduce(validArgs, {
      env: {},
      homeDir: "/home/owner",
      readFile: () => `OFFICE_TOKEN=${TOKEN}\n`,
      fetch: fetchMock,
      stdout: (line) => out.push(line),
      stderr: (line) => err.push(line),
    });

    expect(code).toBe(0);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const call = fetchMock.mock.calls[0];
    expect(call).toBeDefined();
    const [url, init] = call ?? ["", undefined];
    expect(url).toBe("http://127.0.0.1:4317/hires");
    expect(init?.method).toBe("POST");
    expect((init?.headers as Record<string, string>).authorization).toBe(`Bearer ${TOKEN}`);
    expect(out.join("\n")).toContain("playtester");
    expect(out.join("\n")).not.toContain(TOKEN);
    expect(err).toEqual([]);
  });

  it("refuses non-loopback OFFICE_HOST without calling fetch or logging OFFICE_TOKEN", async () => {
    const err: string[] = [];
    const fetchMock = vi.fn<typeof fetch>();

    const code = await runIntroduce(validArgs, {
      env: { OFFICE_HOST: "evil.example" },
      homeDir: "/home/owner",
      readFile: () => `OFFICE_TOKEN=${TOKEN}\n`,
      fetch: fetchMock,
      stdout: () => undefined,
      stderr: (line) => err.push(line),
    });

    expect(code).toBe(1);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(err.join("\n")).toContain("loopback");
    expect(err.join("\n")).not.toContain(TOKEN);
  });

  it("uses OFFICE_PORT and rejects invalid payloads before calling fetch", async () => {
    const err: string[] = [];
    const fetchMock = vi.fn<typeof fetch>();

    const code = await runIntroduce(["--id", "Bad ID", "--runs-on", "local"], {
      env: { OFFICE_PORT: "4500" },
      homeDir: "/home/owner",
      readFile: () => `OFFICE_TOKEN=${TOKEN}\n`,
      fetch: fetchMock,
      stdout: () => undefined,
      stderr: (line) => err.push(line),
    });

    expect(code).toBe(1);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(err.join("\n")).toContain("agentId is not valid");
  });

  it.each([
    [400, { errors: ["name is not valid"] }, "name is not valid"],
    [409, { error: "this agent is already known" }, "already known"],
    [429, { error: "too many waiting introductions" }, "too many waiting"],
  ])("handles HTTP %i cleanly without logging OFFICE_TOKEN", async (status, body, expected) => {
    const err: string[] = [];
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(JSON.stringify(body), {
        status,
        headers: { "content-type": "application/json" },
      }),
    );

    const code = await runIntroduce(validArgs, {
      env: {},
      homeDir: "/home/owner",
      readFile: () => `OFFICE_TOKEN=${TOKEN}\n`,
      fetch: fetchMock,
      stdout: () => undefined,
      stderr: (line) => err.push(line),
    });

    expect(code).toBe(1);
    expect(err.join("\n").toLowerCase()).toContain(expected);
    expect(err.join("\n")).not.toContain(TOKEN);
  });
});
