import { describe, expect, it } from "vitest";
import { browserSocket, liveUrl } from "./browser-socket.ts";

describe("liveUrl", () => {
  it("uses the page's own host and port", () => {
    expect(liveUrl({ protocol: "http:", host: "localhost:4317" })).toBe("ws://localhost:4317/live");
    expect(liveUrl({ protocol: "https:", host: "office.local" })).toBe("wss://office.local/live");
  });
});

describe("browserSocket", () => {
  it("passes open, text messages and close codes on, and sends and closes", () => {
    const calls: string[] = [];
    const made: EventTarget[] = [];
    class FakeWebSocket extends EventTarget {
      constructor(url: string) {
        super();
        calls.push(`new ${url}`);
        made.push(this);
      }
      send(text: string) {
        calls.push(`send ${text}`);
      }
      close() {
        calls.push("close");
      }
    }
    const open = browserSocket(FakeWebSocket as unknown as typeof WebSocket);
    const socket = open("ws://x/live", {
      onOpen: () => calls.push("open"),
      onMessage: (text) => calls.push(`message ${text}`),
      onClose: (code) => calls.push(`closed ${String(code)}`),
    });
    const fake = made[0];
    if (!fake) throw new Error("no socket made");

    fake.dispatchEvent(new Event("open"));
    socket.send("key");
    fake.dispatchEvent(new MessageEvent("message", { data: "hello" }));
    fake.dispatchEvent(new MessageEvent("message", { data: new Blob(["binary"]) }));
    fake.dispatchEvent(new CloseEvent("close", { code: 1006 }));
    socket.close();

    expect(calls).toEqual(["new ws://x/live", "open", "send key", "message hello", "closed 1006", "close"]);
  });
});
