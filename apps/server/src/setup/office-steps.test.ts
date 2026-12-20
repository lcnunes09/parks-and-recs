import { describe, expect, it } from "vitest";
import { fakeSystem, type FakeOptions } from "../test-support/fake-setup-system.ts";
import { renderLaunchdPlist, serviceFileFor } from "../service/service.ts";
import {
  claudeHooksStep,
  officeInstalledStep,
  planMeterStep,
  restartStep,
  strayKeyFileStep,
  serviceStep,
  wslStep,
} from "./office-steps.ts";
import type { SetupStep } from "./setup-system.ts";

const ENTRY = "/home/me/.parks-and-recs/current/apps/server/src/main.ts";
const CONNECT = "/usr/bin/node /home/me/dev/parks-and-recs/packages/hooks/src/connect-cli.ts";

async function run(step: SetupStep, options: FakeOptions, settingsChanged = false) {
  const fake = fakeSystem(options);
  const results = await step.run({ system: fake.system, askSkipped: false, settingsChanged });
  return { ...fake, results, lines: fake.commands.map((line) => line.join(" ")) };
}

describe("office installed", () => {
  it("leaves an installed office alone", async () => {
    const { results, commands } = await run(officeInstalledStep, { files: { [ENTRY]: "" } });
    expect(results).toEqual([{ name: "Office installed", status: "already" }]);
    expect(commands).toEqual([]);
  });

  it("installs it with the project's pinned npm", async () => {
    const fake = fakeSystem();
    fake.system.run = (command, args) => {
      fake.commands.push([command, ...args]);
      fake.files.set(ENTRY, "");
      return Promise.resolve({ code: 0, output: "" });
    };
    const results = await officeInstalledStep.run({
      system: fake.system,
      askSkipped: false,
      settingsChanged: false,
    });

    expect(fake.commands).toEqual([["npx", "-y", "npm@12.2.3", "run", "office:update"]]);
    expect(results[0]?.status).toBe("done");
  });

  it("fails with a reason when the install did not happen", async () => {
    await expect(run(officeInstalledStep, { commands: { npx: { code: 1 } } })).rejects.toThrow(
      /gh auth login/,
    );
  });
});

describe("background service", () => {
  it("leaves an existing service alone", async () => {
    const { results } = await run(serviceStep, { files: { [serviceFileFor("linux", "/home/me")]: "" } });
    expect(results[0]?.status).toBe("already");
  });

  it("adds a launchd login item on a Mac", async () => {
    const { results, files, lines } = await run(serviceStep, {
      platform: "darwin",
      files: { [ENTRY]: "" },
      answers: ["y"],
    });
    const plist = serviceFileFor("darwin", "/home/me");

    expect(files.get(plist)).toBe(
      renderLaunchdPlist({
        homeDir: "/home/me",
        officeHome: "/home/me/.parks-and-recs",
        nodePath: "/usr/bin/node",
      }),
    );
    expect(lines).toEqual([`launchctl bootstrap gui/1000 ${plist}`]);
    expect(results[0]?.status).toBe("done");
  });

  it("adds a systemd user service in Ubuntu on Windows", async () => {
    const { lines, results } = await run(serviceStep, {
      isWsl: true,
      files: { [ENTRY]: "", "/run/systemd/system": "" },
      answers: ["y"],
    });
    expect(lines).toEqual(["systemctl --user daemon-reload", "systemctl --user enable --now parks-and-recs"]);
    expect(results[0]?.status).toBe("done");
  });

  it("asks you to turn on systemd first when WSL runs without it", async () => {
    const { results, commands } = await run(serviceStep, { isWsl: true, files: { [ENTRY]: "" } });
    expect(results[0]?.status).toBe("needs_you");
    expect(results[0]?.note).toContain("windows-wsl.md step 2");
    expect(commands).toEqual([]);
  });

  it("says how to start it on a Linux without systemd", async () => {
    const { results } = await run(serviceStep, { files: { [ENTRY]: "" } });
    expect(results[0]?.status).toBe("needs_you");
    expect(results[0]?.note).toContain("office:start");
  });

  it("reports skipped when you say no", async () => {
    const { results } = await run(serviceStep, {
      files: { [ENTRY]: "", "/run/systemd/system": "" },
      answers: ["n"],
    });
    expect(results[0]?.status).toBe("skipped");
  });

  it("stops with the service manager's reason when it fails", async () => {
    await expect(
      run(serviceStep, {
        files: { [ENTRY]: "", "/run/systemd/system": "" },
        answers: ["y"],
        commands: { systemctl: { code: 1, output: "Failed to connect to bus\nmore" } },
      }),
    ).rejects.toThrow("systemctl failed: Failed to connect to bus");
  });

  it("stops when the office is missing", async () => {
    await expect(run(serviceStep, { files: { "/run/systemd/system": "" } })).rejects.toThrow(/not installed/);
  });
});

describe("Windows (WSL) extras", () => {
  it("does nothing outside WSL", async () => {
    const { results, commands } = await run(wslStep, {});
    expect(results).toEqual([]);
    expect(commands).toEqual([]);
  });

  it("reports both already set", async () => {
    const { results, questions } = await run(wslStep, {
      isWsl: true,
      commands: { "loginctl show-user": { code: 0, output: "Linger=yes\n" } },
    });
    expect(results.map((r) => r.status)).toEqual(["already", "already"]);
    expect(questions).toEqual([]);
  });

  it("asks before turning on linger with sudo, and points to the Windows login task", async () => {
    const { results, lines, questions } = await run(wslStep, {
      isWsl: true,
      answers: [""],
      commands: { "loginctl show-user": { code: 0, output: "Linger=no\n" }, "schtasks.exe": { code: 1 } },
    });
    expect(questions[0]).toContain("sudo loginctl enable-linger me");
    expect(lines).toContain("sudo loginctl enable-linger me");
    expect(results[0]?.status).toBe("done");
    expect(results[1]?.status).toBe("needs_you");
    expect(results[1]?.note).toContain("step 5");
  });

  it("leaves linger alone when you say no, and says what to run when sudo fails", async () => {
    const no = await run(wslStep, { isWsl: true, answers: ["n"] });
    expect(no.results[0]?.status).toBe("skipped");
    expect(no.lines).not.toContain("sudo loginctl enable-linger me");

    const failed = await run(wslStep, { isWsl: true, answers: ["y"], commands: { sudo: { code: 1 } } });
    expect(failed.results[0]).toMatchObject({
      status: "needs_you",
      note: "run: sudo loginctl enable-linger me",
    });
  });
});

describe("Claude Code connected", () => {
  it("leaves connected hooks alone", async () => {
    const { results, lines } = await run(claudeHooksStep, {});
    expect(results[0]?.status).toBe("already");
    expect(lines).toEqual([`${CONNECT} status`]);
  });

  it("connects when hooks are missing, and reports skipped when you decline", async () => {
    const fake = fakeSystem();
    let connected = false;
    fake.system.run = (command, args) => {
      fake.commands.push([command, ...args]);
      if (args[1] === "connect") connected = true;
      return Promise.resolve({ code: args[1] === "status" && !connected ? 1 : 0, output: "" });
    };
    const results = await claudeHooksStep.run({
      system: fake.system,
      askSkipped: false,
      settingsChanged: false,
    });
    expect(fake.commands.map((line) => line.at(-1))).toEqual(["status", "connect", "status"]);
    expect(results[0]?.status).toBe("done");

    const declined = await run(claudeHooksStep, { commands: { [CONNECT]: { code: 1 } } });
    expect(declined.results[0]?.status).toBe("skipped");
  });
});

describe("office restarted", () => {
  it("restarts only when settings changed", async () => {
    expect((await run(restartStep, {})).results).toEqual([]);
    const changed = await run(restartStep, {}, true);
    expect(changed.lines).toEqual(["npx -y npm@12.2.3 run office:restart"]);
    expect(changed.results[0]?.status).toBe("done");
  });

  it("says how to restart by hand when it fails", async () => {
    const { results } = await run(restartStep, { commands: { npx: { code: 1 } } }, true);
    expect(results[0]).toMatchObject({ status: "needs_you", note: "run npm run office:restart" });
  });
});

describe("Plan meter (spec: The office's status line)", () => {
  const PLAN = "/usr/bin/node /home/me/dev/parks-and-recs/packages/hooks/src/plan-line-cli.ts";

  it("leaves the office's status line alone when it is already on", async () => {
    const { results, lines, questions } = await run(planMeterStep, {
      commands: { [`${PLAN} status`]: { code: 0 } },
    });
    expect(results).toEqual([{ name: "Plan meter", status: "already", note: "on (status line)" }]);
    expect(lines).toEqual([`${PLAN} status`]);
    expect(questions).toEqual([]);
  });

  it("Saying yes: adds the status line", async () => {
    const fake = fakeSystem({ answers: ["y"] });
    let added = false;
    fake.system.run = (command, args) => {
      fake.commands.push([command, ...args]);
      if (args[1] === "add") added = true;
      return Promise.resolve({ code: args[1] === "status" && !added ? 1 : 0, output: "" });
    };
    const results = await planMeterStep.run({
      system: fake.system,
      askSkipped: false,
      settingsChanged: false,
    });
    expect(fake.questions[0]).toContain("Show your plan limits");
    expect(fake.commands.map((line) => line.at(-1))).toEqual(["status", "add", "status"]);
    expect(results).toEqual([{ name: "Plan meter", status: "done", note: "on (status line)" }]);
  });

  it("says what to run when adding did not work", async () => {
    const { results } = await run(planMeterStep, {
      answers: ["yes"],
      commands: { [`${PLAN} status`]: { code: 1 } },
    });
    expect(results[0]?.status).toBe("needs_you");
  });

  it("asks first, and changes nothing when you say no", async () => {
    const { results, lines } = await run(planMeterStep, {
      answers: [""],
      commands: { [`${PLAN} status`]: { code: 1 } },
    });
    expect(results).toEqual([{ name: "Plan meter", status: "skipped", note: "off" }]);
    expect(lines).toEqual([`${PLAN} status`]);
  });

  it("You already have one: leaves yours alone and does not ask", async () => {
    const { results, lines, questions } = await run(planMeterStep, {
      commands: { [`${PLAN} status`]: { code: 3 } },
    });
    expect(results[0]?.status).toBe("skipped");
    expect(results[0]?.note).toContain("your own status line");
    expect(lines).toEqual([`${PLAN} status`]);
    expect(questions).toEqual([]);
  });
});

describe("key file inside the project folder", () => {
  const STRAY = "/home/me/dev/parks-and-recs/office.env";

  it("says nothing is wrong when the project has no office.env", async () => {
    const { results } = await run(strayKeyFileStep, {});
    expect(results).toEqual([{ name: "Keys file location", status: "already" }]);
  });

  it("asks you to move it, names the real place and the command, and shows no value", async () => {
    const { results, shown } = await run(strayKeyFileStep, {
      files: { [STRAY]: "OFFICE_TOKEN=secret-xyz\n" },
    });
    expect(results[0]?.status).toBe("needs_you");
    expect(results[0]?.note).toContain("~/.parks-and-recs/office.env");
    expect(results[0]?.note).toContain("sh scripts/move-office-env.sh");
    expect(JSON.stringify([results, shown])).not.toContain("secret-xyz");
  });

  it("changes nothing on its own", async () => {
    const { files } = await run(strayKeyFileStep, { files: { [STRAY]: "OFFICE_TOKEN=secret-xyz\n" } });
    expect(files.get(STRAY)).toBe("OFFICE_TOKEN=secret-xyz\n");
  });
});
