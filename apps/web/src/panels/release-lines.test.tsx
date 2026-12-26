import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ReleaseLines } from "./ReleaseLines.tsx";

const lines = [
  { repo: "o/next-game", text: "Release: install Rosa's App on this project", look: "look", opens: true },
  { repo: "o/parks", text: "Release: connected", look: "done", opens: false },
] as const;

describe("the Connections card's release group", () => {
  it("shows one line per project in the refusal's words, with a count of what is not connected", () => {
    render(<ReleaseLines lines={lines} onOpen={() => undefined} />);
    expect(screen.getByText("Release: install Rosa's App on this project")).toBeTruthy();
    expect(screen.getByText("Release: connected")).toBeTruthy();
    expect(screen.getByText("1")).toBeTruthy();
    expect(screen.getByText("Release lines never count as Needs you.")).toBeTruthy();
  });

  it("opens the project's connect card on a tap, and a connected project opens nothing", () => {
    const onOpen = vi.fn();
    render(<ReleaseLines lines={lines} onOpen={onOpen} />);
    fireEvent.click(screen.getByRole("button", { name: /next-game: Release: install/ }));
    expect(onOpen).toHaveBeenCalledWith("o/next-game");
    expect(screen.getAllByRole("button")).toHaveLength(1);
  });

  it("draws nothing when there are no lines", () => {
    const { container } = render(<ReleaseLines lines={[]} />);
    expect(container.textContent).toBe("");
  });
});
