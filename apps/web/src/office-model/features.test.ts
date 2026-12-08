import type { FeatureView } from "@parks-and-recs/core";
import { describe, expect, it } from "vitest";
import { featureAsks, readyWords, stepWords } from "./features.ts";

const rows = [
  { agentId: "spec-writer", member: { name: "Iris" }, title: "Spec writer" },
  { agentId: "builder", member: { name: "Leo" }, title: "Builder" },
  { agentId: "reviewer", member: { name: "Priya" }, title: "Reviewer" },
];

const steps = (seen: boolean[], who: (string | undefined)[] = [], working: boolean[] = []) =>
  (["spec", "build", "review", "ship"] as const).map((stage, i) => ({
    stage,
    seen: seen.at(i) ?? false,
    ...(who.at(i) !== undefined ? { teammate: who.at(i) as string } : {}),
    working: working.at(i) ?? false,
  }));

const feature = (over: Partial<FeatureView> = {}): FeatureView => ({
  project: "parks-and-recs",
  name: "show-questions",
  stage: "spec",
  steps: steps([true], ["spec-writer"]),
  working: [],
  lastSeenAt: 0,
  ...over,
});

describe("featureAsks: what waits for your approval", () => {
  it("lists a finished stage with who did it and the words for the tap", () => {
    const asks = featureAsks([feature({ waiting: "spec" })], rows);
    expect(asks).toEqual([
      {
        project: "parks-and-recs",
        feature: "show-questions",
        stage: "spec",
        agentId: "spec-writer",
        words: "Iris finished the proposal for show-questions",
        button: "Approve the proposal",
        approvable: true,
      },
    ]);
  });

  it("offers no tap on a step that has a pull request, which its merge approves", () => {
    const withPr = feature({
      waiting: "spec",
      canApprove: false,
      steps: [{ stage: "spec", seen: true, teammate: "spec-writer", working: false, pullRequest: "o/r#9" }],
    });
    expect(featureAsks([withPr], rows)[0]).toMatchObject({ approvable: false, pullRequest: "o/r#9" });
  });

  it("offers the tap on a step with no pull request, such as a prototype", () => {
    expect(featureAsks([feature({ waiting: "spec", canApprove: true })], rows)[0]?.approvable).toBe(true);
  });

  it("says build and review in their own words", () => {
    const build = feature({
      stage: "build",
      waiting: "build",
      steps: steps([true, true], ["spec-writer", "builder"]),
    });
    expect(featureAsks([build], rows)[0]).toMatchObject({ button: "Approve the build", agentId: "builder" });
  });

  it("lists nothing for a feature that waits for nobody", () => {
    expect(featureAsks([feature(), feature({ readyFor: "build" })], rows)).toEqual([]);
  });

  it("still names a teammate who has left the roster", () => {
    const asks = featureAsks([feature({ waiting: "spec" })], []);
    expect(asks[0]?.words).toBe("spec-writer finished the proposal for show-questions");
  });
});

describe("readyWords", () => {
  it("names the first teammate of the stage who is on the team", () => {
    expect(readyWords("build", rows)).toBe("Ready for Leo");
    expect(readyWords("spec", rows)).toBe("Ready for Iris");
  });
  it("falls back to the stage when nobody of that stage is on the team", () => {
    expect(readyWords("ship", rows)).toBe("Ready for Ship");
  });
});

describe("stepWords: each step in words, never only colour", () => {
  const f = feature({
    steps: steps([true, true], ["spec-writer", "builder"], [false, true]),
    stage: "build",
  });
  it("says done, working, ready and not yet", () => {
    expect(stepWords(f, "spec", rows)).toEqual({ tone: "done", text: "Iris done" });
    expect(stepWords(f, "build", rows)).toEqual({ tone: "now", text: "Leo working" });
    expect(stepWords(f, "review", rows)).toEqual({ tone: "todo", text: "Not yet" });
    expect(stepWords({ ...f, readyFor: "review" }, "review", rows)).toEqual({
      tone: "ready",
      text: "Ready for Priya",
    });
  });
});
