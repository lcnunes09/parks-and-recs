import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { seenKey } from "../office-model/index.ts";
import { row } from "../test-support/rows.ts";
import { ForYouTray } from "./ForYouTray.tsx";

const NOW = Date.UTC(2026, 11, 5, 18, 0);
const MIN = 60_000;
const replied = row("generalist", "Generalist", {
  state: "replied",
  project: "parks-and-recs",
  since: NOW - 4 * MIN,
  runsIn: "remote-control",
  sessionName: "Fix login",
});

describe("ForYouTray", () => {
  it("A reply waits for you: shows who replied, the session, the project, where and when", () => {
    const onShow = vi.fn();
    render(
      <ForYouTray rows={[replied]} now={NOW} seen={new Set()} onShow={onShow} onSeen={() => undefined} />,
    );

    const tray = screen.getByRole("complementary", { name: "For you" });
    const item = within(tray).getByRole("listitem");
    expect(item.textContent).toContain("Generalist");
    expect(item.textContent).toContain("Fix login");
    expect(item.textContent).toContain("parks-and-recs");
    expect(item.textContent).toContain("Through Remote Control");
    expect(item.textContent).toContain("4 min ago");

    fireEvent.click(within(item).getByRole("button", { name: "Show me" }));
    expect(onShow).toHaveBeenCalledWith("generalist");
  });

  it("Got it: hands back which reply you have seen", () => {
    const onSeen = vi.fn();
    render(
      <ForYouTray rows={[replied]} now={NOW} seen={new Set()} onShow={() => undefined} onSeen={onSeen} />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Got it" }));

    expect(onSeen).toHaveBeenCalledWith(seenKey(replied));
  });

  it("is not there at all when nothing new is waiting, so the column stays calm", () => {
    render(
      <ForYouTray
        rows={[replied, row("qa", "QA tester", { state: "idle" })]}
        now={NOW}
        seen={new Set([seenKey(replied)])}
        onShow={() => undefined}
        onSeen={() => undefined}
      />,
    );

    expect(screen.queryByRole("complementary", { name: "For you" })).toBeNull();
  });
});
