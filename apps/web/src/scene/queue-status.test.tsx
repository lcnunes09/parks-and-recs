import { screenView } from "@parks-and-recs/core";
import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { QueueStatus } from "./QueueStatus.tsx";

describe("the counter as text (spec: office-siren)", () => {
  it("reads the count and the listed asks", () => {
    const view = screenView(4, [
      { title: "Fix header", kind: "Needs your OK" },
      { title: "Spec", kind: "Has a question" },
      { title: "Docs", kind: "Needs you" },
    ]);
    const { container } = render(<QueueStatus count={4} screen={view} />);
    expect(container.querySelector("p")?.textContent).toBe(
      "4 asks waiting: Fix header, Needs your OK; Spec, Has a question; Docs, Needs you; +1 more",
    );
  });

  it("is a polite live line and not a second status role, so the page keeps one status", () => {
    const { container } = render(<QueueStatus count={1} screen={screenView(1, [])} />);
    expect(container.querySelector("p")?.getAttribute("aria-live")).toBe("polite");
    expect(container.querySelector('[role="status"]')).toBeNull();
  });

  it("says nothing is waiting", () => {
    const { container } = render(<QueueStatus count={0} screen={screenView(0, [])} />);
    expect(container.querySelector("p")?.textContent).toBe("Nothing is waiting");
  });
});
