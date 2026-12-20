import { join } from "node:path";
import { installService, serviceFileFor, type ServiceSystem } from "../service/service.ts";
import type { SetupStep, SetupSystem, StepResult } from "./setup-system.ts";

/** npm always runs as the project's own version, so the computer's npm never matters. */
const NPM = ["-y", "npm@12.2.3"] as const;
const npmRun = (system: SetupSystem, script: string) =>
  system.run("npx", [...NPM, "run", script], { interactive: true, cwd: system.repoDir });

const officeEntry = (system: SetupSystem): string =>
  join(system.officeHome, "current", "apps", "server", "src", "main.ts");

/** The office itself, from your latest GitHub release (with your own gh login). */
export const officeInstalledStep: SetupStep = {
  name: "Office installed",
  async run({ system }) {
    if (system.exists(officeEntry(system))) return [{ name: this.name, status: "already" }];
    system.show(
      "Installing the office from your latest release. The step after this adds the background service.",
    );
    await npmRun(system, "office:update");
    if (!system.exists(officeEntry(system)))
      throw new Error(
        "the office could not be installed; the lines above say why (is `gh auth login` done?)",
      );
    return [{ name: this.name, status: "done" }];
  },
};

/** The existing service installer, driven through the setup's own view of the computer. */
function serviceSystemFrom(system: SetupSystem): ServiceSystem {
  return {
    exists: (path) => system.exists(path),
    writeFile: (path, content) => {
      system.writeFile(path, content, 0o644);
    },
    removeFile: (path) => {
      system.removeFile(path);
    },
    run: async (command, args) => {
      const { code, output } = await system.run(command, args);
      if (code !== 0) throw new Error(`${command} failed: ${output.trim().split("\n")[0] ?? ""}`);
    },
    show: (text) => {
      system.show(text);
    },
    ask: (question) => system.ask(question),
    uid: system.uid,
  };
}

/** Starts the office when you log in (launchd on a Mac, systemd on Linux and WSL), and after a crash. */
export const serviceStep: SetupStep = {
  name: "Background service",
  async run({ system }) {
    const name = this.name;
    if (system.exists(serviceFileFor(system.platform, system.homeDir))) return [{ name, status: "already" }];
    if (system.platform === "linux" && !system.exists("/run/systemd/system"))
      return [
        {
          name,
          status: "needs_you",
          note: system.isWsl
            ? "turn on systemd in Ubuntu (docs/windows-wsl.md step 2), then run the setup again"
            : "this Linux has no systemd; start the office with npm run office:start",
        },
      ];
    const target = { homeDir: system.homeDir, officeHome: system.officeHome, nodePath: system.nodePath };
    const outcome = await installService(system.platform, target, serviceSystemFrom(system));
    if (outcome === "office_not_installed") throw new Error("the office is not installed yet");
    return [{ name, status: outcome === "installed" ? "done" : "skipped" }];
  },
};

/** Enter means yes here: the question says [Y/n]. */
const yes = (answer: string): boolean => ["", "y", "yes"].includes(answer.trim().toLowerCase());

/** Ubuntu on Windows only: keep the office running with no Ubuntu window open, and at Windows login. */
export const wslStep: SetupStep = {
  name: "Windows (WSL)",
  async run({ system }) {
    if (!system.isWsl) return [];
    return [await linger(system), await loginTask(system)];
  },
};

async function linger(system: SetupSystem): Promise<StepResult> {
  const name = "Runs with no Ubuntu window open";
  const shown = await system.run("loginctl", ["show-user", system.user, "--property=Linger"]);
  if (shown.output.includes("Linger=yes")) return { name, status: "already" };
  const answer = await system.ask(
    `Keep the office running when no Ubuntu window is open? This runs "sudo loginctl enable-linger ${system.user}" and may ask for your password. [Y/n] `,
  );
  if (!yes(answer)) return { name, status: "skipped" };
  const { code } = await system.run("sudo", ["loginctl", "enable-linger", system.user], {
    interactive: true,
  });
  return code === 0
    ? { name, status: "done" }
    : { name, status: "needs_you", note: `run: sudo loginctl enable-linger ${system.user}` };
}

async function loginTask(system: SetupSystem): Promise<StepResult> {
  const name = "Ubuntu starts when you log in to Windows";
  const { code } = await system.run("schtasks.exe", ["/Query", "/TN", "Parks & Recs office"]);
  return code === 0
    ? { name, status: "already" }
    : { name, status: "needs_you", note: "add the login task in Windows (docs/windows-wsl.md step 5)" };
}

/** Your Claude Code sessions show up in the office (the same hooks as npm run office:connect-claude). */
export const claudeHooksStep: SetupStep = {
  name: "Claude Code connected",
  async run({ system }) {
    const cli = join(system.repoDir, "packages", "hooks", "src", "connect-cli.ts");
    const connected = async () => (await system.run(system.nodePath, [cli, "status"])).code === 0;
    if (await connected()) return [{ name: this.name, status: "already" }];
    await system.run(system.nodePath, [cli, "connect"], { interactive: true, cwd: system.repoDir });
    return [{ name: this.name, status: (await connected()) ? "done" : "skipped" }];
  },
};

/** The answers `plan-line-cli.ts status` gives (show-work-tokens). */
const PLAN_LINE_ON = 0;
const PLAN_LINE_YOURS = 3;

/**
 * The plan meter (show-work-tokens): offers to add the office's status line to Claude Code, which passes your plan's
 * 5-hour and weekly percentages to the Tokens tab. Asked, never assumed; a status line of your own is never changed.
 */
export const planMeterStep: SetupStep = {
  name: "Plan meter",
  async run({ system }) {
    const cli = join(system.repoDir, "packages", "hooks", "src", "plan-line-cli.ts");
    const status = async () => (await system.run(system.nodePath, [cli, "status"])).code;
    const now = await status();
    if (now === PLAN_LINE_ON) return [{ name: this.name, status: "already", note: "on (status line)" }];
    if (now === PLAN_LINE_YOURS) {
      return [
        {
          name: this.name,
          status: "skipped",
          note: "you have your own status line; docs/work-tokens.md shows how to add ours",
        },
      ];
    }
    const answer = await system.ask(
      "Show your plan limits (5-hour and weekly) in the office? This adds a status line to Claude Code. [y/N] ",
    );
    if (!/^y(es)?$/i.test(answer.trim())) return [{ name: this.name, status: "skipped", note: "off" }];
    await system.run(system.nodePath, [cli, "add"], { cwd: system.repoDir });
    return (await status()) === PLAN_LINE_ON
      ? [{ name: this.name, status: "done", note: "on (status line)" }]
      : [{ name: this.name, status: "needs_you", note: "run node packages/hooks/src/plan-line-cli.ts add" }];
  },
};

/** The office reads office.env only when it starts, so new settings need a restart. */
export const restartStep: SetupStep = {
  name: "Office restarted",
  async run(context) {
    if (!context.settingsChanged) return [];
    const { code } = await npmRun(context.system, "office:restart");
    return [
      code === 0
        ? { name: this.name, status: "done", note: "it now uses the new settings" }
        : { name: this.name, status: "needs_you", note: "run npm run office:restart" },
    ];
  },
};

/**
 * The office's keys belong in `~/.parks-and-recs/office.env`, outside the project, so a careless `git add .`
 * can never commit them. If a copy sits inside the project folder, this says so and where the one command
 * is that moves it. It never moves, reads or prints the file itself.
 */
export const strayKeyFileStep: SetupStep = {
  name: "Keys file location",
  run({ system }) {
    const stray = join(system.repoDir, "office.env");
    if (!system.exists(stray)) return Promise.resolve([{ name: this.name, status: "already" }]);
    return Promise.resolve([
      {
        name: this.name,
        status: "needs_you",
        note: "an office.env sits inside the project folder, where it could be committed by mistake. The real file lives at ~/.parks-and-recs/office.env. Move it safely with: sh scripts/move-office-env.sh",
      },
    ]);
  },
};
