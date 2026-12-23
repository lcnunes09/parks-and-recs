import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { LibraryAddressStrip } from "./LibraryAddressStrip.tsx";

const ADDRESS = `https://relay.example/l/${"a".repeat(32)}`;

describe("the library address strip (shared-agent-library)", () => {
  it("shows the address, copies it and says so", async () => {
    const writeText = vi.fn(() => Promise.resolve());
    Object.assign(navigator, { clipboard: { writeText } });
    render(<LibraryAddressStrip view={{ state: "ready", address: ADDRESS }} onReplace={() => undefined} />);
    expect(screen.getByText(ADDRESS)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Copy" }));
    await waitFor(() => {
      expect(screen.getByRole("status").textContent).toBe("Copied");
    });
    expect(writeText).toHaveBeenCalledWith(ADDRESS);
  });

  it("asks before replacing, and says the old address stops at once", () => {
    const onReplace = vi.fn();
    render(<LibraryAddressStrip view={{ state: "ready", address: ADDRESS }} onReplace={onReplace} />);
    fireEvent.click(screen.getByRole("button", { name: "Replace address" }));
    expect(onReplace).not.toHaveBeenCalled();
    expect(screen.getByRole("alertdialog").textContent).toContain("The old address stops working at once");
    expect(screen.getByRole("alertdialog").textContent).toContain(
      "Every cloud project must paste the new line",
    );
    fireEvent.click(screen.getByRole("button", { name: "Keep this one" }));
    expect(onReplace).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Replace address" }));
    fireEvent.click(screen.getByRole("button", { name: "Replace it" }));
    expect(onReplace).toHaveBeenCalledTimes(1);
  });

  it("says when the address needs sharing, is unavailable, or is still being read", () => {
    const { rerender } = render(
      <LibraryAddressStrip view={{ state: "needs-sharing" }} onReplace={() => undefined} />,
    );
    expect(screen.getByText(/needs sharing/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Copy" })).toBeNull();
    rerender(<LibraryAddressStrip view={{ state: "unavailable" }} onReplace={() => undefined} />);
    expect(screen.getByText(/did not answer/)).toBeTruthy();
    rerender(<LibraryAddressStrip view={undefined} onReplace={() => undefined} />);
    expect(screen.getByText(/Reading the library address/)).toBeTruthy();
  });
});
