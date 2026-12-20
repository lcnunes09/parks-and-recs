import { describe, expect, it } from "vitest";
import { named } from "../test-support/rows.ts";
import { countLine, inLineWords, roleNameFor, teammateRole } from "./queue.ts";

const MIN = 60_000;
const NOW = Date.UTC(2026, 11, 8, 17, 0);
const leo = named("builder", "Leo", "Builder", { state: "idle" });
const nova = {
  ...named("extra:nova", "Nova", "Extra teammate", { state: "thinking" }),
  extra: { name: "Nova", desk: [], look: {}, skill: "builder" },
};
const rows = [leo, nova];

describe("who a role is (seat-threads-by-role)", () => {
  it("names a role by its teammate's title, else by its id in plain words", () => {
    expect(roleNameFor("builder", rows)).toBe("Builder");
    expect(roleNameFor("release-keeper", rows)).toBe("Release keeper");
  });

  it("marks a hired extra with its role", () => {
    expect(teammateRole(leo, rows)).toBe("Builder");
    expect(teammateRole(nova, rows)).toBe("Extra Builder");
  });
});

describe("an extra's role in every screen's words", () => {
  it("says 'Extra Builder', and 'Extra, role not known' only when no role is known", () => {
    const noRole = { ...nova, extra: {} };
    expect(teammateRole(noRole, rows)).toBe("Extra, role not known");
  });
});

describe("waiting in line", () => {
  const thread = (since: number) => ({ sessionId: "s", project: "p", skill: "builder", since });

  it("says how long and for whom, and that the first is first in line", () => {
    expect(inLineWords(thread(NOW - 14 * MIN), 1, NOW, rows)).toBe(
      "Waiting 14 min for a Builder · first in line",
    );
  });

  it("counts the places after the first", () => {
    expect(inLineWords(thread(NOW - MIN), 2, NOW, rows)).toBe("Waiting 1 min for a Builder · 2nd in line");
    expect(inLineWords(thread(NOW), 3, NOW, rows)).toBe("Waiting under a minute for a Builder · 3rd in line");
    expect(inLineWords(thread(NOW - 125 * MIN), 4, NOW, rows)).toBe(
      "Waiting 2 h 5 min for a Builder · 4th in line",
    );
  });
});

describe("the count line", () => {
  it("counts the teammates, the hired extras and the threads in line", () => {
    expect(countLine(9, 1, 1)).toBe("9 teammates · 1 extra · 1 waiting in line");
    expect(countLine(1, 0, 0)).toBe("1 teammate");
    expect(countLine(9, 2, 3)).toBe("9 teammates · 2 extras · 3 waiting in line");
  });
});
