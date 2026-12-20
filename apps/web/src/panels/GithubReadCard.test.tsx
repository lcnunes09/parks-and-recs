import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { PullRequestReading } from "@parks-and-recs/core";
import { GithubReadCard } from "./GithubReadCard.tsx";

const reading = (over: Partial<PullRequestReading>): PullRequestReading => ({
  status: "connected",
  records: [],
  hasToken: true,
  repos: [{ repo: "me/office", source: "clone", state: "read" }],
  ...over,
});

describe("The GitHub reading card", () => {
  it("shows nothing when this office does not tell which repositories it reads", () => {
    const { container } = render(<GithubReadCard reading={{ status: "not_connected", records: [] }} />);
    expect(container.textContent).toBe("");
  });

  it("lists each repository with whether it is read, and where it came from", () => {
    render(
      <GithubReadCard
        reading={reading({
          repos: [
            { repo: "me/office", source: "clone", state: "read" },
            { repo: "acme/hub", source: "added", state: "refused" },
            { repo: "x/y", source: "added", state: "not-yet" },
          ],
        })}
      />,
    );
    const list = screen.getByRole("list", { name: "Repositories" });
    const items = within(list).getAllByRole("listitem");
    expect(items[0]?.textContent).toMatch(/me\/office.*Read.*this clone/);
    expect(items[1]?.textContent).toMatch(/acme\/hub.*Not read.*cannot see/);
    expect(items[2]?.textContent).toMatch(/x\/y.*Waiting/);
  });

  it("says what is missing when there is no read token, and points at the steps", () => {
    render(<GithubReadCard reading={reading({ hasToken: false, status: "not_connected" })} />);
    expect(screen.getByText(/no read token/i)).toBeDefined();
    expect(screen.getByText(/docs\/github-read-token\.md/)).toBeDefined();
  });

  it("says no repository is read, and gives the one command that adds one", () => {
    render(<GithubReadCard reading={reading({ repos: [] })} />);
    expect(screen.getByText(/No repository is read yet/)).toBeDefined();
    expect(screen.getByText("npm run office:github-repos -- add owner/name")).toBeDefined();
  });

  it("always offers the add command", () => {
    render(<GithubReadCard reading={reading({})} />);
    expect(screen.getByText("npm run office:github-repos -- add owner/name")).toBeDefined();
  });

  it("names the repositories found on this computer but not read, with the one command that adds them", () => {
    render(<GithubReadCard reading={reading({ found: ["acme/hub", "acme/tools"] })} />);
    const list = screen.getByRole("list", { name: "Found on this computer" });
    expect(
      within(list)
        .getAllByRole("listitem")
        .map((li) => li.textContent),
    ).toEqual(["acme/hub", "acme/tools"]);
    expect(screen.getByText("npm run office:github-repos")).toBeDefined();
  });

  it("shows no found list when there is nothing new on this computer", () => {
    render(<GithubReadCard reading={reading({ found: [] })} />);
    expect(screen.queryByRole("list", { name: "Found on this computer" })).toBeNull();
  });

  describe("the quiet status line", () => {
    const status = () => screen.getByLabelText("Reading state").textContent;

    it("counts the repositories and says when it last checked", () => {
      const checkedAt = new Date(2026, 11, 20, 14, 5).getTime();
      render(
        <GithubReadCard
          reading={reading({
            checkedAt,
            repos: [
              { repo: "me/office", source: "clone", state: "read" },
              { repo: "me/library", source: "added", state: "read" },
            ],
          })}
        />,
      );
      expect(status()).toMatch(/Reading pull request state: 2 repositories, last checked/);
      expect(status()).toMatch(/14:05|2:05/);
    });

    it("uses the singular for one repository", () => {
      render(<GithubReadCard reading={reading({ checkedAt: Date.now() })} />);
      expect(status()).toMatch(/1 repository,/);
    });

    it("says why it is not reading", () => {
      const cases: Array<[NonNullable<PullRequestReading["problem"]>, RegExp]> = [
        ["no-token", /no read token/i],
        ["no-repos", /no repository/i],
        ["refused", /token cannot see/i],
        ["unreachable", /could not reach GitHub/i],
      ];
      for (const [problem, words] of cases) {
        const { unmount } = render(
          <GithubReadCard reading={reading({ status: "not_connected", problem, checkedAt: Date.now() })} />,
        );
        expect(status()).toMatch(words);
        unmount();
      }
    });

    it("says it has not checked yet before the first read", () => {
      render(<GithubReadCard reading={reading({})} />);
      expect(status()).toMatch(/not checked yet/i);
    });
  });
});

describe("The note about checks that cannot be read (show-pull-request-health)", () => {
  it("shows nothing when checks can be read everywhere", () => {
    const { container } = render(<GithubReadCard reading={reading({})} />);
    expect(container.querySelector(".checks-note")).toBeNull();
  });

  it("names the repositories, says what can still show, and says how to allow it, as one quiet note", () => {
    const { container } = render(
      <GithubReadCard reading={reading({ checksUnreadable: ["me/office", "acme/hub"] })} />,
    );
    const notes = container.querySelectorAll(".checks-note");
    expect(notes).toHaveLength(1);
    const text = notes[0]?.textContent ?? "";
    expect(text).toContain("me/office");
    expect(text).toContain("acme/hub");
    expect(text).toContain("Needs an update from main");
    expect(text).toContain("Checks running");
    expect(text).toContain("docs/github-read-token.md");
    expect(notes[0]?.getAttribute("role")).toBeNull();
  });
});
