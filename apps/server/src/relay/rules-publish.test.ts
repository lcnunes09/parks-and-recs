import { describe, expect, it } from "vitest";
import { createRulesPublishRunner } from "./rules-publish.ts";

const deferred = () => {
  let done = () => {};
  const promise = new Promise<void>((resolve) => {
    done = resolve;
  });
  return { promise, done };
};

describe("starting the rules publishing from the office", () => {
  it("runs the publish command once per ask", async () => {
    let runs = 0;
    const runner = createRulesPublishRunner({
      execute: () => {
        runs += 1;
        return Promise.resolve();
      },
    });
    await runner.run();
    await runner.run();
    expect(runs).toBe(2);
  });

  it("folds asks that arrive while one runs into one more run, so a burst never starts many processes", async () => {
    let runs = 0;
    const gate = deferred();
    const runner = createRulesPublishRunner({
      execute: async () => {
        runs += 1;
        await gate.promise;
      },
    });
    const first = runner.run();
    const second = runner.run();
    const third = runner.run();
    gate.done();
    await Promise.all([first, second, third]);
    expect(runs).toBe(2);
  });

  it("never throws, whatever the command does", async () => {
    const runner = createRulesPublishRunner({ execute: () => Promise.reject(new Error("boom")) });
    await expect(runner.run()).resolves.toBeUndefined();
  });
});
