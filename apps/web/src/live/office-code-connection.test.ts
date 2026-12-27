import { describe, expect, it, vi } from "vitest";
import {
  OfficeConnection,
  parseMessage,
  type ConnectionEvent,
  type SocketHandlers,
} from "./office-connection.ts";

const SNAPSHOT = JSON.stringify({ type: "snapshot", agents: [], team: [] });
const SECRET = "office1-abc-xyz9";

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
  const say = (text: string) => handlers?.onMessage(text);
  return { connection, events, sent, say, open: () => handlers?.onOpen() };
}

describe("the office code over the live window", () => {
  it("hands the code only to whoever pressed Show or Copy, never to the store", async () => {
    const { connection, events, sent, say, open } = live();
    open();
    say(SNAPSHOT);

    const asked = connection.revealCode();
    expect(sent.at(-1)).toBe(JSON.stringify({ type: "code_reveal" }));
    say(JSON.stringify({ type: "code", code: SECRET }));

    expect(await asked).toBe(SECRET);
    expect(JSON.stringify(events)).not.toContain(SECRET);
  });

  it("answers nothing, and sends nothing, before the connection is live", async () => {
    const { connection, sent } = live();
    expect(await connection.revealCode()).toBeNull();
    expect(connection.answerJoin("a", "approve")).toBe(false);
    expect(connection.setJoinApproval(false)).toBe(false);
    expect(connection.makeCode("new")).toBe(false);
    expect(sent).toEqual([]);
  });

  it("gives up on an answer that never comes", async () => {
    vi.useFakeTimers();
    try {
      const { connection, open, say } = live();
      open();
      say(SNAPSHOT);
      const asked = connection.revealCode();
      await vi.advanceTimersByTimeAsync(10_001);
      expect(await asked).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it("sends your answers as the office expects them", () => {
    const { connection, sent, say, open } = live();
    open();
    say(SNAPSHOT);
    connection.answerJoin("abc", "refuse");
    connection.setJoinApproval(false);
    connection.makeCode("change-keys");
    expect(sent.slice(1).map((s) => JSON.parse(s) as unknown)).toEqual([
      { type: "join_answer", id: "abc", answer: "refuse" },
      { type: "join_approval", on: false },
      { type: "code_make", what: "change-keys" },
    ]);
  });

  it("reads the card in a snapshot, a change and a result", () => {
    const view = { state: "ready", approval: true, waiting: [], joined: [] };
    expect(
      parseMessage(JSON.stringify({ type: "snapshot", agents: [], team: [], officeCode: view })),
    ).toMatchObject({
      officeCode: view,
    });
    expect(parseMessage(JSON.stringify({ type: "office_code", officeCode: view }))?.type).toBe("office_code");
    expect(parseMessage(JSON.stringify({ type: "code_result", what: "new", ok: true }))).toEqual({
      type: "code_result",
      what: "new",
      ok: true,
    });
    expect(parseMessage(JSON.stringify({ type: "office_code", officeCode: { state: "x" } }))).toBeUndefined();
  });
});

describe("the Free-time log in the connection", () => {
  const freeTime = {
    log: [{ agent: "sam", label: "Stretching", treatment: "as_written", place: "on the floor", at: 5 }],
    notShownToday: 1,
    requests: [],
    wants: [],
    diary: [],
  };

  it("reads the log in a snapshot and a change, and drops one with the wrong shape", () => {
    expect(parseMessage(JSON.stringify({ type: "snapshot", agents: [], team: [], freeTime }))).toMatchObject({
      freeTime,
    });
    expect(parseMessage(JSON.stringify({ type: "free_time", freeTime }))).toEqual({
      type: "free_time",
      freeTime,
    });
    expect(parseMessage(JSON.stringify({ type: "free_time", freeTime: { log: 3 } }))).toBeUndefined();
    expect(parseMessage(JSON.stringify({ type: "snapshot", agents: [], team: [] }))).not.toHaveProperty(
      "freeTime",
    );
  });
});

describe("Local fun in the connection", () => {
  const view = {
    on: true,
    mode: "backup",
    choices: false,
    countRequests: false,
    chip: "ready",
    today: 3,
    cap: 300,
    model: "qwen3:14b",
  };

  it("reads the card in a snapshot and a change, and drops one with the wrong shape", () => {
    expect(
      parseMessage(JSON.stringify({ type: "snapshot", agents: [], team: [], localFun: view })),
    ).toMatchObject({ localFun: view });
    expect(parseMessage(JSON.stringify({ type: "local_fun", localFun: view }))).toEqual({
      type: "local_fun",
      localFun: view,
    });
    expect(parseMessage(JSON.stringify({ type: "local_fun", localFun: { chip: "red" } }))).toBeUndefined();
    expect(parseMessage(JSON.stringify({ type: "local_fun_failed" }))).toEqual({ type: "local_fun_failed" });
  });

  it("sends the switches and Check as the office expects them, only on a live connection", () => {
    const { connection, sent, say, open } = live();
    expect(connection.changeLocalFun({ on: true })).toBe(false);
    open();
    say(SNAPSHOT);
    expect(connection.changeLocalFun({ on: true })).toBe(true);
    connection.changeLocalFun({ mode: "replace" });
    connection.checkLocalFun();
    expect(sent.slice(1).map((s) => JSON.parse(s) as unknown)).toEqual([
      { type: "local_fun_change", change: { on: true } },
      { type: "local_fun_change", change: { mode: "replace" } },
      { type: "local_fun_check" },
    ]);
  });
});

describe("answering requests and clearing a diary", () => {
  it("sends the owner's answer and the confirmed clear as the office expects them, only on a live connection", () => {
    const { connection, sent, say, open } = live();
    expect(connection.answerRequest("r1", "accept")).toBe(false);
    expect(connection.clearDiary("leo")).toBe(false);
    open();
    say(SNAPSHOT);
    expect(connection.answerRequest("r1", "snooze")).toBe(true);
    expect(connection.clearDiary("leo")).toBe(true);
    expect(sent.slice(1).map((m) => JSON.parse(m) as unknown)).toEqual([
      { type: "request_action", id: "r1", action: "snooze" },
      { type: "diary_clear", agent: "leo" },
    ]);
  });
});
