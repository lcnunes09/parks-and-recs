import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { HearingLine } from "./HearingLine.tsx";

describe("the line about cloud threads heard", () => {
  it("says what was heard and what is not drawn", () => {
    render(
      <HearingLine
        hearing={{
          heard: 2,
          hidden: { quiet: 1, chat: 0 },
          projects: [{ project: "hub", heard: 2, hidden: 1 }],
          silent: [{ project: "next-game", lastHeardAt: 0 }],
        }}
        names={{}}
        hiddenByChoice={{ projects: ["Garden"], threads: 2 }}
        now={7 * 3_600_000}
      />,
    );
    const line = screen.getByLabelText("Cloud threads heard in the last hour");
    expect(line.textContent).toBe(
      "In the last hour the office heard 2 cloud threads: hub 2. Not drawn: 1 quiet for 30 minutes or more, 2 hidden by your project choice (Garden).No cloud thread heard from next-game in 7 hours.",
    );
  });
});
