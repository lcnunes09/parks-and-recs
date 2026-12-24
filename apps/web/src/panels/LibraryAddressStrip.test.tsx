import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { LibraryAddressStrip, maskedWord } from "./LibraryAddressStrip.tsx";

const WORD = "q7k2".padEnd(32, "a");
const ADDRESS = `https://relay.example/l/${WORD}`;
const ready = { state: "ready", address: ADDRESS } as const;

describe("the library address strip (shared-agent-library)", () => {
  it("masks the address tail: only the first four characters of its word are ever on the page", () => {
    expect(maskedWord(ADDRESS)).toBe("q7k2••••••");
    const { container } = render(<LibraryAddressStrip view={ready} shared={7} onReplace={() => undefined} />);
    expect(container.textContent).toContain("q7k2••••••");
    expect(container.textContent).not.toContain(WORD);
    expect(container.textContent).not.toContain("relay.example");
  });

  it("names the shared library and counts the agents shared", () => {
    render(<LibraryAddressStrip view={ready} shared={7} onReplace={() => undefined} />);
    expect(screen.getByText("Shared library")).toBeTruthy();
    expect(screen.getByText("7 agents shared")).toBeTruthy();
    render(<LibraryAddressStrip view={ready} shared={1} onReplace={() => undefined} />);
    expect(screen.getByText("1 agent shared")).toBeTruthy();
  });

  it("copies the whole address, though the page shows only the masked tail, and says so", async () => {
    const writeText = vi.fn(() => Promise.resolve());
    Object.assign(navigator, { clipboard: { writeText } });
    render(<LibraryAddressStrip view={ready} shared={7} onReplace={() => undefined} />);
    fireEvent.click(screen.getByRole("button", { name: "Copy" }));
    await waitFor(() => {
      expect(screen.getByRole("status").textContent).toBe("Copied");
    });
    expect(writeText).toHaveBeenCalledWith(ADDRESS);
  });

  it("asks on its own card, and hides Copied while it is open", async () => {
    Object.assign(navigator, { clipboard: { writeText: () => Promise.resolve() } });
    const onReplace = vi.fn();
    render(<LibraryAddressStrip view={ready} shared={7} onReplace={onReplace} />);
    fireEvent.click(screen.getByRole("button", { name: "Copy" }));
    await waitFor(() => {
      expect(screen.getByRole("status")).toBeTruthy();
    });
    fireEvent.click(screen.getByRole("button", { name: "Replace address" }));
    const ask = screen.getByRole("alertdialog", { name: "Replace the library address?" });
    expect(within(ask).getByRole("heading", { name: "Replace the library address?" })).toBeTruthy();
    expect(ask.textContent).toContain("The old address stops working at once");
    expect(ask.textContent).toContain("Every cloud project must paste the new line");
    expect(ask.textContent).toContain("from Connections");
    expect(screen.queryByRole("status")).toBeNull();
    expect(onReplace).not.toHaveBeenCalled();
    fireEvent.click(within(ask).getByRole("button", { name: "Keep the old one" }));
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(onReplace).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Replace address" }));
    fireEvent.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Replace address" }));
    expect(onReplace).toHaveBeenCalledTimes(1);
  });

  it("says when the address needs sharing, is unavailable, or is still being read", () => {
    const { rerender } = render(
      <LibraryAddressStrip view={{ state: "needs-sharing" }} shared={0} onReplace={() => undefined} />,
    );
    expect(screen.getByText(/needs sharing/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Copy" })).toBeNull();
    rerender(<LibraryAddressStrip view={{ state: "unavailable" }} shared={0} onReplace={() => undefined} />);
    expect(screen.getByText(/did not answer/)).toBeTruthy();
    rerender(<LibraryAddressStrip view={undefined} shared={0} onReplace={() => undefined} />);
    expect(screen.getByText(/Reading the library address/)).toBeTruthy();
  });

  it("says when the browser would not copy", async () => {
    Object.assign(navigator, { clipboard: { writeText: () => Promise.reject(new Error("no")) } });
    render(<LibraryAddressStrip view={ready} shared={7} onReplace={() => undefined} />);
    fireEvent.click(screen.getByRole("button", { name: "Copy" }));
    await waitFor(() => {
      expect(screen.getByRole("status").textContent).toBe("Could not copy");
    });
  });

  it("moves focus onto the question when it opens, and back to the button when it closes", () => {
    render(<LibraryAddressStrip view={ready} shared={7} onReplace={() => undefined} />);
    fireEvent.click(screen.getByRole("button", { name: "Replace address" }));
    expect(document.activeElement).toBe(screen.getByRole("alertdialog"));
    fireEvent.click(screen.getByRole("button", { name: "Keep the old one" }));
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Replace address" }));
  });
});
