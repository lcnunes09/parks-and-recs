import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { connectionRows, rulesToPaste, type ConnectionInputs } from "@parks-and-recs/core";
import { describe, expect, it, vi } from "vitest";
import { ConnectionsCard } from "./ConnectionsCard.tsx";

const NOW = new Date(2026, 11, 20, 12, 0).getTime();
const DAY = 86_400_000;
const base: ConnectionInputs = {
  now: NOW,
  silenceDays: 3,
  computerApps: [{ name: "Claude Code in Ubuntu", connected: true }],
  localProjects: [],
  reportedProjects: [],
  hooksOffProjects: [],
  expectedEnvironments: [],
  environmentLastHeard: {},
  cloudProjects: [],
  setupLine: "SIGNED-LINE",
};
const view = (over: Partial<ConnectionInputs> = {}) => connectionRows({ ...base, ...over });
const clipboard = () => ({ writeText: vi.fn(() => Promise.resolve()) });

describe("the Connections card", () => {
  it("folds to one calm line when everything is connected, and opens the rows on a tap", () => {
    render(<ConnectionsCard connections={view()} now={NOW} />);
    expect(screen.getAllByText("Everything is connected").length).toBeGreaterThan(0);
    expect(screen.queryByText("Claude Code in Ubuntu")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /^Show all/ }));
    expect(screen.getByText("Claude Code in Ubuntu")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Hide the list" }));
    expect(screen.queryByText("Claude Code in Ubuntu")).toBeNull();
  });

  it("says it is checking this computer, not 'everything is connected', until the first look has answered", () => {
    render(<ConnectionsCard connections={{ ...view(), thisComputer: "checking" }} now={NOW} />);
    expect(screen.getByText("Checking…")).toBeTruthy(); // the short pill
    expect(screen.getByText("Checking this computer…")).toBeTruthy(); // the full line, once
    expect(screen.queryByText("Everything is connected")).toBeNull();
  });

  it("says this computer was not checked, and that it will try again, in a short pill and one full line", () => {
    render(<ConnectionsCard connections={{ ...view(), thisComputer: "unreadable" }} now={NOW} />);
    expect(screen.getByText("Not checked")).toBeTruthy();
    expect(screen.getByText("Could not check this computer just now. Trying again soon.")).toBeTruthy();
    expect(screen.queryByText("Everything is connected")).toBeNull();
  });

  it("does not offer the list of rows until the first look has answered", () => {
    render(<ConnectionsCard connections={{ ...view(), thisComputer: "checking" }} now={NOW} />);
    expect(screen.queryByRole("button", { name: /Show all/ })).toBeNull();
  });

  it("keeps a quiet note about this computer when another row is not connected", () => {
    render(
      <ConnectionsCard
        connections={{
          ...view({ computerApps: [{ name: "Windows app", connected: false, settingsFolderFound: true }] }),
          thisComputer: "unreadable",
        }}
        now={NOW}
      />,
    );
    expect(screen.getByText("1 not connected")).toBeTruthy();
    expect(screen.getByText("Could not check this computer just now. Trying again soon.")).toBeTruthy();
  });

  it("has nothing to open when nothing is listed yet: one calm line, no empty list", () => {
    render(<ConnectionsCard connections={view({ computerApps: [] })} now={NOW} />);
    expect(screen.getAllByText("Everything is connected").length).toBeGreaterThan(0);
    expect(screen.queryByRole("button", { name: /Show all/ })).toBeNull();
  });

  it("does not claim everything is connected while an environment is waiting to be added to the list", () => {
    render(<ConnectionsCard connections={view({ seenEnvironments: ["lab-env"] })} now={NOW} />);
    expect(screen.queryByText("Everything is connected")).toBeNull();
    expect(screen.getByText("1 waiting for your list")).toBeTruthy();
  });

  it("counts what is not connected on the card header and never calls it a request", () => {
    render(
      <ConnectionsCard
        connections={view({
          computerApps: [{ name: "Windows app", connected: false, settingsFolderFound: true }],
        })}
        now={NOW}
      />,
    );
    expect(screen.getByLabelText("1 not connected")).toBeTruthy();
    expect(document.querySelector(".connections-card")?.className).not.toMatch(/need|orange|ask/);
  });

  it("gives a not connected app its words, where to run the fix, and a Copy that says what to do next", async () => {
    const board = clipboard();
    render(
      <ConnectionsCard
        connections={view({
          computerApps: [{ name: "Windows app", connected: false, settingsFolderFound: true }],
        })}
        now={NOW}
        clipboard={board}
      />,
    );
    expect(screen.getByText("Not connected: the Windows app keeps its own settings.")).toBeTruthy();
    expect(screen.getByText("In Ubuntu")).toBeTruthy();
    expect(screen.getByText("npm run office:connect-claude")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Copy the fix for Windows app" }));
    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Copy the fix for Windows app" }).textContent).toContain(
        "Copied",
      );
    });
    expect(board.writeText).toHaveBeenCalledWith("npm run office:connect-claude");
    expect(screen.getByRole("status").textContent).toContain(
      "shows exactly what it will change and asks first",
    );
  });

  it("says plainly when the Windows settings folder was not found: no command, no Copy, how to check", () => {
    render(
      <ConnectionsCard
        connections={view({
          computerApps: [{ name: "Windows app", connected: false, settingsFolderFound: false }],
        })}
        now={NOW}
      />,
    );
    expect(screen.getByText("Not connected yet: no Windows settings folder was found.")).toBeTruthy();
    expect(screen.getByText(/within a minute, nothing more is needed/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Copy/ })).toBeNull();
    expect(screen.getByLabelText("1 not connected")).toBeTruthy();
  });

  it("says hooks are switched off in a project, leaves it alone, and offers no Copy", () => {
    render(
      <ConnectionsCard
        connections={view({
          localProjects: [{ name: "notes-archive", lastUsed: NOW - DAY }],
          hooksOffProjects: ["notes-archive"],
        })}
        now={NOW}
      />,
    );
    expect(screen.getByText("Not connected: hooks are switched off in this project.")).toBeTruthy();
    expect(screen.getByText(/The office leaves this alone/)).toBeTruthy();
    expect(screen.getByText("Used yesterday")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Copy/ })).toBeNull();
  });

  it("names a project that never reported, with its fix and the next step after Copy", async () => {
    render(
      <ConnectionsCard
        connections={view({ localProjects: [{ name: "hub-site", lastUsed: NOW - 60_000 }] })}
        now={NOW}
        clipboard={clipboard()}
      />,
    );
    expect(screen.getByText("Not connected: used on this computer but has never reported.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Copy the fix for hub-site" }));
    await waitFor(() => {
      expect(screen.getByRole("status").textContent).toContain("then start a new thread in that project");
    });
  });

  it("shows a silent environment with its real days and a cloud fix, and a never-heard one in its own words", () => {
    render(
      <ConnectionsCard
        connections={view({
          expectedEnvironments: ["Hub cloud", "Research"],
          environmentLastHeard: { "Hub cloud": NOW - 3 * DAY },
        })}
        now={NOW}
      />,
    );
    const silent = screen.getByText("Hub cloud").closest("li") as HTMLElement;
    expect(within(silent).getByText("Silent for 3 days")).toBeTruthy();
    expect(within(silent).getByText("In your cloud environment's setup script")).toBeTruthy();
    expect(within(silent).getByText("SIGNED-LINE")).toBeTruthy();
    const never = screen.getByText("Research").closest("li") as HTMLElement;
    expect(within(never).getByText("Not heard from yet")).toBeTruthy();
  });

  it("gives each of the five states its own shape, so none depends on colour", () => {
    render(
      <ConnectionsCard
        connections={view({
          computerApps: [
            { name: "A", connected: true },
            { name: "B", connected: false },
          ],
          expectedEnvironments: ["Silent env", "Fresh env", "Quiet env"],
          environmentLastHeard: { "Silent env": NOW - 4 * DAY, "Quiet env": NOW - 1000 },
          seenEnvironments: ["Seen env"],
        })}
        now={NOW}
      />,
    );
    const shapes = [...document.querySelectorAll("li[data-state]")].map((li) => [
      li.getAttribute("data-state"),
      li.querySelector("svg")?.getAttribute("data-shape"),
    ]);
    expect(Object.fromEntries(shapes)).toEqual({
      connected: "tick",
      "not-connected": "ring-dash",
      silent: "ring-clock",
      "never-heard": "ring-question",
      "not-on-list": "ring-dashed-plus",
    });
  });

  it("lists an environment that is seen but not named, with Add to my list, and does not count it", () => {
    const onAdd = vi.fn();
    render(
      <ConnectionsCard
        connections={view({ seenEnvironments: ["lab-env"], environmentLastHeard: { "lab-env": NOW - 1000 } })}
        now={NOW}
        onAddEnvironment={onAdd}
      />,
    );
    const row = screen.getByText("lab-env").closest("li") as HTMLElement;
    expect(within(row).getByText("Not on your list")).toBeTruthy();
    fireEvent.click(within(row).getByRole("button", { name: "Add to my list" }));
    expect(onAdd).toHaveBeenCalledWith("lab-env");
    expect(screen.queryByLabelText(/not connected/)).toBeNull();
  });

  it("lets you name an environment so the office can tell you if it goes quiet", () => {
    const onAdd = vi.fn();
    render(
      <ConnectionsCard
        connections={view({ computerApps: [{ name: "x", connected: false }] })}
        now={NOW}
        onAddEnvironment={onAdd}
      />,
    );
    expect(screen.getByText(/No cloud environments named yet/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Name an environment" }));
    fireEvent.change(screen.getByLabelText("Environment name"), { target: { value: "  Hub cloud " } });
    fireEvent.click(screen.getByRole("button", { name: "Add" }));
    expect(onAdd).toHaveBeenCalledWith("Hub cloud");
    fireEvent.click(screen.getByRole("button", { name: "Name an environment" }));
    fireEvent.change(screen.getByLabelText("Environment name"), { target: { value: "   " } });
    fireEvent.click(screen.getByRole("button", { name: "Add" }));
    expect(onAdd).toHaveBeenCalledTimes(1);
  });

  it("copies a cloud project's rules, shows no state mark, and previews exactly what Copy puts on the clipboard", async () => {
    const board = clipboard();
    render(
      <ConnectionsCard
        connections={view({ cloudProjects: ["Hub site"], computerApps: [{ name: "x", connected: false }] })}
        now={NOW}
        clipboard={board}
      />,
    );
    const row = screen.getByText("Hub site").closest("li") as HTMLElement;
    expect(row.getAttribute("data-state")).toBeNull();
    expect(within(row).getByText(/cloud threads do not read your personal file/)).toBeTruthy();
    const preview = within(row).getByText("What it says").closest("details") as HTMLElement;
    expect(preview.hasAttribute("open")).toBe(false);
    fireEvent.click(within(row).getByRole("button", { name: "Copy rules for Hub site" }));
    await waitFor(() => {
      expect(board.writeText).toHaveBeenCalled();
    });
    const copied = (board.writeText.mock.calls[0] as unknown as [string])[0];
    expect(copied).toBe(rulesToPaste());
    expect(preview.querySelector("pre")?.textContent).toBe(copied);
    expect(screen.getByRole("status").textContent).toContain(
      "Paste it into Hub site's instructions in Claude.",
    );
    expect(screen.getByText(/cannot see whether these are already there, so no state is shown/)).toBeTruthy();
  });

  it("copies the rules and the library line, shows the preview with the address masked, then offers Copy again", async () => {
    const board = clipboard();
    const word = "q7k2".padEnd(32, "b");
    const address = `https://relay.example/l/${word}`;
    render(
      <ConnectionsCard
        connections={view({
          cloudProjects: ["Hub site"],
          libraryAddress: address,
          computerApps: [{ name: "x", connected: false }],
        })}
        now={NOW}
        clipboard={board}
      />,
    );
    const row = screen.getByText("Hub site").closest("li") as HTMLElement;
    const button = within(row).getByRole("button", { name: "Copy rules for Hub site" });
    expect(button.textContent).toBe("Copy rules and library line");
    const preview = within(row).getByText("What gets copied for Hub site").closest("details") as HTMLElement;
    expect(preview.querySelector("pre")?.textContent).toContain(
      "Agent library: https://relay.example/l/q7k2••••••",
    );
    expect(preview.textContent).not.toContain(word);
    fireEvent.click(button);
    await waitFor(() => {
      expect(board.writeText).toHaveBeenCalledWith(rulesToPaste(address));
    });
    await waitFor(() => {
      expect(button.textContent).toBe("Copy again");
    });
  });

  it("says copy is blocked, and keeps the line selectable, when the browser refuses", async () => {
    const board = { writeText: vi.fn(() => Promise.reject(new Error("no"))) };
    render(
      <ConnectionsCard
        connections={view({ computerApps: [{ name: "Windows app", connected: false }] })}
        now={NOW}
        clipboard={board}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Copy the fix for Windows app" }));
    await waitFor(() => {
      expect(screen.getByRole("status").textContent).toContain(
        "Copy is blocked here. Select the line and copy it yourself.",
      );
    });
    expect(screen.getByText("npm run office:connect-claude").getAttribute("tabindex")).toBe("0");
  });

  it("says what it cannot see, and that folder names and times are all it reads", () => {
    render(
      <ConnectionsCard connections={view({ computerApps: [{ name: "x", connected: false }] })} now={NOW} />,
    );
    expect(screen.getByText(/Folder names and times only/)).toBeTruthy();
    expect(screen.getByText(/never named or heard from cannot be listed/)).toBeTruthy();
  });

  describe("the cloud projects and the rules block (report-project-name-for-every-thread)", () => {
    it("names the projects that still need the rules, each with Copy", () => {
      render(
        <ConnectionsCard
          connections={view({ cloudProjects: ["unknown"] })}
          now={NOW}
          clipboard={clipboard()}
        />,
      );
      fireEvent.click(screen.getByRole("button", { name: /^Show all/ }));
      expect(screen.getByText("These projects still need the rules: Other work")).toBeTruthy();
      expect(screen.getByRole("button", { name: "Copy rules for Other work" })).toBeTruthy();
    });

    it("says the rules are current for a project that states its name, with no Copy", () => {
      render(
        <ConnectionsCard
          connections={view({ cloudProjects: ["Next game"], cloudProjectsStatingName: ["Next game"] })}
          now={NOW}
        />,
      );
      fireEvent.click(screen.getByRole("button", { name: /^Show all/ }));
      const row = screen.getByText("Next game").closest("li") as HTMLElement;
      expect(within(row).getByText(/rules are in place/)).toBeTruthy();
      expect(within(row).queryByRole("button", { name: /Copy rules/ })).toBeNull();
      expect(screen.queryByText(/still need the rules/)).toBeNull();
    });

    it("says the office cannot tell for a project it knows nothing comparable about, and shows no mark", () => {
      render(<ConnectionsCard connections={view({ cloudProjects: ["Hub site"] })} now={NOW} />);
      fireEvent.click(screen.getByRole("button", { name: /^Show all/ }));
      const row = screen.getByText("Hub site").closest("li") as HTMLElement;
      expect(
        within(row).getByText(/cannot read this project's instructions, so it cannot tell/),
      ).toBeTruthy();
      expect(row.getAttribute("data-state")).toBeNull();
      expect(screen.queryByText(/still need the rules/)).toBeNull();
    });
  });
});

describe("the release group in the Connections card (rosa-connect-new-repos)", () => {
  const lines = [
    { repo: "o/next-game", text: "Release: install Rosa's App on this project", look: "look", opens: true },
  ] as const;

  it("shows the release lines even when everything else is connected, and opens a project's card on a tap", () => {
    const onOpen = vi.fn();
    render(<ConnectionsCard connections={view()} now={NOW} release={{ lines, onOpen }} />);
    fireEvent.click(screen.getByRole("button", { name: /next-game: Release: install/ }));
    expect(onOpen).toHaveBeenCalledWith("o/next-game");
  });

  it("shows no release group when there are no lines", () => {
    render(<ConnectionsCard connections={view()} now={NOW} release={{ lines: [] }} />);
    expect(screen.queryByText("Projects: release")).toBeNull();
  });
});
