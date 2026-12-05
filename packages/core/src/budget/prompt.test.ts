import { describe, expect, it } from "vitest";
import { banterPrompt, reflectionFacts, reflectionPrompt, speechPrompt } from "./prompt.ts";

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

describe("speechPrompt", () => {
  it("asks the star for one short thank-you line with its turn count", () => {
    const prompt = speechPrompt({ agent: leo, turns: 41 });
    expect(prompt.user).toContain("Leo");
    expect(prompt.user).toContain("41 turns");
    expect(prompt.user).toMatch(/Agent of the Week/);
  });
});
