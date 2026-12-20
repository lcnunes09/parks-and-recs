import { afterEach, describe, expect, it, vi } from "vitest";
import {
  BACKOFF_MAX_MS,
  BACKOFF_START_MS,
  PING_EVERY_MS,
  RelayListener,
  type LineHandlers,
  type LineSocket,
} from "./relay-listener.ts";

afterEach(() => {
  vi.useRealTimers();
});

/** A pretend relay line: the test decides when it opens, speaks or closes. */
function lines() {
  const opened: { handlers: LineHandlers; sent: string[]; closed: boolean }[] = [];
  const open = (handlers: LineHandlers): LineSocket => {
    const line = { handlers, sent: [] as string[], closed: false };
    opened.push(line);
    return {
      send: (text) => line.sent.push(text),
      close: () => {
        line.closed = true;
      },
    };
  };
  return { opened, open };
}

function listener() {
  const { opened, open } = lines();
  const news: number[] = [];
  const changes: boolean[] = [];
  const l = new RelayListener({
    open,
    onNews: (seq) => news.push(seq),
    onChange: (up) => changes.push(up),
  });
  return { l, opened, news, changes };
}

describe("RelayListener hired-list news", () => {
  it("says the hired list changed, and is not mistaken for a note", () => {
    const { opened, open } = lines();
    const news: number[] = [];
    let hires = 0;
    const l = new RelayListener({
      open,
      onNews: (seq) => news.push(seq),
      onHiresNews: () => (hires += 1),
      onChange: () => undefined,
    });
    l.start();
    opened[0]?.handlers.onOpen();

    opened[0]?.handlers.onMessage('{"hires": 4}');
    opened[0]?.handlers.onMessage('{"hires": "x"}');

    expect(hires).toBe(1);
    expect(news).toEqual([]);
  });
});

describe("RelayListener release request news", () => {
  it("says there are release requests to read, and is not mistaken for a note or the hired list", () => {
    const { opened, open } = lines();
    const news: number[] = [];
    let asks = 0;
    let hires = 0;
    const l = new RelayListener({
      open,
      onNews: (seq) => news.push(seq),
      onHiresNews: () => (hires += 1),
      onReleaseRequestsNews: () => (asks += 1),
      onChange: () => undefined,
    });
    l.start();
    opened[0]?.handlers.onOpen();

    opened[0]?.handlers.onMessage('{"releaseRequests": 2}');
    opened[0]?.handlers.onMessage('{"releaseRequests": "x"}');

    expect(asks).toBe(1);
    expect(hires).toBe(0);
    expect(news).toEqual([]);
  });
});

describe("RelayListener", () => {
  it("opens the line at once and says so when it is up", () => {
    const { l, opened, changes } = listener();
    l.start();
    expect(opened).toHaveLength(1);
    expect(l.up).toBe(false);
    opened[0]?.handlers.onOpen();
    expect(l.up).toBe(true);
    expect(changes).toEqual([true]);
    l.stop();
  });

  it("passes on the number of each piece of news, and ignores anything that is not news", () => {
    const { l, opened, news } = listener();
    l.start();
    const { handlers } = opened[0] ?? { handlers: undefined };
    handlers?.onOpen();
    handlers?.onMessage('{"seq":4}');
    handlers?.onMessage("pong");
    handlers?.onMessage("not json {");
    handlers?.onMessage('{"seq":"4"}');
    handlers?.onMessage('{"seq":-1}');
    handlers?.onMessage('{"other":1}');
    handlers?.onMessage("null");
    handlers?.onMessage('{"seq":9}');
    expect(news).toEqual([4, 9]);
    l.stop();
  });

  it("when the line closes, says so and opens it again after 1 s, then 2 s, 4 s, up to a minute", () => {
    vi.useFakeTimers();
    const { l, opened, changes } = listener();
    l.start();
    opened[0]?.handlers.onOpen();
    opened[0]?.handlers.onClose();
    expect(changes).toEqual([true, false]);
    expect(opened).toHaveLength(1);

    vi.advanceTimersByTime(BACKOFF_START_MS - 1);
    expect(opened).toHaveLength(1);
    vi.advanceTimersByTime(1);
    expect(opened).toHaveLength(2);

    // never opened: every try waits twice as long as the last
    opened[1]?.handlers.onClose();
    vi.advanceTimersByTime(2 * BACKOFF_START_MS);
    expect(opened).toHaveLength(3);
    opened[2]?.handlers.onClose();
    vi.advanceTimersByTime(4 * BACKOFF_START_MS);
    expect(opened).toHaveLength(4);

    for (let attempt = 3; attempt < 12; attempt += 1) {
      opened.at(-1)?.handlers.onClose();
      vi.advanceTimersByTime(BACKOFF_MAX_MS);
    }
    const before = opened.length;
    opened.at(-1)?.handlers.onClose();
    vi.advanceTimersByTime(BACKOFF_MAX_MS - 1);
    expect(opened).toHaveLength(before);
    vi.advanceTimersByTime(1);
    expect(opened).toHaveLength(before + 1);
    l.stop();
  });

  it("starts from 1 s again once a line has opened", () => {
    vi.useFakeTimers();
    const { l, opened } = listener();
    l.start();
    opened[0]?.handlers.onClose();
    vi.advanceTimersByTime(BACKOFF_START_MS);
    opened[1]?.handlers.onClose();
    vi.advanceTimersByTime(2 * BACKOFF_START_MS);
    opened[2]?.handlers.onOpen();
    opened[2]?.handlers.onClose();
    vi.advanceTimersByTime(BACKOFF_START_MS);
    expect(opened).toHaveLength(4);
    l.stop();
  });

  it("says nothing about a line that never opened (a relay that does not offer one yet)", () => {
    vi.useFakeTimers();
    const { l, opened, changes } = listener();
    l.start();
    opened[0]?.handlers.onClose();
    vi.advanceTimersByTime(BACKOFF_START_MS);
    opened[1]?.handlers.onClose();
    expect(changes).toEqual([]);
    l.stop();
  });

  it("keeps the line alive with a ping, and gives up on a line that stops answering", () => {
    vi.useFakeTimers();
    const { l, opened, changes } = listener();
    l.start();
    opened[0]?.handlers.onOpen();
    vi.advanceTimersByTime(PING_EVERY_MS);
    expect(opened[0]?.sent).toEqual(["ping"]);
    opened[0]?.handlers.onMessage("pong");
    vi.advanceTimersByTime(PING_EVERY_MS);
    expect(opened[0]?.sent).toEqual(["ping", "ping"]);
    expect(opened[0]?.closed).toBe(false);

    // a ping with no answer in a whole interval: the line is dead, whatever it says
    vi.advanceTimersByTime(PING_EVERY_MS);
    expect(opened[0]?.closed).toBe(true);
    expect(changes).toEqual([true, false]);
    vi.advanceTimersByTime(BACKOFF_START_MS);
    expect(opened).toHaveLength(2);
    l.stop();
  });

  it("a closing line that reports twice is still one drop", () => {
    vi.useFakeTimers();
    const { l, opened, changes } = listener();
    l.start();
    opened[0]?.handlers.onOpen();
    opened[0]?.handlers.onClose();
    opened[0]?.handlers.onClose();
    vi.advanceTimersByTime(BACKOFF_START_MS * 10);
    expect(changes).toEqual([true, false]);
    expect(opened).toHaveLength(2);
    l.stop();
  });

  it("stops for good: closes the line and never opens another", () => {
    vi.useFakeTimers();
    const { l, opened } = listener();
    l.start();
    opened[0]?.handlers.onOpen();
    l.stop();
    expect(opened[0]?.closed).toBe(true);
    opened[0]?.handlers.onClose();
    vi.advanceTimersByTime(BACKOFF_MAX_MS * 2);
    expect(opened).toHaveLength(1);
  });
});
