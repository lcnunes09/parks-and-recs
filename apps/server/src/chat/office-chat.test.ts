import { afterEach, describe, expect, it } from "vitest";
import { START_CEO, startPets, type ChatLine, type LifeView, type Move } from "@parks-and-recs/core";
import { InProcessEventBus } from "../bus/in-process-event-bus.ts";
import type { OfficeMessage } from "../bus/office-messages.ts";
import { testTeam } from "../test-support/live-office.ts";
import { SqliteChatBook } from "./sqlite-chat-book.ts";
import { startOfficeChat, type OfficeChat } from "./office-chat.ts";

const TEN_AM = new Date(2026, 11, 7, 10, 0, 0).getTime();
// The roster's people, with names, as the office knows them.
const team = testTeam.map((member) => ({ ...member, name: member.agentId === "builder" ? "Leo" : "Iris" }));

const open: { chat: OfficeChat; book: SqliteChatBook }[] = [];
afterEach(() => {
  for (const { chat, book } of open.splice(0)) {
    chat.stop();
    book.close();
  }
});

function office(book = SqliteChatBook.open(":memory:"), start = TEN_AM) {
  const bus = new InProcessEventBus<OfficeMessage>();
  let now = start;
  const told: ChatLine[] = [];
  bus.subscribe((message) => {
    if (message.kind === "chat_said") told.push(message.line);
  });
  const chat = startOfficeChat({
    book,
    bus,
    team,
    agents: [{ agentId: "builder", state: "idle" }],
    now: () => now,
  });
  open.push({ chat, book });
  return {
    chat,
    bus,
    book,
    told,
    at: (ms: number) => {
      now = ms;
    },
  };
}

const VIEW: LifeView = { tick: 0, wings: 0, agents: [], pets: startPets(), ceo: START_CEO, speaking: [] };
const lived = (at: number, moves: readonly Move[]): OfficeMessage => ({
  kind: "life_lived",
  life: { ...VIEW, tick: at / 1000 },
  at,
  moves,
  said: [],
});

describe("startOfficeChat", () => {
  it("says what an agent starts doing, by name, and tells every window", () => {
    const { chat, bus, told } = office();
    bus.publish({
      kind: "agent_changed",
      agent: { agentId: "builder", state: "thinking", project: "parks" },
    });

    const line = { at: TEN_AM, from: "builder", text: "Thinking", kind: "work", project: "parks" };
    expect(chat.newest()).toEqual([line]);
    expect(told).toEqual([line]);
  });

  it("names the helper in a hand-off", () => {
    const { chat, bus } = office();
    bus.publish({
      kind: "agent_changed",
      agent: { agentId: "reviewer", state: "thinking", helperOf: "builder" },
    });

    expect(chat.newest().at(0)?.text).toBe("Over to you, Iris");
  });

  it("leaves out an echo: the same words from the same agent within ten minutes", () => {
    const { chat, bus, at } = office();
    bus.publish({ kind: "agent_changed", agent: { agentId: "builder", state: "thinking" } });
    bus.publish({ kind: "agent_changed", agent: { agentId: "builder", state: "idle" } });
    at(TEN_AM + 60_000);
    bus.publish({ kind: "agent_changed", agent: { agentId: "builder", state: "thinking" } });

    expect(chat.newest()).toHaveLength(1);
  });

  it("says where people went in their free time, at 0 tokens", () => {
    const { chat, bus } = office();
    bus.publish(lived(TEN_AM + 5_000, [{ kind: "went", agent: "builder", spot: "cafe" }]));

    expect(chat.newest()).toEqual([
      { at: TEN_AM + 5_000, from: "builder", text: "Leo went to the café", kind: "life" },
    ]);
  });

  it("keeps what was said at a meeting together, with where it was, marked fun tokens", () => {
    const { chat, bus } = office();
    bus.publish({
      ...lived(TEN_AM + 6_000, []),
      said: [{ speaker: "builder", text: "Coffee?", fun: true, spot: "cafe", conversation: "cafe-1" }],
    } as OfficeMessage);

    expect(chat.newest()).toEqual([
      {
        at: TEN_AM + 6_000,
        from: "builder",
        text: "Coffee?",
        kind: "social",
        conversation: "cafe-1",
        place: "the café",
        fun: true,
      },
    ]);
  });

  it("keeps an invite the model wrote, from the inviter to the invited", () => {
    const { chat, bus } = office();
    const line: ChatLine = {
      at: TEN_AM,
      from: "builder",
      to: "reviewer",
      text: "Join me?",
      kind: "social",
      fun: true,
    };
    bus.publish({ kind: "invite_said", line });

    expect(chat.newest()).toEqual([line]);
  });

  it("keeps the evening thoughts, marked as fun tokens", () => {
    const { chat, bus } = office();
    bus.publish({ kind: "office_said", line: { from: "reviewer", text: "Good day.", kind: "growth" } });

    expect(chat.newest()).toEqual([
      { at: TEN_AM, from: "reviewer", text: "Good day.", kind: "social", fun: true },
    ]);
  });

  it("keeps the office's calm notice as a plain life line, not marked as fun tokens", () => {
    const { chat, bus } = office();
    const text = "No Agent of the Week: one teammate did nearly all the work.";
    bus.publish({ kind: "office_said", line: { from: "Office", text, kind: "notice" } });

    expect(chat.newest()).toEqual([{ at: TEN_AM, from: "Office", text, kind: "life" }]);
  });

  it("A reload keeps the chat: a restarted office shows today's lines again, the newest 100", () => {
    const book = SqliteChatBook.open(":memory:");
    const first = office(book);
    for (let i = 0; i < 120; i += 1) {
      first.at(TEN_AM + i * 1_000);
      first.bus.publish({
        kind: "office_said",
        line: { from: "builder", text: `Thought ${String(i)}`, kind: "growth" },
      });
    }
    first.chat.stop();

    const again = office(book, TEN_AM + 200_000);

    expect(again.chat.newest()).toHaveLength(100);
    expect(again.chat.newest().at(0)?.text).toBe("Thought 20");
    expect(again.chat.newest().at(-1)?.text).toBe("Thought 119");
  });

  it("starts each day with an empty chat", () => {
    const book = SqliteChatBook.open(":memory:");
    book.add({ at: TEN_AM - 86_400_000, from: "builder", text: "Yesterday", kind: "work" });
    const { chat, bus, at } = office(book);
    expect(chat.newest()).toEqual([]);

    bus.publish({ kind: "agent_changed", agent: { agentId: "builder", state: "thinking" } });
    at(TEN_AM + 86_400_000);
    bus.publish({ kind: "agent_changed", agent: { agentId: "builder", state: "idle" } });
    bus.publish({
      kind: "agent_changed",
      agent: { agentId: "builder", state: "calling_tool", tool: "Read" },
    });

    expect(chat.newest().map((line) => line.at)).toEqual([TEN_AM + 86_400_000]);
  });

  it("stops listening once stopped", () => {
    const { chat, bus } = office();
    chat.stop();
    bus.publish({ kind: "agent_changed", agent: { agentId: "builder", state: "thinking" } });

    expect(chat.newest()).toEqual([]);
  });
});
