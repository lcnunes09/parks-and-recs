import { describe, expect, it } from "vitest";
import {
  OfficeConnection,
  parseMessage,
  type ConnectionEvent,
  type SocketHandlers,
} from "./office-connection.ts";

const SNAPSHOT = JSON.stringify({ type: "snapshot", agents: [], team: [] });
const VIEW = {
  open: [
    {
      id: "r1",
      repo: "o/r",
      version: "v1.0.0",
      sha: "a".repeat(40),
      notes: "x",
      state: "ready",
      checks: [],
      releaseWorkflows: [],
      immutableReleases: false,
      suggested: true,
    },
  ],
  held: [],
  done: [],
  history: [],
  projects: [],
};

function live() {
  const events: ConnectionEvent[] = [];
  const sent: string[] = [];
  let handlers: SocketHandlers | undefined;
  const connection = new OfficeConnection({
    url: "ws://localhost:4317/live",
    keys: { key: () => "k".repeat(40), forget: () => undefined },
    open: (_url, h) => {
      handlers = h;
      return { send: (text) => sent.push(text), close: () => undefined };
    },
    schedule: () => () => undefined,
    random: () => 0,
    onEvent: (e) => events.push(e),
  });
  connection.start();
  return {
    connection,
    events,
    sent,
    say: (t: string) => handlers?.onMessage(t),
    open: () => handlers?.onOpen(),
  };
}

describe("Rosa's releases over the live window", () => {
  it("reads them from the first picture and from a later change", () => {
    const first = parseMessage(JSON.stringify({ type: "snapshot", agents: [], team: [], releases: VIEW }));
    expect(first).toMatchObject({ type: "snapshot", releases: { open: [{ id: "r1" }] } });
    expect(parseMessage(JSON.stringify({ type: "releases", releases: VIEW }))).toMatchObject({
      type: "releases",
      releases: { open: [{ id: "r1" }] },
    });
  });

  it("ignores a releases message that is not the expected shape", () => {
    expect(parseMessage(JSON.stringify({ type: "releases", releases: { open: 3 } }))).toBeUndefined();
  });

  it("sends your press, and nothing before the connection is live", () => {
    const { connection, sent, say, open } = live();
    expect(connection.pressRelease({ action: "release", id: "r1" })).toBe(false);
    expect(sent).toEqual(["k".repeat(40)].slice(0, 0));
    open();
    say(SNAPSHOT);
    expect(connection.pressRelease({ action: "release", id: "r1" })).toBe(true);
    expect(sent.at(-1)).toBe(JSON.stringify({ type: "release", action: "release", id: "r1" }));
    connection.pressRelease({ action: "edit", id: "r1", version: "v2.0.0", notes: "My notes" });
    expect(JSON.parse(sent.at(-1) ?? "{}")).toEqual({
      type: "release",
      action: "edit",
      id: "r1",
      version: "v2.0.0",
      notes: "My notes",
    });
  });

  it("sends a quiet Check again for the install status, as its own press", () => {
    const { connection, sent, say, open } = live();
    open();
    say(SNAPSHOT);
    expect(connection.pressRelease({ action: "check-install", id: "o/r" })).toBe(true);
    expect(JSON.parse(sent.at(-1) ?? "{}")).toEqual({ type: "release", action: "check-install", id: "o/r" });
  });
});
