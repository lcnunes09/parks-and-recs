import { describe, expect, it } from "vitest";
import { FREE_TIME } from "./config.ts";
import { actOnRequest, fileRequest, requestLine, tickRequests, type Request } from "./requests.ts";

const h = (n: number) => n * 3_600_000;
const DAY0 = new Date(2026, 11, 26, 9, 0, 0).getTime();
let counter = 0;
const id = () => `r${String(++counter)}`;
const idOf = (list: readonly Request[]): string => {
  const first = list[0];
  if (!first) throw new Error("no request");
  return first.id;
};
const file = (list: readonly Request[], agent: string, text: string, now = DAY0) =>
  fileRequest(list, { agent, text }, now, id);

describe("fileRequest", () => {
  it("files a request as open with the agent's words", () => {
    const { requests, filed } = file([], "sam", "I want to see a real beach");
    expect(filed).toBe(true);
    expect(requests[0]).toMatchObject({ agent: "sam", text: "I want to see a real beach", state: "open" });
  });

  it("limits to three per agent per day", () => {
    let list: readonly Request[] = [];
    for (const text of ["see a real beach", "read a file", "buy a plant", "open a page"])
      list = file(list, "sam", `I want to ${text}`).requests;
    expect(list).toHaveLength(FREE_TIME.requestsPerAgentPerDay);
    expect(file([], "sam", "x").filed).toBe(true);
  });

  it("another day starts a new count", () => {
    let list: readonly Request[] = [];
    for (const text of ["a", "b", "c"]) list = file(list, "sam", `I want to read file ${text}`).requests;
    expect(file(list, "sam", "I want to read file d", DAY0 + h(24)).filed).toBe(true);
  });

  it("does not file the same thing while it is open or snoozed", () => {
    const first = file([], "sam", "I want to see a real beach").requests;
    expect(file(first, "sam", "i want to see a real beach!").filed).toBe(false);
  });

  it("does not ask again that day after a decline", () => {
    let list = file([], "sam", "I want to see a real beach").requests;
    list = actOnRequest(list, idOf(list), "decline", DAY0);
    expect(file(list, "sam", "I want to see a real beach", DAY0 + h(2)).filed).toBe(false);
    expect(file(list, "sam", "I want to see a real beach", DAY0 + h(30)).filed).toBe(true);
  });
});

describe("actOnRequest", () => {
  const open = () => file([], "sam", "I want to see a real beach").requests;

  it("accept, decline and snooze change only the state", () => {
    for (const [action, state] of [
      ["accept", "accepted"],
      ["decline", "declined"],
      ["snooze", "snoozed"],
    ] as const) {
      const list = open();
      const [after] = actOnRequest(list, idOf(list), action, DAY0);
      expect(after).toMatchObject({ state, agent: "sam", text: "I want to see a real beach" });
    }
  });

  it("snooze comes back open the next day, once", () => {
    let list = open();
    const rid = idOf(list);
    list = actOnRequest(list, rid, "snooze", DAY0);
    expect(tickRequests(list, DAY0 + h(23))[0]?.state).toBe("snoozed");
    list = tickRequests(list, DAY0 + h(25));
    expect(list[0]?.state).toBe("open");
    list = actOnRequest(list, rid, "snooze", DAY0 + h(26));
    expect(list[0]?.state).toBe("open");
  });

  it("an answered request cannot be answered again", () => {
    let list = open();
    list = actOnRequest(list, idOf(list), "accept", DAY0);
    expect(actOnRequest(list, idOf(list), "decline", DAY0)[0]?.state).toBe("accepted");
  });

  it("an unknown id changes nothing", () => {
    const list = open();
    expect(actOnRequest(list, "nope", "accept", DAY0)).toEqual(list);
  });
});

describe("tickRequests", () => {
  it("expires after seven days and never does anything else", () => {
    const list = file([], "sam", "I want to see a real beach").requests;
    expect(tickRequests(list, DAY0 + FREE_TIME.requestExpiryMs - 1)[0]?.state).toBe("open");
    expect(tickRequests(list, DAY0 + FREE_TIME.requestExpiryMs + 1)[0]?.state).toBe("expired");
  });
});

describe("requestLine", () => {
  it("is a fixed written line for each answer, no model", () => {
    expect(requestLine("accepted")).toMatch(/\S/);
    expect(requestLine("declined")).toMatch(/\S/);
    expect(requestLine("snoozed")).toMatch(/\S/);
    expect(requestLine("open")).toBeUndefined();
  });
});

describe("expiry after a snooze", () => {
  it("a returned snooze gets a fresh seven days, so it is seen before it expires", () => {
    let list = fileRequest([], { agent: "sam", text: "I want to see a real beach" }, DAY0, id).requests;
    list = actOnRequest(list, idOf(list), "snooze", DAY0 + h(24 * 6.5));
    list = tickRequests(list, DAY0 + h(24 * 7.6));
    expect(list[0]?.state).toBe("open");
    list = tickRequests(list, DAY0 + h(24 * 7.7));
    expect(list[0]?.state).toBe("open");
    list = tickRequests(list, DAY0 + h(24 * 7.6) + FREE_TIME.requestExpiryMs + 1);
    expect(list[0]?.state).toBe("expired");
  });
});
