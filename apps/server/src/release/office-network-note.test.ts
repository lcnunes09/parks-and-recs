import { describe, expect, it } from "vitest";
import {
  logWithOfficeNote,
  officeNetworkNote,
  watchBusyPauses,
  type OfficeProbe,
} from "./office-network-note.ts";

const probe = (over: Partial<OfficeProbe> = {}): OfficeProbe => ({
  lookup: () => Promise.resolve([]),
  now: () => 0,
  longestPauseMs: () => 0,
  ...over,
});

describe("officeNetworkNote", () => {
  it("says how long the name lookup took and the longest busy pause since the office started", async () => {
    let t = 1_000;
    const note = await officeNetworkNote(
      probe({
        lookup: () => {
          t += 42;
          return Promise.resolve([]);
        },
        now: () => t,
        longestPauseMs: () => 1234.6,
      }),
    );
    expect(note).toContain("looking up api.github.com took 42 ms");
    expect(note).toContain("longest busy pause since the office started was 1235 ms");
  });

  it("says the lookup failed, with its code only", async () => {
    const note = await officeNetworkNote(
      probe({
        lookup: () => Promise.reject(Object.assign(new Error("getaddrinfo SECRET"), { code: "EAI_AGAIN" })),
      }),
    );
    expect(note).toContain("failed after");
    expect(note).toContain("(EAI_AGAIN)");
    expect(note).not.toContain("SECRET");
  });

  it("stops waiting for a lookup that never answers", async () => {
    const note = await officeNetworkNote(probe({ lookup: () => new Promise(() => undefined) }), 20);
    expect(note).toContain("had not finished after 20 ms");
  });

  it("never throws, even when the probe itself breaks", async () => {
    const note = await officeNetworkNote(
      probe({
        longestPauseMs: () => {
          throw new Error("meter broke");
        },
      }),
    );
    expect(note).toBe("Inside the office: the check itself could not run.");
  });
});

describe("logWithOfficeNote", () => {
  const settle = (ms = 60): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

  it("writes the line at once, then the note", async () => {
    const lines: string[] = [];
    const say = logWithOfficeNote((l) => lines.push(l), probe(), 20);
    say("Rosa could not read o/r.");
    expect(lines).toEqual(["Rosa could not read o/r."]);
    await settle();
    expect(lines).toHaveLength(2);
    expect(lines[1]).toContain("Inside the office");
  });

  it("still writes the line when the lookup hangs, and the note after the limit", async () => {
    const lines: string[] = [];
    const say = logWithOfficeNote(
      (l) => lines.push(l),
      probe({ lookup: () => new Promise(() => undefined) }),
      20,
    );
    say("line");
    expect(lines).toEqual(["line"]);
    await settle();
    expect(lines[1]).toContain("had not finished");
  });

  it("cannot reject or throw when the log or the probe throws", async () => {
    const unhandled: unknown[] = [];
    const catcher = (e: unknown): void => {
      unhandled.push(e);
    };
    process.on("unhandledRejection", catcher);
    try {
      const broken = logWithOfficeNote(() => {
        throw new Error("terminal closed");
      }, probe());
      expect(() => {
        broken("x");
      }).not.toThrow();
      let calls = 0;
      const second = logWithOfficeNote(
        () => {
          calls += 1;
          if (calls === 2) throw new Error("terminal closed later");
        },
        probe({
          longestPauseMs: () => {
            throw new Error("meter broke");
          },
        }),
        20,
      );
      second("y");
      await settle();
      expect(unhandled).toEqual([]);
    } finally {
      process.off("unhandledRejection", catcher);
    }
  });
});

describe("watchBusyPauses", () => {
  it("tells the terminal when the office stopped answering for a long time, and when", () => {
    const lines: string[] = [];
    let tick: () => void = () => undefined;
    let clock = 1_000_000;
    const stop = watchBusyPauses({
      log: (line) => lines.push(line),
      now: () => clock,
      every: (run) => {
        tick = run;
        return () => undefined;
      },
      stamp: () => "10:15:00",
    });
    clock += 1_000;
    tick();
    expect(lines).toEqual([]);
    clock += 47_000;
    tick();
    expect(lines).toEqual(["The office stopped answering for 46 s, ending at 10:15:00."]);
    stop();
  });
});

describe("watchBusyPauses naming the job", () => {
  it("adds the busiest named job of the pause, or says none is known", () => {
    const lines: string[] = [];
    let tick: () => void = () => undefined;
    let clock = 1_000_000;
    let blame: string | undefined = "relay notes page (47 s)";
    watchBusyPauses({
      log: (line) => lines.push(line),
      now: () => clock,
      every: (run) => {
        tick = run;
        return () => undefined;
      },
      stamp: () => "10:15:00",
      blame: () => blame,
    });
    clock += 48_000;
    tick();
    expect(lines.at(-1)).toBe(
      "The office stopped answering for 47 s, ending at 10:15:00. Busiest named job in it: relay notes page (47 s).",
    );
    blame = undefined;
    clock += 48_000;
    tick();
    expect(lines.at(-1)).toContain("No named job accounts for it");
  });
});
