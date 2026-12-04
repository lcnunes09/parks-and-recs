import { execFile } from "node:child_process";
import { existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { homedir, platform, userInfo } from "node:os";
import { dirname } from "node:path";
import { createInterface } from "node:readline/promises";
import { promisify } from "node:util";
import { loadConfig } from "../config.ts";
import { installService, uninstallService, type ServiceSystem } from "./service.ts";

/* eslint-disable security/detect-non-literal-fs-filename --
   Paths are built from the owner's home folder and fixed names in service.ts, never from outside input. */

const run = promisify(execFile);

/** The real computer: argument lists only (never a shell string), so no value can become a command. */
const realSystem: ServiceSystem = {
  exists: (path) => existsSync(path),
  writeFile: (path, content) => {
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, content, { mode: 0o644 });
  },
  removeFile: (path) => {
    rmSync(path, { force: true });
  },
  run: async (command, args) => {
    await run(command, [...args]);
  },
  show: (text) => {
    console.log(text);
  },
  ask: async (question) => {
    const prompt = createInterface({ input: process.stdin, output: process.stdout });
    try {
      return await prompt.question(question);
    } finally {
      prompt.close();
    }
  },
  uid: userInfo().uid,
};

const target = {
  homeDir: homedir(),
  officeHome: loadConfig(process.env, homedir()).home,
  nodePath: process.execPath,
};

const command = process.argv[2];
if (command === "install") {
  const result = await installService(platform(), target, realSystem);
  console.log(
    result === "installed" ? "Installed. The office now starts when you log in." : "Nothing was added.",
  );
  process.exitCode = result === "office_not_installed" ? 1 : 0;
} else if (command === "uninstall") {
  const result = await uninstallService(platform(), target, realSystem);
  console.log(
    result === "removed"
      ? "Removed the login item. Your office history and settings are still in place."
      : "There was no login item to remove.",
  );
} else {
  console.error("Usage: service-cli <install|uninstall>");
  process.exitCode = 2;
}
