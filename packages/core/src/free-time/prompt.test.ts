import { describe, expect, it } from "vitest";
import { wishPrompt } from "./prompt.ts";

const facts = {
  persona: { name: "Sam", title: "Builder" },
  mood: "tired",
  part: "morning" as const,
  needs: { energy: 0.2, coffee: 0.9, hunger: 0.8, fun: 0.5, company: 0.4 },
  diary: { recent: ["Fed the ducks"], favourites: ["Stretching"] },
  teammatesWants: [{ name: "Iris", text: "I want a walk" }],
  tryDifferent: false,
};

describe("wishPrompt", () => {
  it("holds only persona, needs, mood, time and diary labels, and teammates' wants", () => {
    const { system, user } = wishPrompt(facts);
    const all = `${system}\n${user}`;
    expect(all).toContain("Sam");
    expect(all).toContain("Fed the ducks");
    expect(all).toContain("Stretching");
    expect(all).toContain("Iris");
    expect(all).toContain("in the morning");
  });

  it("says anything outside the office is not possible and nothing is carried out", () => {
    expect(wishPrompt(facts).system).toMatch(/outside the office/i);
  });

  it("asks to try something different when the same label came three times", () => {
    expect(wishPrompt({ ...facts, tryDifferent: true }).user).toMatch(/something different/i);
    expect(wishPrompt(facts).user).not.toMatch(/something different/i);
  });

  it("an empty diary and no teammates' wants leave those parts out", () => {
    const { user } = wishPrompt({ ...facts, diary: { recent: [], favourites: [] }, teammatesWants: [] });
    expect(user).not.toMatch(/diary/i);
    expect(user).not.toMatch(/teammates/i);
  });
});
