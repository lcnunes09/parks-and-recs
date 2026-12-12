import { describe, expect, it } from "vitest";
import { cloudOriginFrom } from "./cloud-origin.ts";

describe("where a cloud request came from", () => {
  it("reads the environment's name you set and Claude Code's start code", () => {
    expect(
      cloudOriginFrom({ OFFICE_ENVIRONMENT: "Default", CLAUDE_CODE_ENTRYPOINT: "remote_projects" }),
    ).toEqual({
      cloudEnv: "Default",
      startedFrom: "remote_projects",
    });
  });

  it("reads the cloud thread's id, only when it has the shape of one", () => {
    expect(cloudOriginFrom({ CLAUDE_CODE_REMOTE_SESSION_ID: "cse_01ABCDEFGHJKMNPQRSTVWXYZ12" })).toEqual({
      threadId: "cse_01ABCDEFGHJKMNPQRSTVWXYZ12",
    });
    expect(cloudOriginFrom({ CLAUDE_CODE_REMOTE_SESSION_ID: "../../etc/passwd" })).toEqual({});
    expect(cloudOriginFrom({ CLAUDE_CODE_REMOTE_SESSION_ID: "https://x.example" })).toEqual({});
  });

  it("says a project chat is the chat: a cloud project session that no chat started as a child", () => {
    const chat = { CLAUDE_CODE_REMOTE: "true", CLAUDE_CODE_ENTRYPOINT: "remote_projects" };
    expect(cloudOriginFrom(chat)).toMatchObject({ sessionKind: "chat" });
    expect(cloudOriginFrom({ ...chat, CLAUDE_CODE_CHILD_SESSION: "1" })).not.toHaveProperty("sessionKind");
    expect(cloudOriginFrom({ CLAUDE_CODE_ENTRYPOINT: "remote_projects" })).not.toHaveProperty("sessionKind");
    expect(cloudOriginFrom({ ...chat, CLAUDE_CODE_ENTRYPOINT: "cli" })).not.toHaveProperty("sessionKind");
  });

  it("leaves both out when neither is there", () => {
    expect(cloudOriginFrom({})).toEqual({});
  });

  it.each([
    ["a name with a line break", { OFFICE_ENVIRONMENT: "Default\nx" }],
    ["a name that is too long", { OFFICE_ENVIRONMENT: "e".repeat(25) }],
    ["a link instead of a name", { OFFICE_ENVIRONMENT: "https://x.example" }],
    ["a start code with a space", { CLAUDE_CODE_ENTRYPOINT: "remote projects" }],
    ["a start code that is too long", { CLAUDE_CODE_ENTRYPOINT: "s".repeat(33) }],
  ])("drops %s, so only allow-listed labels leave the session", (_why, env) => {
    expect(cloudOriginFrom(env)).toEqual({});
  });
});
