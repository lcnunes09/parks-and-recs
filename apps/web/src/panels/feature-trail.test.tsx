import { render, screen, within } from "@testing-library/react";
import type { FeatureView } from "@parks-and-recs/core";
import { describe, expect, it } from "vitest";
import { named } from "../test-support/rows.ts";
import { FeatureTrail } from "./FeatureTrail.tsx";

const rows = [
  named("spec-writer", "Iris", "Spec writer", { state: "idle" }),
  named("builder", "Leo", "Builder", { state: "idle" }),
];
const feature: FeatureView = {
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
};

describe("the trail of a row", () => {
  it("lists each step with its label, then the role, the teammate and the model", () => {
    render(<FeatureTrail feature={feature} rows={rows} />);
    const items = within(screen.getByRole("list", { name: "Trail of show-questions" })).getAllByRole(
      "listitem",
    );
    expect(items.map((item) => item.textContent)).toEqual([
      "Spec · Spec writer · Iris · Sonnet 5.5",
      "Build · Builder · Leo · Haiku 5.5 · working",
      "Review · not yet",
    ]);
  });
});
