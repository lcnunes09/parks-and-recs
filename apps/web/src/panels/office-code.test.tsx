import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createOfficeStore } from "../store/office-store.ts";
import type { OfficeCodeView } from "../office-model/index.ts";
import { JoinRequests } from "./JoinRequests.tsx";
import { OfficeCodeCard, type OfficeCodeActions } from "./OfficeCodeCard.tsx";

const SECRET = "office1-abc-xyz9";
const READY: OfficeCodeView = { state: "ready", approval: true, waiting: [], joined: [] };

function actions(code: string | null = SECRET) {
  return {
    reveal: vi.fn(() => Promise.resolve(code)),
    setApproval: vi.fn<OfficeCodeActions["setApproval"]>(),
    make: vi.fn<OfficeCodeActions["make"]>(),
    answer: vi.fn<OfficeCodeActions["answer"]>(),
  } satisfies OfficeCodeActions;
}

afterEach(() => {
  vi.useRealTimers();
});

describe("the Office code card", () => {
  it("hides the code as dots until you press Show, and hides it again after 30 seconds", async () => {
    vi.useFakeTimers();
    render(<OfficeCodeCard view={READY} actions={actions()} />);
    expect(screen.queryByText(SECRET)).toBeNull();
    expect(document.body.textContent).not.toContain("office1-");

    await act(() => Promise.resolve(fireEvent.click(screen.getByRole("button", { name: "Show" }))));
    expect(screen.getByText(SECRET)).toBeTruthy();

    act(() => {
      vi.advanceTimersByTime(30_001);
    });
    expect(screen.queryByText(SECRET)).toBeNull();
  });

  it("copies while hidden, leaves the code hidden, and says it stays on the clipboard", async () => {
    const writeText = vi.fn(() => Promise.resolve());
    render(<OfficeCodeCard view={READY} actions={actions()} clipboard={{ writeText }} />);

    await act(() => Promise.resolve(fireEvent.click(screen.getByRole("button", { name: "Copy" }))));

    expect(writeText).toHaveBeenCalledWith(SECRET);
    expect(screen.queryByText(SECRET)).toBeNull();
    expect(screen.getByText(/stays on your clipboard/)).toBeTruthy();
  });

  it("says so when the browser will not copy", async () => {
    const writeText = vi.fn(() => Promise.reject(new Error("no")));
    render(<OfficeCodeCard view={READY} actions={actions()} clipboard={{ writeText }} />);
    await act(() => Promise.resolve(fireEvent.click(screen.getByRole("button", { name: "Copy" }))));
    expect(screen.getByText(/would not copy it/)).toBeTruthy();
  });

  it("moves the approval switch, and offers a new code and new keys", () => {
    const a = actions();
    render(<OfficeCodeCard view={READY} actions={a} />);

    fireEvent.click(screen.getByRole("switch", { name: "Ask me before a computer joins" }));
    fireEvent.click(screen.getByRole("button", { name: "Make a new code" }));
    fireEvent.click(screen.getByRole("button", { name: "Change the keys" }));

    expect(a.setApproval).toHaveBeenCalledWith(false);
    expect(a.make).toHaveBeenNthCalledWith(1, "new");
    expect(a.make).toHaveBeenNthCalledWith(2, "change-keys");
  });

  it("on a phone shows the card without Show, Copy or the buttons that make codes", () => {
    render(<OfficeCodeCard view={READY} actions={actions()} phone />);
    expect(screen.queryByRole("button", { name: "Show" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Copy" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Make a new code" })).toBeNull();
    expect(screen.getByRole("switch", { name: "Ask me before a computer joins" })).toBeTruthy();
  });

  it("explains an office that does not share, and one that has no code yet", () => {
    const { rerender } = render(
      <OfficeCodeCard view={{ ...READY, state: "no-relay" }} actions={actions()} />,
    );
    expect(screen.getByText(/not shared with other computers yet/)).toBeTruthy();
    rerender(<OfficeCodeCard view={{ ...READY, state: "no-code" }} actions={actions()} />);
    expect(screen.getByRole("button", { name: "Make a code" })).toBeTruthy();
    expect(screen.getByText(/npm run office:code/)).toBeTruthy();
  });

  it("tells you what came of Make a new code, and the terminal way when it failed", () => {
    const { rerender } = render(
      <OfficeCodeCard view={READY} result={{ what: "new", ok: true }} actions={actions()} />,
    );
    expect(screen.getByText(/old one no longer works/)).toBeTruthy();
    rerender(
      <OfficeCodeCard
        view={READY}
        result={{ what: "new", ok: false, why: "Not signed in" }}
        actions={actions()}
      />,
    );
    expect(screen.getByText(/Not signed in/)).toBeTruthy();
    expect(screen.getByText(/npm run office:code/)).toBeTruthy();
  });

  it("names computers that joined without asking, in a quiet line", () => {
    render(
      <OfficeCodeCard
        view={{ ...READY, approval: false, joined: [{ name: "Home-PC", at: 1 }] }}
        actions={actions()}
      />,
    );
    expect(screen.getByText(/Joined without asking: Home-PC/)).toBeTruthy();
  });
});

describe("Join requests in Needs you", () => {
  it("lists each request with how long ago, the not-checked wording, and Approve and Refuse", () => {
    const answer = vi.fn();
    render(
      <JoinRequests
        waiting={[{ id: "a".repeat(32), name: "Work-PC", at: 0 }]}
        now={120_000}
        onAnswer={answer}
      />,
    );
    const list = screen.getByRole("list", { name: "Join requests" });
    expect(within(list).getByText("Asked 2 minutes ago")).toBeTruthy();
    expect(within(list).getByText(/is not checked/)).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Approve Work-PC" }));
    fireEvent.click(screen.getByRole("button", { name: "Refuse Work-PC" }));
    expect(answer).toHaveBeenNthCalledWith(1, "a".repeat(32), "approve");
    expect(answer).toHaveBeenNthCalledWith(2, "a".repeat(32), "refuse");
  });

  it("shows nothing when nobody waits", () => {
    const { container } = render(<JoinRequests waiting={[]} now={0} />);
    expect(container.firstChild).toBeNull();
  });
});

describe("the code never reaches the store", () => {
  it("keeps the card's view and drops a code message", () => {
    const store = createOfficeStore();
    store.getState().apply({ type: "office_code", officeCode: READY });
    store.getState().apply({ type: "code", code: SECRET });
    expect(JSON.stringify(store.getState().officeCode)).not.toContain("office1-");
    expect(JSON.stringify({ ...store.getState(), apply: undefined })).not.toContain(SECRET);
  });
});
