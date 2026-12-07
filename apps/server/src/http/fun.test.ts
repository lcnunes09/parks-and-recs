import { afterEach, describe, expect, it } from "vitest";
import type { OfficeApp } from "./office-app.ts";
import { eventually, liveOffice, openLiveWindow } from "../test-support/live-office.ts";

const apps: OfficeApp[] = [];
afterEach(async () => {
  for (const app of apps.splice(0)) await app.close();
});

describe("the fun budget over the live window", () => {
  it("The page cannot ask: a window's request for model-written lines is ignored, and nothing is called", async () => {
    const office = await liveOffice();
    apps.push(office.app);
    const window = await openLiveWindow(office.port);
    await eventually(() => {
      expect(window.received).toHaveLength(1);
    });

    window.socket.send(
      JSON.stringify({
        type: "banter",
        id: "b1",
        spot: "café",
        speakers: ["builder", "reviewer"],
        moods: ["happy", "tired"],
      }),
    );
    await new Promise((resolve) => setTimeout(resolve, 50));

    // The office has no way to call the model for a window: it only answers its own meetings (office-life).
    expect(window.received).toHaveLength(1);
  });

  it("sends the report with the picture, then each office line and each change", async () => {
    let used = 0;
    const office = await liveOffice({
      team: [],
      budget: () => ({
        on: true,
        today: {
          fun: used,
          funTotal: 20_000,
          growth: 0,
          growthTotal: 5_000,
          bonus: 0,
          bonusTotal: 2_000,
          month: used,
        },
      }),
    });
    apps.push(office.app);
    const window = await openLiveWindow(office.port);
    await eventually(() => {
      expect(window.received[0]).toMatchObject({ type: "snapshot", budget: { on: true, today: { fun: 0 } } });
    });

    used = 150;
    office.bus.publish({ kind: "budget_changed" });
    office.bus.publish({
      kind: "office_said",
      line: { from: "builder", text: "A good day.", kind: "growth" },
    });

    await eventually(() => {
      expect(window.received.slice(1)).toMatchObject([
        { type: "budget", budget: { today: { fun: 150 } } },
        { type: "say", from: "builder", text: "A good day.", kind: "growth" },
      ]);
    });
    window.socket.close();
  });
});
