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
});
