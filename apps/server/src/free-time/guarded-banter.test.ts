import type { SaidLine } from "@parks-and-recs/core";
import { describe, expect, it } from "vitest";
import { guardedBanter, type ChatGuard } from "./guarded-banter.ts";

const local = (text: string): SaidLine => ({ speaker: "sam", text, source: "local" });
const request = { speakers: ["sam", "iris"], moods: ["fine", "fine"], place: "café" };

function setup(lines: SaidLine[] | undefined, over: Partial<ChatGuard> = {}) {
  const said: string[] = [];
  let asked = 0;
  const guard: ChatGuard = {
    on: () => true,
    chatLeft: () => 4,
    chatSaid: (a, b) => said.push(`${a}-${b}`),
    chatLine: (text) => (text.includes("http") ? undefined : text),
    ...over,
  };
  const banter = guardedBanter(
    {
      banter: () => {
        asked += 1;
        return Promise.resolve(lines);
      },
    },
    guard,
  );
  return { banter, said, asked: () => asked };
}

describe("guardedBanter", () => {
  it("passes everything when free choice is off", async () => {
    const { banter, said } = setup([local("see http://x.com")], { on: () => false });
    expect(await banter.banter(request)).toEqual([local("see http://x.com")]);
    expect(said).toEqual([]);
  });

  it("asks nothing and says nothing once the limits are used up", async () => {
    const { banter, asked } = setup([local("hi")], { chatLeft: () => 0 });
    expect(await banter.banter(request)).toBeUndefined();
    expect(asked()).toBe(0);
  });

  it("drops a local line that fails the check, keeps the rest, and counts what is said", async () => {
    const { banter, said } = setup([local("hello"), local("see http://x.com")]);
    expect(await banter.banter(request)).toEqual([local("hello")]);
    expect(said).toEqual(["sam-iris"]);
  });

  it("nothing left means no talk", async () => {
    const { banter } = setup([local("see http://x.com")]);
    expect(await banter.banter(request)).toBeUndefined();
  });

  it("paid lines pass unchanged and are not counted", async () => {
    const paid: SaidLine = { speaker: "sam", text: "paid line" };
    const { banter, said } = setup([paid]);
    expect(await banter.banter(request)).toEqual([paid]);
    expect(said).toEqual([]);
  });

  it("keeps only as many local lines as the room left, and counts only those", async () => {
    const { banter, said } = setup([local("one"), local("two"), local("three"), local("four")], {
      chatLeft: () => 1,
    });
    expect(await banter.banter(request)).toEqual([local("one")]);
    expect(said).toHaveLength(1);
  });

  it("a line that is dropped for its text does not use up room", async () => {
    const { banter } = setup([local("see http://x.com"), local("two")], { chatLeft: () => 1 });
    expect(await banter.banter(request)).toEqual([local("two")]);
  });
});
