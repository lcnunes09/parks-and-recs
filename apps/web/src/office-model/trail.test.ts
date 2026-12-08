import type { FeatureView } from "@parks-and-recs/core";
import { describe, expect, it } from "vitest";
import { named } from "../test-support/rows.ts";
import { trailOf } from "./trail.ts";

const rows = [
  named("spec-writer", "Iris", "Spec writer", { state: "idle" }),
  named("builder", "Leo", "Builder", { state: "idle" }),
];

const feature = (over: Partial<FeatureView> = {}): FeatureView => ({
  project: "parks-and-recs",
  name: "show-questions",
  stage: "build",
  steps: [
    { stage: "spec", seen: true, teammate: "spec-writer", model: "claude-sonnet-5-5", working: false },
    { stage: "build", seen: true, teammate: "builder", model: "claude-haiku-5-5", working: true },
    { stage: "review", seen: false, working: false },
  ],
  working: ["builder"],
  lastSeenAt: 0,
  ...over,
});

describe("trailOf: each step with its label, role, teammate and model", () => {
  it("names the step first, then who did it and on which model", () => {
    const [spec, build] = trailOf(feature(), rows);
    expect(spec).toEqual({
      stage: "spec",
      label: "Spec",
      role: "Spec writer",
      teammate: "Iris",
      model: "Sonnet 5.5",
      working: false,
    });
    expect(build).toMatchObject({
      label: "Build",
      role: "Builder",
      teammate: "Leo",
      model: "Haiku 5.5",
      working: true,
    });
  });

  it("keeps only the label for a step nobody has done yet", () => {
    const review = trailOf(feature(), rows).at(2);
    expect(review).toEqual({ stage: "review", label: "Review", working: false });
  });

  it("follows the row's own steps, so a quick fix lists three", () => {
    const quick = feature({
      steps: [
        { stage: "build", seen: true, teammate: "builder", working: false },
        { stage: "review", seen: false, working: false },
        { stage: "ship", seen: false, working: false },
      ],
    });
    expect(trailOf(quick, rows).map((s) => s.label)).toEqual(["Build", "Review", "Ship"]);
  });

  it("names a role with no one on the team in plain words", () => {
    const step = trailOf(feature(), []).at(0);
    expect(step).toMatchObject({ role: "Spec writer", teammate: "spec-writer" });
  });
});
