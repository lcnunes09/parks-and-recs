import { describe, expect, it } from "vitest";
import {
  banterPrompt,
  dayPartAt,
  invitePrompt,
  reflectionFacts,
  reflectionPrompt,
  speechPrompt,
} from "./prompt.ts";

const leo = { name: "Leo", title: "Builder", role: "Writes the code" };
const priya = { name: "Priya", title: "Reviewer" };

describe("reflectionFacts and reflectionPrompt", () => {
  it("A reflection after a busy day: names Leo, his job and counts, and '2 projects', never the projects' names", () => {
    const facts = reflectionFacts(leo, {
      turns: 12,
      tools: ["Edit", "Bash", "Read", "Grep", "Write", "WebFetch", "Glob"],
      projects: ["parks-and-recs", "secret-client-site"],
      minutesWorked: 185,
    });
    const prompt = reflectionPrompt(facts);
    const text = prompt.system + prompt.user;

    expect(facts.tools).toHaveLength(5);
    expect(prompt.user).toContain("Leo");
    expect(prompt.user).toContain("Builder");
    expect(prompt.user).toContain("12 turns");
    expect(prompt.user).toContain("2 projects");
    expect(prompt.user).toContain("3 h 5 min");
    expect(text).not.toContain("parks-and-recs");
    expect(text).not.toContain("secret-client-site");
    expect(text).not.toContain("WebFetch");
  });

  it("drops tool names that are not plain names", () => {
    const facts = reflectionFacts(leo, {
      turns: 1,
      tools: ["Bash", "rm -rf /"],
      projects: [],
      minutesWorked: 5,
    });
    expect(facts.tools).toEqual(["Bash"]);
    expect(reflectionPrompt(facts).user).toContain("1 turn,");
  });
});

describe("banterPrompt", () => {
  it("gives only names, jobs, moods, the place, the time of day and what was already said", () => {
    const prompt = banterPrompt({
      speakers: [
        { ...leo, mood: "happy" },
        { ...priya, mood: "tired" },
      ],
      place: "café",
      part: "morning",
      said: [{ speaker: "Leo", text: "Coffee first." }],
    });

    expect(prompt.user).toContain("Leo (Builder, writes the code), feeling happy");
    expect(prompt.user).toContain("Priya (Reviewer), feeling tired");
    expect(prompt.user).toContain("at the café in the morning");
    expect(prompt.user).toContain("Leo: Coffee first.");
    expect(prompt.system).toMatch(/never mention code/i);
  });

  it("A model-written reply: asks for lines that each answer the one before, after the opening line", () => {
    const prompt = banterPrompt({
      speakers: [
        { name: "Kenji", title: "QA tester", mood: "happy" },
        { ...priya, mood: "bored" },
      ],
      place: "game corner",
      part: "afternoon",
      said: [{ speaker: "Kenji", text: "Best of three?" }],
    });

    expect(prompt.user).toContain("Kenji: Best of three?");
    expect(prompt.system).toContain("Each line answers the one before it");
    expect(prompt.user).toMatch(/replies that follow/);
  });
});

describe("dayPartAt", () => {
  const at = (hours: number, minutes = 0) => new Date(2026, 11, 6, hours, minutes);

  it("Late at night: 10:34 PM on this computer's clock is night", () => {
    expect(dayPartAt(at(22, 34))).toBe("night");
    expect(dayPartAt(at(5, 59))).toBe("night");
  });

  it("splits the rest of the day into morning, lunch, afternoon and evening", () => {
    expect([at(6), at(11, 59), at(12), at(13, 29), at(13, 30), at(17), at(21, 59)].map(dayPartAt)).toEqual([
      "morning",
      "morning",
      "lunch",
      "lunch",
      "afternoon",
      "evening",
      "evening",
    ]);
  });
});

describe("the time of day in a prompt", () => {
  it("Late at night: says it is night, so nobody talks about lunch", () => {
    const prompt = banterPrompt({
      speakers: [
        { ...leo, mood: "tired" },
        { ...priya, mood: "happy" },
      ],
      place: "café",
      part: "night",
      said: [],
    });
    expect(prompt.user).toContain("at the café at night");
    expect(prompt.user).toContain("Write their small talk");
  });
});

describe("invitePrompt", () => {
  it("Ping-pong?: asks for one line from the inviter to the invited, with only office facts", () => {
    const prompt = invitePrompt({
      inviter: { ...leo, mood: "happy" },
      invited: priya,
      place: "game corner",
      part: "afternoon",
    });

    expect(prompt.user).toContain("Leo (Builder, writes the code), feeling happy");
    expect(prompt.user).toContain(
      "invites Priya (Reviewer) to join them at the game corner in the afternoon",
    );
    expect(prompt.system).toMatch(/one line/i);
    expect(prompt.system).toMatch(/never mention code/i);
  });
});

describe("speechPrompt", () => {
  it("The thank-you: asks for one short line with the real facts, and nothing about quality or merged work", () => {
    const prompt = speechPrompt({ agent: leo, workingTurns: 63, days: 4, minutesWorked: 660 });
    expect(prompt.user).toContain("Leo");
    expect(prompt.user).toContain("63 working turns");
    expect(prompt.user).toContain("4 days");
    expect(prompt.user).toContain("11 h 0 min");
    expect(prompt.user).toMatch(/Agent of the Week/);
    expect(prompt.user).toMatch(/nothing about quality, pull requests or finished work/);
  });
});
