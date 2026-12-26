import type { Prompt, Usage } from "@parks-and-recs/core";
import { describe, expect, it, vi } from "vitest";
import { FunDesk, type Writer, type WriterAnswer } from "./fun-desk.ts";
import { MemorySpendLedger } from "./spend-ledger.ts";

const PERSONAS = new Map([
  ["builder", { name: "Leo", title: "Builder" }],
  ["reviewer", { name: "Priya", title: "Reviewer" }],
  ["release-keeper", { name: "Rosa", title: "Release keeper" }],
]);
const NOW = new Date(2026, 11, 5, 10, 0).getTime();
const usage = (input: number, output: number): Usage => ({ input_tokens: input, output_tokens: output });
const answer = (lines: unknown, used = usage(120, 30), complete = true): WriterAnswer => ({
  lines,
  usage: used,
  complete,
});
const THREE = [
  { speaker: "Leo", text: "Best coffee in the park." },
  { speaker: "Priya", text: "You say that every morning." },
  { speaker: "Leo", text: "And I mean it every morning." },
];

function desk(options: { write?: Writer["write"]; ledger?: MemorySpendLedger; star?: string } = {}) {
  let now = NOW;
  const ledger = options.ledger ?? new MemorySpendLedger();
  const write = vi.fn(options.write ?? (() => Promise.resolve(answer(THREE))));
  const fun = new FunDesk({
    writer: { write },
    ledger,
    persona: (id) => PERSONAS.get(id),
    now: () => now,
    star: () => (options.star === undefined ? undefined : { agent: options.star, since: "2026-11-30" }),
  });
  return { fun, ledger, write, later: (ms: number) => (now += ms) };
}
const cafe = (speakers = ["builder", "reviewer"]) => ({
  speakers,
  moods: speakers.map(() => "happy"),
  place: "café",
});

describe("FunDesk banter", () => {
  it("A good answer: returns the lines by agent and records 150 tokens, 75 from each wallet", async () => {
    const { fun, ledger, write } = desk();

    const lines = await fun.banter(cafe());

    expect(lines).toEqual([
      { speaker: "builder", text: "Best coffee in the park." },
      { speaker: "reviewer", text: "You say that every morning." },
      { speaker: "builder", text: "And I mean it every morning." },
    ]);
    const [prompt, maxTokens] = write.mock.calls[0] as [Prompt, number];
    expect(prompt.user).toContain("Leo (Builder), feeling happy");
    expect(maxTokens).toBe(120);
    expect(ledger.spentOn("2026-12-05", "2026-11-30").fun).toEqual(
      new Map([
        ["builder", 75],
        ["reviewer", 75],
      ]),
    );
  });

  it("tells the model the time of day from this computer's clock", async () => {
    const { fun, write } = desk();
    await fun.banter(cafe());
    const [prompt] = write.mock.calls[0] as [Prompt, number];
    expect(prompt.user).toContain("at the café in the morning");
    expect(prompt.user).toContain("Write their small talk");
  });

  it("Late at night: at 10:34 PM the prompt says night", async () => {
    const { fun, write, later } = desk();
    later(new Date(2026, 11, 5, 22, 34).getTime() - NOW);
    await fun.banter(cafe());
    const [prompt] = write.mock.calls[0] as [Prompt, number];
    expect(prompt.user).toContain("at the café at night");
  });

  it("Ping-pong?: an invite is one line from the inviter, charged only to the inviter's wallet", async () => {
    const { fun, ledger, write } = desk({
      write: () => Promise.resolve(answer([{ speaker: "Leo", text: "Priya, fancy a game?" }], usage(90, 10))),
    });

    const lines = await fun.banter({ ...cafe(), place: "game corner", invite: true });

    expect(lines).toEqual([{ speaker: "builder", text: "Priya, fancy a game?" }]);
    const [prompt] = write.mock.calls[0] as [Prompt, number];
    expect(prompt.user).toContain("invites Priya (Reviewer) to join them at the game corner");
    expect(ledger.spentOn("2026-12-05", "2026-11-30").fun).toEqual(new Map([["builder", 100]]));
  });

  it("drops an invite that comes back from the wrong speaker or with more than one line", async () => {
    const { fun } = desk({ write: () => Promise.resolve(answer(THREE)) });
    expect(await fun.banter({ ...cafe(), invite: true })).toBeUndefined();
  });

  it("The call fails: no lines and nothing charged", async () => {
    const { fun, ledger } = desk({ write: () => Promise.reject(new Error("timed out")) });

    expect(await fun.banter(cafe())).toBeUndefined();
    expect(ledger.days("2026-12-05", "2026-12-05")).toEqual([]);
  });

  it("An empty wallet: Priya with 40 tokens left means no call at all", async () => {
    const ledger = new MemorySpendLedger();
    ledger.record([
      { at: "", day: "2026-12-05", purse: "fun", agent: "reviewer", activity: "banter", tokens: 9_960 },
    ]);
    const { fun, write } = desk({ ledger });

    expect(await fun.banter(cafe())).toBeUndefined();
    expect(write).not.toHaveBeenCalled();
  });

  it("keeps a safety margin: a wallet with room only for the bare estimate means no call (real use runs higher)", async () => {
    // Learn the prompt's size from a first call on a fresh desk.
    const probe = desk();
    await probe.fun.banter(cafe());
    const [prompt] = probe.write.mock.calls[0] as [Prompt, number];
    const bare = Math.ceil((prompt.system.length + prompt.user.length) / 3) + 120;
    const secondShare = Math.floor(bare / 2); // the second speaker pays the smaller share

    const ledger = new MemorySpendLedger();
    ledger.record([
      {
        at: "",
        day: "2026-12-05",
        purse: "fun",
        agent: "reviewer",
        activity: "banter",
        tokens: 10_000 - secondShare,
      },
    ]);
    const { fun, write } = desk({ ledger });

    expect(await fun.banter(cafe())).toBeUndefined();
    expect(write).not.toHaveBeenCalled();
  });

  it("makes at most one banter call a minute for the whole office", async () => {
    const { fun, write, later } = desk();

    await fun.banter(cafe());
    later(59_000);
    expect(await fun.banter(cafe())).toBeUndefined();
    later(1_000);
    expect(await fun.banter(cafe())).toHaveLength(3);
    expect(write).toHaveBeenCalledTimes(2);
  });

  it("charges what was used but says nothing when the lines fail the checks or the answer was cut off", async () => {
    const bad = desk({ write: () => Promise.resolve(answer([{ speaker: "Otto", text: "Hi" }, THREE[0]])) });
    expect(await bad.fun.banter(cafe())).toBeUndefined();
    expect(bad.ledger.days("2026-12-05", "2026-12-05")).toEqual([
      { day: "2026-12-05", fun: 150, growth: 0, bonus: 0 },
    ]);

    const cut = desk({ write: () => Promise.resolve(answer(THREE, usage(100, 120), false)) });
    expect(await cut.fun.banter(cafe())).toBeUndefined();
    expect(cut.ledger.days("2026-12-05", "2026-12-05").at(0)?.fun).toBe(220);
  });

  it("asks nothing for agents it does not know or a lone speaker", async () => {
    const { fun, write } = desk();
    expect(await fun.banter(cafe(["builder", "cloud:a1b2"]))).toBeUndefined();
    expect(await fun.banter(cafe(["builder"]))).toBeUndefined();
    expect(write).not.toHaveBeenCalled();
  });

  it("lets the star talk on its bonus once its wallet is spent", async () => {
    const ledger = new MemorySpendLedger();
    ledger.record([
      { at: "", day: "2026-12-05", purse: "fun", agent: "builder", activity: "banter", tokens: 10_000 },
    ]);
    const { fun } = desk({ ledger, star: "builder" });

    expect(await fun.banter(cafe())).toHaveLength(3);
    expect(ledger.spentOn("2026-12-05", "2026-11-30").bonus).toEqual(new Map([["builder", 75]]));
  });
});

describe("FunDesk reflections and the speech", () => {
  it("writes Today's thought from the growth pool", async () => {
    const thought = [{ speaker: "Leo", text: "Two projects, one good day." }];
    const { fun, ledger, write } = desk({ write: () => Promise.resolve(answer(thought, usage(90, 20))) });

    const text = await fun.reflection("builder", {
      turns: 12,
      tools: ["Edit"],
      projects: ["a", "b"],
      minutesWorked: 90,
    });

    expect(text).toBe("Two projects, one good day.");
    expect((write.mock.calls[0] as [Prompt, number])[1]).toBe(200);
    expect(ledger.spentOn("2026-12-05", "2026-11-30").growth).toBe(110);
  });

  it("holds room for a call in flight, so two at once cannot both take the last of the pool", async () => {
    const ledger = new MemorySpendLedger();
    ledger.record([
      { at: "", day: "2026-12-05", purse: "growth", agent: null, activity: "reflection", tokens: 4_500 },
    ]);
    let finish: (a: WriterAnswer) => void = () => undefined;
    const { fun, write } = desk({
      ledger,
      write: () => new Promise<WriterAnswer>((resolve) => (finish = resolve)),
    });
    const day = { turns: 1, tools: [], projects: [], minutesWorked: 5 };

    const first = fun.reflection("builder", day);
    expect(await fun.reflection("reviewer", day)).toBeUndefined();
    finish(answer([{ speaker: "Leo", text: "Quiet day." }], usage(50, 10)));
    expect(await first).toBe("Quiet day.");
    expect(write).toHaveBeenCalledTimes(1);
  });

  it("writes the star's thank-you from the growth pool", async () => {
    const { fun, ledger } = desk({
      write: () => Promise.resolve(answer([{ speaker: "Leo", text: "Thank you, team!" }], usage(60, 8))),
    });

    expect(await fun.speech("builder", { workingTurns: 41, days: 4, minutesWorked: 600 })).toBe(
      "Thank you, team!",
    );
    expect(await fun.speech("nobody", { workingTurns: 1, days: 1, minutesWorked: 5 })).toBeUndefined();
    expect(ledger.spentOn("2026-12-05", "2026-11-30").growth).toBe(68);
  });
});

describe("FunDesk with a writer that chooses (local fun)", () => {
  const choosing = (route: "paid" | "local" | "none", free: boolean) => {
    const plan = vi.fn((_paidRoom: boolean) => route);
    const write = vi.fn(() => Promise.resolve({ ...answer(THREE), ...(free ? { free: true } : {}) }));
    const ledger = new MemorySpendLedger();
    const fun = new FunDesk({
      writer: { write, plan },
      ledger,
      persona: (id) => PERSONAS.get(id),
      now: () => NOW,
      star: () => undefined,
    });
    return { fun, write, plan, ledger };
  };

  it("a free answer is marked local and moves no purse", async () => {
    const { fun, ledger } = choosing("local", true);
    const lines = await fun.banter(cafe());
    expect(lines?.map((l) => l.source)).toEqual(["local", "local", "local"]);
    expect(ledger.spentOn("2026-12-05", "2026-11-30")).toEqual({
      fun: new Map(),
      growth: 0,
      bonus: new Map(),
    });
  });

  it("writes locally even when every purse is used up", async () => {
    const { fun, ledger, write, plan } = choosing("local", true);
    ledger.record(
      ["builder", "reviewer"].map((agent) => ({
        at: "2026-12-05T08:00:00.000Z",
        day: "2026-12-05",
        purse: "fun" as const,
        agent,
        activity: "banter" as const,
        tokens: 10_000,
      })),
    );
    expect(await fun.banter(cafe())).toHaveLength(3);
    expect(plan).toHaveBeenCalledWith(false);
    expect(write).toHaveBeenCalledWith(expect.anything(), 120, { paidRoom: false });
  });

  it("route none means nobody speaks and no call is made", async () => {
    const { fun, write } = choosing("none", false);
    expect(await fun.banter(cafe())).toBeUndefined();
    expect(write).not.toHaveBeenCalled();
  });

  it("a paid answer through a choosing writer is charged as always and not marked", async () => {
    const { fun, ledger } = choosing("paid", false);
    const lines = await fun.banter(cafe());
    expect(lines?.every((l) => l.source === undefined)).toBe(true);
    expect(ledger.spentOn("2026-12-05", "2026-11-30").fun.get("builder")).toBe(75);
  });
});
