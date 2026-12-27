import { describe, expect, it } from "vitest";
import { updateEverything } from "./update-everything.ts";

/** Fakes for the three stages; `order` records what ran and in which order. */
function fakes(updateResult: { status: string } | Error | string, restartStatus = "restarted") {
  const order: string[] = [];
  const logs: string[] = [];
  return {
    order,
    logs,
    steps: {
      update: () => {
        order.push("update");
        if (updateResult instanceof Error) return Promise.reject(updateResult);
        if (typeof updateResult === "string") return Promise.reject(new Error(updateResult));
        return Promise.resolve(updateResult);
      },
      repairConnection: () => {
        order.push("repair");
        return Promise.resolve();
      },
      syncCloud: () => {
        order.push("cloud");
        return Promise.resolve();
      },
      restart: () => {
        order.push("restart");
        return Promise.resolve({ status: restartStatus });
      },
      log: (message: string) => logs.push(message),
    },
  };
}

describe("updateEverything (one-step-update)", () => {
  it("Nothing changed: updates, does the cloud steps, then restarts once so a changed setting takes effect", async () => {
    const { order, steps } = fakes({ status: "up_to_date" });
    const result = await updateEverything(steps);
    expect(order).toEqual(["update", "repair", "cloud", "restart"]);
    expect(result.status).toBe("restarted");
  });

  it("A new release: the update already restarted the office, so it is not restarted a second time", async () => {
    const { order, steps } = fakes({ status: "updated" });
    const result = await updateEverything(steps);
    expect(order).toEqual(["update", "repair", "cloud"]);
    expect(result.status).toBe("updated");
  });

  it("The update fails or rolls back: the cloud steps still run and the office is not restarted again", async () => {
    for (const status of ["failed", "rolled_back", "port_taken", "checksum_mismatch"]) {
      const { order, steps } = fakes({ status });
      expect((await updateEverything(steps)).status).toBe(status);
      expect(order).toEqual(["update", "repair", "cloud"]);
    }
  });

  it("The update throws (for example GitHub's rate limit): says why in one line, still runs the cloud steps", async () => {
    const { order, logs, steps } = fakes(new Error("GitHub said slow down"));
    const result = await updateEverything(steps);
    expect(result.status).toBe("failed");
    expect(logs).toContain("GitHub said slow down");
    expect(order).toEqual(["update", "repair", "cloud"]);
  });

  it("A restart that fails is the result you get, so the command exits with an error", async () => {
    const { steps } = fakes({ status: "up_to_date" }, "failed");
    expect((await updateEverything(steps)).status).toBe("failed");
  });

  it("A failing repair never stops the cloud steps or the restart; it prints one plain line", async () => {
    const { order, logs, steps } = fakes({ status: "up_to_date" });
    const result = await updateEverything({
      ...steps,
      repairConnection: () => Promise.reject(new Error("settings are locked")),
    });
    expect(order).toEqual(["update", "cloud", "restart"]);
    expect(result.status).toBe("restarted");
    expect(logs).toEqual(["Could not check the Claude Code connection: settings are locked"]);
  });

  it("Works without a repair step (older callers)", async () => {
    const { order, steps } = fakes({ status: "up_to_date" });
    const { repairConnection: _unused, ...withoutRepair } = steps;
    await updateEverything(withoutRepair);
    expect(order).toEqual(["update", "cloud", "restart"]);
  });

  it("Refreshes the helper files after the connection repair and before the cloud steps", async () => {
    const { order, steps } = fakes({ status: "up_to_date" });
    await updateEverything({
      ...steps,
      refreshHelpers: () => {
        order.push("helpers");
        return Promise.resolve();
      },
    });
    expect(order).toEqual(["update", "repair", "helpers", "cloud", "restart"]);
  });

  it("A helper refresh that throws is one plain line and the cloud steps and restart still run", async () => {
    const { order, logs, steps } = fakes({ status: "up_to_date" });
    await updateEverything({
      ...steps,
      refreshHelpers: () => Promise.reject(new Error("secret path /home/me")),
    });
    expect(order).toEqual(["update", "repair", "cloud", "restart"]);
    expect(logs).toEqual(["Could not refresh the helper files. Run parks-update again later."]);
  });
});
