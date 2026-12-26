import { describe, expect, it } from "vitest";
import {
  connectCard,
  connectionLine,
  parseConnectCards,
  releaseLines,
  type ConnectCardView,
  type ConnectCode,
} from "./release-connect.ts";

const waiting = (change: Partial<ConnectCardView> = {}): ConnectCardView => ({
  repo: "o/next-game",
  kind: "waiting",
  checkedAt: 1_000,
  asks: 1,
  since: 500,
  installed: "missing",
  list: "missing",
  rule: "unknown",
  missing: "not-installed",
  installUrl: "https://github.com/apps/rosa/installations/new",
  ...change,
});

describe("parseConnectCards (a strict read of what the office sent)", () => {
  it("keeps a good card field by field and drops anything else", () => {
    const parsed = parseConnectCards([
      { ...waiting(), extra: "x", token: "ghp_secret" },
      { repo: "../bad", kind: "waiting", checkedAt: 1 },
      { repo: "o/r", kind: "elsewhere", checkedAt: 1 },
      7,
    ]);
    expect(parsed).toEqual([waiting()]);
  });

  it("refuses a button address that is not on github.com", () => {
    expect(
      parseConnectCards([waiting({ installUrl: "https://evil.example/x" })])[0]?.installUrl,
    ).toBeUndefined();
  });

  it("refuses an unknown missing code or piece state", () => {
    expect(parseConnectCards([{ ...waiting(), missing: "boom" }])).toEqual([]);
    expect(parseConnectCards([{ ...waiting(), installed: "maybe" }])).toEqual([]);
  });

  it("reads a connected card", () => {
    const card = { repo: "o/r", kind: "connected", checkedAt: 9, addedToList: true, madeRule: false };
    expect(parseConnectCards([card])).toEqual([card]);
  });

  it("is empty for anything that is not a list", () => {
    expect(parseConnectCards(undefined)).toEqual([]);
    expect(parseConnectCards("x")).toEqual([]);
  });
});

describe("connectCard (the words of the drawing)", () => {
  it("A: install not seen: one step is left and it is yours, one button, rows Not yet / After step 1", () => {
    const view = connectCard(waiting());
    expect(view.headline).toBe("One step is left, and it is yours");
    expect(view.text).toBe("Install Rosa's App on next-game on GitHub. The office does the rest after that.");
    expect(view.rows.map((r) => [r.label, r.word, r.state])).toEqual([
      ["Rosa's App installed", "Not yet", "todo"],
      ["On the release list", "After step 1", "todo"],
      ["Main-line rule", "After step 1", "todo"],
    ]);
    expect(view.button).toEqual({
      text: "Open GitHub to install Rosa's App",
      href: "https://github.com/apps/rosa/installations/new",
    });
    expect(view.hint).toBe("Choose “Only select repositories” and tick next-game.");
    expect(view.canNotNow).toBe(true);
  });

  it("B: install seen, the office is working on the list", () => {
    const view = connectCard(waiting({ installed: "ok", missing: "not-listed", rule: "unknown" }));
    expect(view.headline).toBe("The office is finishing the setup");
    expect(view.text).toBe(
      "Nothing for you to do. The release list and the main-line rule are being set up.",
    );
    expect(view.rows.map((r) => r.word)).toEqual([
      "In place",
      "The office does this",
      "The office does this",
    ]);
    expect(view.button).toBeUndefined();
    expect(view.canNotNow).toBe(false);
  });

  it("C: on the list, the office is making the rule", () => {
    const view = connectCard(waiting({ installed: "ok", list: "ok", rule: "missing", missing: "no-rule" }));
    expect(view.text).toBe("The project is on the release list. The office is setting the main-line rule.");
    expect(view.rows.map((r) => r.word)).toEqual(["In place", "In place", "The office does this"]);
  });

  const stop = (missing: ConnectCode) =>
    connectCard(waiting({ installed: "ok", list: "ok", rule: "missing", missing }));

  it("D: no usable sign-in, with a link to add the rule by hand", () => {
    const view = stop("no-sign-in");
    expect(view.headline).toBe("The rule could not be made");
    expect(view.rows[2]?.word).toBe("Needs a look");
    expect(view.link).toEqual({
      text: "Add the rule by hand in GitHub ↗",
      href: "https://github.com/o/next-game/settings/rules/new",
    });
    expect(view.button).toBeUndefined();
  });

  it("E: free plan, one link, the row says it cannot be made here", () => {
    const view = stop("plan-blocks-rule");
    expect(view.headline).toBe("Rules are not available here");
    expect(view.rows[2]?.word).toBe("Cannot be made here");
    expect(view.link?.text).toBe("How GitHub rules work ↗");
    expect(view.link?.href).toMatch(/^https:\/\/docs\.github\.com\//);
  });

  it("F: a different rule exists, and G: the rule lets the App skip it; both open the rules page", () => {
    expect(stop("other-rule").headline).toBe("This project already has a main-line rule");
    expect(stop("rule-skippable").headline).toBe("The main-line rule needs a change from you");
    for (const code of ["other-rule", "rule-skippable"] as const) {
      expect(stop(code).link).toEqual({
        text: "Open the rule ↗",
        href: "https://github.com/o/next-game/settings/rules",
      });
      expect(stop(code).rows[2]?.word).toBe("Needs a look");
    }
  });

  it("H: connected says what the office did and keeps one quiet link to undo the rule in GitHub", () => {
    const view = connectCard({
      repo: "o/next-game",
      kind: "connected",
      checkedAt: 1,
      addedToList: true,
      madeRule: true,
    });
    expect(view.headline).toBe("Connected");
    expect(view.text).toBe(
      "next-game can ask for a release. The office added it to the release list and made the main-line rule. Changes now reach the main line only through pull requests.",
    );
    expect(view.rows.every((r) => r.word === "In place")).toBe(true);
    expect(view.link).toEqual({
      text: "Undo the rule in GitHub ↗",
      href: "https://github.com/o/next-game/settings/rules",
    });
    expect(view.note).toBe(
      "The waiting request went on by itself. Releasing still needs your press in the office.",
    );
  });

  it("H: says only what the office really did", () => {
    const view = connectCard({
      repo: "o/r",
      kind: "connected",
      checkedAt: 1,
      addedToList: false,
      madeRule: false,
    });
    expect(view.text).toBe(
      "r can ask for a release. Changes now reach the main line only through pull requests.",
    );
  });

  it("never builds an address from a project name that is not a plain owner/name", () => {
    const view = connectCard(
      waiting({ repo: "o/../x", installed: "ok", list: "ok", rule: "missing", missing: "no-sign-in" }),
    );
    expect(view.link).toBeUndefined();
  });
});

describe("connectionLine (the Connections card's words, from the refusal's)", () => {
  it("uses one sentence per code and 'connected' for a finished project", () => {
    expect(connectionLine(waiting())).toBe("Release: install Rosa's App on this project");
    expect(connectionLine(waiting({ missing: "not-connected" }))).toBe(
      "Release: install Rosa's App on this project",
    );
    expect(connectionLine(waiting({ installed: "ok", missing: "not-listed" }))).toBe(
      "Release: the office is adding this project",
    );
    expect(
      connectionLine(waiting({ installed: "ok", list: "ok", rule: "missing", missing: "no-rule" })),
    ).toBe("Release: the office is setting the main-line rule");
    expect(connectionLine(waiting({ missing: "rule-skippable" }))).toBe(
      "Release: remove Rosa's App from the rule's skip list",
    );
    expect(connectionLine({ repo: "o/r", kind: "connected", checkedAt: 1 })).toBe("Release: connected");
  });
});

describe("releaseLines (the Connections card's release group)", () => {
  const connected: ConnectCardView = { repo: "o/done", kind: "connected", checkedAt: 1, addedToList: true };
  it("puts what is not connected first, then what finished, then the other listed projects", () => {
    const lines = releaseLines(
      [
        connected,
        waiting(),
        waiting({ repo: "o/side", installed: "ok", missing: "no-rule", list: "ok", rule: "missing" }),
      ],
      ["o/parks", "o/done"],
    );
    expect(lines.map((l) => [l.repo, l.text, l.look, l.opens])).toEqual([
      ["o/next-game", "Release: install Rosa's App on this project", "look", true],
      ["o/side", "Release: the office is setting the main-line rule", "wait", true],
      ["o/done", "Release: connected", "done", true],
      ["o/parks", "Release: connected", "done", false],
    ]);
  });

  it("is empty when nothing is listed and nothing waits", () => {
    expect(releaseLines([], [])).toEqual([]);
  });
});
