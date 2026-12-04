import { describe, expect, it } from "vitest";
import {
  installService,
  renderLaunchdPlist,
  renderSystemdUnit,
  serviceFileFor,
  uninstallService,
  type ServiceSystem,
  type ServiceTarget,
} from "./service.ts";

const target: ServiceTarget = {
  homeDir: "/Users/owner",
  officeHome: "/Users/owner/.parks-and-recs",
  nodePath: "/opt/homebrew/bin/node",
};

/** A fake computer that records what the installer would have done. */
function fakeSystem(answer: string, existing: string[] = []) {
  const files = new Map<string, string>(existing.map((path) => [path, "old"]));
  const commands: string[][] = [];
  const shown: string[] = [];
  const system: ServiceSystem = {
    exists: (path) => files.has(path),
    writeFile: (path, content) => {
      files.set(path, content);
    },
    removeFile: (path) => {
      files.delete(path);
    },
    run: (command, args) => {
      commands.push([command, ...args]);
      return Promise.resolve();
    },
    show: (text) => {
      shown.push(text);
    },
    ask: () => Promise.resolve(answer),
    uid: 501,
  };
  return { system, files, commands, shown };
}

describe("service files", () => {
  it("renders a launchd login item that restarts the office after a crash", () => {
    const plist = renderLaunchdPlist(target);

    expect(plist).toContain("<string>com.parks-and-recs.office</string>");
    expect(plist).toContain("<string>/opt/homebrew/bin/node</string>");
    expect(plist).toContain("<string>/Users/owner/.parks-and-recs/current/apps/server/src/main.ts</string>");
    expect(plist).toMatch(/<key>RunAtLoad<\/key>\s*<true\/>/);
    expect(plist).toMatch(/<key>SuccessfulExit<\/key>\s*<false\/>/);
    expect(plist).toMatch(/<key>ThrottleInterval<\/key>\s*<integer>5<\/integer>/);
  });

  it("renders a systemd user unit that restarts the office after a crash", () => {
    const unit = renderSystemdUnit({
      ...target,
      homeDir: "/home/owner",
      officeHome: "/home/owner/.parks-and-recs",
    });

    expect(unit).toContain(
      'ExecStart="/opt/homebrew/bin/node" "/home/owner/.parks-and-recs/current/apps/server/src/main.ts"',
    );
    expect(unit).toContain('Environment="OFFICE_HOME=/home/owner/.parks-and-recs"');
    expect(unit).toContain("Restart=on-failure");
    expect(unit).toContain("RestartSec=2");
    expect(unit).toContain("WantedBy=default.target");
  });

  it("escapes characters that would break the plist", () => {
    const plist = renderLaunchdPlist({ ...target, officeHome: "/Users/owner/R&D <office>" });
    expect(plist).toContain("/Users/owner/R&amp;D &lt;office&gt;/current");
  });

  it("refuses paths that could inject extra lines into the service file", () => {
    expect(() => renderSystemdUnit({ ...target, officeHome: "/tmp/x\nExecStartPre=/bin/evil" })).toThrow(
      /line break/,
    );
    expect(() => renderSystemdUnit({ ...target, nodePath: 'node" --inspect' })).toThrow(/quote/);
  });

  it("puts the file where each system looks for login items", () => {
    expect(serviceFileFor("darwin", "/Users/owner")).toBe(
      "/Users/owner/Library/LaunchAgents/com.parks-and-recs.office.plist",
    );
    expect(serviceFileFor("linux", "/home/owner")).toBe(
      "/home/owner/.config/systemd/user/parks-and-recs.service",
    );
    expect(() => serviceFileFor("win32", "C:\\Users\\owner")).toThrow(/macOS and Linux/);
  });
});

const officeEntry = `${target.officeHome}/current/apps/server/src/main.ts`;

describe("installService", () => {
  it("refuses before the office itself is installed, and says what to run first", async () => {
    const { system, files, shown } = fakeSystem("y");

    expect(await installService("darwin", target, system)).toBe("office_not_installed");
    expect(shown.join("\n")).toContain("npm run office:update");
    expect(files.size).toBe(0);
  });

  it("shows the login item and adds nothing without a yes", async () => {
    const { system, files, commands, shown } = fakeSystem("", [officeEntry]);

    expect(await installService("darwin", target, system)).toBe("cancelled");
    expect(shown.join("\n")).toContain("com.parks-and-recs.office");
    expect(files.has(serviceFileFor("darwin", target.homeDir))).toBe(false);
    expect(commands).toEqual([]);
  });

  it("adds and starts the login item on macOS after a yes", async () => {
    const { system, files, commands } = fakeSystem("y", [officeEntry]);
    const path = serviceFileFor("darwin", target.homeDir);

    expect(await installService("darwin", target, system)).toBe("installed");
    expect(files.get(path)).toBe(renderLaunchdPlist(target));
    expect(commands).toEqual([["launchctl", "bootstrap", "gui/501", path]]);
  });

  it("adds and starts the service on Linux after a yes", async () => {
    const { system, commands } = fakeSystem("Yes", [officeEntry]);

    await installService("linux", target, system);

    expect(commands).toEqual([
      ["systemctl", "--user", "daemon-reload"],
      ["systemctl", "--user", "enable", "--now", "parks-and-recs"],
    ]);
  });
});

describe("uninstallService", () => {
  it("stops and removes the macOS login item, leaving the office data alone", async () => {
    const path = serviceFileFor("darwin", target.homeDir);
    const { system, files, commands } = fakeSystem("", [path]);

    expect(await uninstallService("darwin", target, system)).toBe("removed");
    expect(commands).toEqual([["launchctl", "bootout", "gui/501/com.parks-and-recs.office"]]);
    expect(files.has(path)).toBe(false);
  });

  it("stops and removes the Linux service", async () => {
    const path = serviceFileFor("linux", target.homeDir);
    const { system, files, commands } = fakeSystem("", [path]);

    await uninstallService("linux", target, system);

    expect(commands).toEqual([
      ["systemctl", "--user", "disable", "--now", "parks-and-recs"],
      ["systemctl", "--user", "daemon-reload"],
    ]);
    expect(files.has(path)).toBe(false);
  });

  it("says so when there is nothing to remove", async () => {
    const { system, commands } = fakeSystem("");
    expect(await uninstallService("linux", target, system)).toBe("not_installed");
    expect(commands).toEqual([]);
  });
});
