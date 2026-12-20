import { screenView } from "@parks-and-recs/core";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { QueueStatus } from "./QueueStatus.tsx";

describe("the counter as text (spec: office-siren)", () => {
  it("reads the count and the listed asks", () => {
    const view = screenView(4, [
      { title: "Fix header", kind: "Needs your OK" },
      { title: "Spec", kind: "Has a question" },
      { title: "Docs", kind: "Needs you" },
    ]);
    render(<QueueStatus count={4} screen={view} />);
    expect(screen.getByRole("status").textContent).toBe(
      "4 asks waiting: Fix header, Needs your OK; Spec, Has a question; Docs, Needs you; +1 more",
    );
  });

  it("says nothing is waiting", () => {
    render(<QueueStatus count={0} screen={screenView(0, [])} />);
    expect(screen.getByRole("status").textContent).toBe("Nothing is waiting");
  });
});
