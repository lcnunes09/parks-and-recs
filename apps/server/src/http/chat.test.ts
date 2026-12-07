import { afterEach, describe, expect, it } from "vitest";
import type { ChatLine } from "@parks-and-recs/core";
import type { OfficeApp } from "./office-app.ts";
import { eventually, liveOffice, openLiveWindow } from "../test-support/live-office.ts";

const apps: OfficeApp[] = [];
afterEach(async () => {
  for (const app of apps.splice(0)) await app.close();
});

const TODAY: ChatLine[] = [
  { at: 1, from: "builder", text: "Thinking", kind: "work" },
  { at: 2, from: "builder", text: "Leo went to the café", kind: "life" },
];

describe("the office's chat in the windows", () => {
  it("A reload keeps the chat: a window that opens gets today's newest lines in the snapshot", async () => {
    const office = await liveOffice({ chat: { newest: () => TODAY } });
    apps.push(office.app);
    const { received } = await openLiveWindow(office.port);

    await eventually(() => {
      expect(received[0]).toMatchObject({ type: "snapshot", chat: TODAY });
    });
  });

  it("every open window gets each new line", async () => {
    const office = await liveOffice({ chat: { newest: () => [] } });
    apps.push(office.app);
    const one = await openLiveWindow(office.port);
    const two = await openLiveWindow(office.port);
    await eventually(() => {
      expect(one.received).toHaveLength(1);
      expect(two.received).toHaveLength(1);
    });

    const line: ChatLine = { at: 3, from: "reviewer", text: "I have a reply for you", kind: "work" };
    office.bus.publish({ kind: "chat_said", line });

    await eventually(() => {
      expect(one.received[1]).toEqual({ type: "chat", line });
      expect(two.received[1]).toEqual({ type: "chat", line });
    });
  });

  it("an office without a chat sends none in the snapshot", async () => {
    const office = await liveOffice();
    apps.push(office.app);
    const { received } = await openLiveWindow(office.port);

    await eventually(() => {
      expect(received).toHaveLength(1);
    });
    expect(received[0]).not.toHaveProperty("chat");
  });
});
