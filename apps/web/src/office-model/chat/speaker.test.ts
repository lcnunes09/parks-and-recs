import { describe, expect, it } from "vitest";
import { extraLookFor, type ChatLine } from "@parks-and-recs/core";
import { named } from "../../test-support/rows.ts";
import { chatSpeaker } from "./speaker.ts";

const leo = named("builder", "Leo", "Builder", { state: "idle" });
const novaRow = {
  ...named("extra:nova", "Nova", "Extra teammate", { state: "thinking" }),
  extra: { name: "Nova", desk: [], look: {}, skill: "builder" },
};
const line = (from: string, extra: Partial<ChatLine> = {}): ChatLine => ({
  at: 1,
  from,
  text: "Started Build",
  kind: "work",
  ...extra,
});

describe("who is speaking in Chat", () => {
  it("is a regular teammate by their name, with no extra tag", () => {
    const who = chatSpeaker(line("builder"), [leo]);
    expect(who.name).toBe("Leo");
    expect(who.role).toBeUndefined();
    expect(who.member?.agentId).toBe("builder");
  });

  it("is an extra still in the office by their row: same name and 'Extra Builder' as the panel", () => {
    const who = chatSpeaker(line("extra:nova"), [leo, novaRow]);
    expect(who.name).toBe("Nova");
    expect(who.role).toBe("Extra Builder");
  });

  it("is an extra who has left by their personal name and face, never the raw id", () => {
    const who = chatSpeaker(line("extra:ada", { skill: "builder" }), [leo]);
    expect(who.name).toBe("Ada");
    expect(who.role).toBe("Extra Builder");
    expect(who.member?.look).toEqual(extraLookFor("extra:ada"));
  });

  it("says 'Extra, role not known' for an old line from a departed extra with no role kept", () => {
    expect(chatSpeaker(line("extra:ada"), [leo]).role).toBe("Extra, role not known");
  });

  it("falls back to the id only for someone the office has never known", () => {
    const who = chatSpeaker(line("ghost"), [leo]);
    expect(who.name).toBe("ghost");
    expect(who.member).toBeUndefined();
  });

  it("uses the same words for the listener of a line (to)", () => {
    expect(chatSpeaker(line("builder", { to: "extra:ada" }), [leo]).toName).toBe("Ada");
  });
});
