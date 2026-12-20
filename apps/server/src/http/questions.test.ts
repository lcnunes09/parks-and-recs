import { afterEach, describe, expect, it } from "vitest";
import { seatTeam, teamFrom } from "@parks-and-recs/core";
import { InProcessEventBus } from "../bus/in-process-event-bus.ts";
import type { OfficeMessage } from "../bus/office-messages.ts";
import { SqliteEventLog } from "../event-log/sqlite-event-log.ts";
import { OfficeProjection } from "../projection/office-projection.ts";
import { QuestionDesk } from "../questions/question-desk.ts";
import { recordActivity } from "../record-activity.ts";
import { makeEvent, manualClock, testRoster } from "../test-support/events.ts";
import { freePort } from "../test-support/net.ts";
import { buildOfficeApp, type AnswerLogLine, type OfficeApp, type RequestLogLine } from "./office-app.ts";
import { parseAnswer } from "./live-window.ts";

const TOKEN = "test-token-that-is-long-enough-0123456789";
const apps: OfficeApp[] = [];

async function setup({ answers = true } = {}) {
  const port = await freePort();
  const log = SqliteEventLog.open(":memory:");
  const bus = new InProcessEventBus<OfficeMessage>();
  const clock = manualClock();
  const projection = new OfficeProjection({ log, bus, clock, roster: testRoster });
  projection.start();
  let next = 0;
  const questions = new QuestionDesk({ newId: () => `q${String(++next)}`, now: () => clock.now().getTime() });
  const logged: (RequestLogLine | AnswerLogLine)[] = [];
  const app = buildOfficeApp({
    port,
    token: TOKEN,
    eventLog: log,
    record: recordActivity({ log, bus, clock }),
    projection,
    bus,
    writeLog: (line) => logged.push(line),
    writeAnswer: (line) => logged.push(line),
    team: seatTeam(
      teamFrom(testRoster.agents(), () => undefined),
      new Map(),
    ).team,
    liveAuthTimeoutMs: 200,
    answerWaitMs: 30,
    ...(answers ? { questions } : {}),
  });
  apps.push(app);
  await app.listen({ host: "127.0.0.1", port });
  return { app, port, questions, logged, log };
}

afterEach(async () => {
  for (const app of apps.splice(0)) await app.close();
});

const ask = { agentId: "builder", sessionId: "session-1", tool: "Bash", preview: "npm test" };
const headers = (port: number, token = TOKEN) => ({
  host: `127.0.0.1:${port}`,
  authorization: `Bearer ${token}`,
});

async function openWindow(port: number) {
  const socket = new WebSocket(`ws://127.0.0.1:${port}/live`);
  const received: Record<string, unknown>[] = [];
  socket.addEventListener("message", (event) => {
    received.push(JSON.parse(String(event.data)) as Record<string, unknown>);
  });
  await new Promise((resolve) => {
    socket.addEventListener("open", resolve, { once: true });
  });
  return { socket, received };
}

async function eventually(check: () => void, timeoutMs = 1_000): Promise<void> {
  const started = Date.now();
  for (;;) {
    try {
      check();
      return;
    } catch (error) {
      if (Date.now() - started > timeoutMs) throw error;
      await new Promise((resolve) => setTimeout(resolve, 5));
    }
  }
}

describe("questions from the waiting hook", () => {
  it("opens a question with the key, and refuses one without it or that is not a question", async () => {
    const { app, port } = await setup();

    const opened = await app.inject({
      method: "POST",
      url: "/questions",
      headers: headers(port),
      payload: ask,
    });
    expect(opened.statusCode).toBe(201);
    expect(opened.json()).toEqual({ id: "q1" });

    const noKey = await app.inject({
      method: "POST",
      url: "/questions",
      headers: headers(port, "wrong"),
      payload: ask,
    });
    expect(noKey.statusCode).toBe(401);
    const bad = await app.inject({
      method: "POST",
      url: "/questions",
      headers: headers(port),
      payload: { ...ask, x: 1 },
    });
    expect(bad.statusCode).toBe(400);
  });

  it("Switched off: without the setting the office takes no questions", async () => {
    const { app, port } = await setup({ answers: false });
    const response = await app.inject({
      method: "POST",
      url: "/questions",
      headers: headers(port),
      payload: ask,
    });
    expect(response.statusCode).toBe(404);
  });

  it("answers the hook's wait: still open, then the answer, then closed", async () => {
    const { app, port, questions } = await setup();
    await app.inject({ method: "POST", url: "/questions", headers: headers(port), payload: ask });
    const wait = () => app.inject({ method: "GET", url: "/questions/q1/answer", headers: headers(port) });

    expect((await wait()).statusCode).toBe(204);
    questions.answer("q1", "allow");
    const answered = await wait();
    expect(answered.statusCode).toBe(200);
    expect(answered.json()).toEqual({ behavior: "allow" });
    expect((await wait()).statusCode).toBe(410);

    const noKey = await app.inject({
      method: "GET",
      url: "/questions/q1/answer",
      headers: headers(port, "x"),
    });
    expect(noKey.statusCode).toBe(401);
  });

  it("closes the question when a later note shows you answered in Claude Code", async () => {
    const { app, port, questions } = await setup();
    await app.inject({ method: "POST", url: "/questions", headers: headers(port), payload: ask });

    await app.inject({
      method: "POST",
      url: "/events",
      headers: headers(port),
      payload: makeEvent("tool_finished", { agentId: "builder", sessionId: "session-1" }),
    });

    expect(questions.questions()).toEqual([]);
  });
});

describe("answers from an office window", () => {
  it("shows open questions to a window with the key, takes its answer once, and logs only who and which answer", async () => {
    const { app, port, logged, log } = await setup();
    await app.inject({ method: "POST", url: "/questions", headers: headers(port), payload: ask });
    const { socket, received } = await openWindow(port);
    socket.send(TOKEN);
    await eventually(() => {
      expect(received[0]).toMatchObject({
        type: "snapshot",
        questions: [{ id: "q1", ...{ agentId: "builder", tool: "Bash", preview: "npm test" } }],
      });
    });

    socket.send(JSON.stringify({ type: "answer", id: "q1", behavior: "allow" }));

    await eventually(() => {
      expect(received.at(-1)).toEqual({ type: "questions", questions: [] });
    });
    const answered = await app.inject({ method: "GET", url: "/questions/q1/answer", headers: headers(port) });
    expect(answered.json()).toEqual({ behavior: "allow" });
    expect(logged).toEqual([{ answered: "allow", agentId: "builder" }]);

    // After the answer: the command's text is in neither the history nor the log.
    expect(JSON.stringify(logged)).not.toContain("npm test");
    expect(JSON.stringify([...log.replay()])).not.toContain("npm test");
    socket.close();
  });

  it("ignores a stale or forged answer", async () => {
    const { app, port, questions, logged } = await setup();
    await app.inject({ method: "POST", url: "/questions", headers: headers(port), payload: ask });
    const { socket, received } = await openWindow(port);
    socket.send(TOKEN);
    await eventually(() => {
      expect(received).toHaveLength(1);
    });

    socket.send(JSON.stringify({ type: "answer", id: "q-made-up", behavior: "allow" }));
    socket.send("not json");
    socket.send(JSON.stringify({ type: "answer", id: "q1", behavior: "maybe" }));
    await new Promise((resolve) => setTimeout(resolve, 50));

    expect(questions.questions()).toHaveLength(1);
    expect(logged).toEqual([]);
    socket.close();
  });

  it("never lets a window without the key answer", async () => {
    const { app, port, questions } = await setup();
    await app.inject({ method: "POST", url: "/questions", headers: headers(port), payload: ask });
    const { socket } = await openWindow(port);

    socket.send(JSON.stringify({ type: "answer", id: "q1", behavior: "allow" }));
    await new Promise((resolve) => setTimeout(resolve, 50));

    expect(questions.questions()).toHaveLength(1);
  });

  it("reads only well-formed answers", () => {
    expect(parseAnswer('{"type":"answer","id":"q1","behavior":"deny"}')).toEqual({
      id: "q1",
      behavior: "deny",
    });
    expect(parseAnswer('{"type":"answer","id":"q1","behavior":"allow","allowFor":"thread"}')).toEqual({
      id: "q1",
      behavior: "allow",
      allowFor: "thread",
    });
    expect(parseAnswer('{"type":"answer","id":"q1","behavior":"deny","allowFor":"thread"}')).toBeUndefined();
    expect(
      parseAnswer('{"type":"answer","id":"q1","behavior":"allow","allowFor":"everyone"}'),
    ).toBeUndefined();
    expect(parseAnswer('{"type":"answer","id":"q1","behavior":"allow","always":true}')).toEqual({
      id: "q1",
      behavior: "allow",
    });
    expect(parseAnswer("null")).toBeUndefined();
    expect(parseAnswer('{"type":"answer","id":7,"behavior":"deny"}')).toBeUndefined();
    expect(
      parseAnswer(JSON.stringify({ type: "answer", id: "x".repeat(65), behavior: "deny" })),
    ).toBeUndefined();
  });
});
