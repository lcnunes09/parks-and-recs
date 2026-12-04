import { join } from "node:path";

export const SERVICE_LABEL = "com.parks-and-recs.office";
export const SYSTEMD_UNIT = "parks-and-recs";

export interface ServiceTarget {
  readonly homeDir: string;
  readonly officeHome: string;
  /** Absolute path to node: login items do not get the owner's shell PATH. */
  readonly nodePath: string;
}

/** Everything the installer does to the computer, behind one small interface so tests use a fake. */
export interface ServiceSystem {
  exists(path: string): boolean;
  writeFile(path: string, content: string): void;
  removeFile(path: string): void;
  run(command: string, args: readonly string[]): Promise<void>;
  show(text: string): void;
  ask(question: string): Promise<string>;
  readonly uid: number;
}

type SupportedPlatform = "darwin" | "linux";

function assertSupported(platform: string): asserts platform is SupportedPlatform {
  if (platform !== "darwin" && platform !== "linux") {
    throw new Error("The background service is set up for macOS and Linux only.");
  }
}

export function serviceFileFor(platform: string, homeDir: string): string {
  assertSupported(platform);
  return platform === "darwin"
    ? join(homeDir, "Library", "LaunchAgents", `${SERVICE_LABEL}.plist`)
    : join(homeDir, ".config", "systemd", "user", `${SYSTEMD_UNIT}.service`);
}

const entryPoint = (officeHome: string): string =>
  join(officeHome, "current", "apps", "server", "src", "main.ts");

/** A path with a line break could add its own lines to a service file, so it is refused outright. */
function safePath(value: string): string {
  if (/[\r\n]/.test(value))
    throw new Error(`A path for the service contains a line break: ${JSON.stringify(value)}`);
  return value;
}

const xml = (value: string): string =>
  safePath(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");

function quotedForSystemd(value: string): string {
  if (/["\\]/.test(safePath(value)))
    throw new Error(`A path for the service contains a quote or backslash: ${value}`);
  return `"${value}"`;
}

export function renderLaunchdPlist({ officeHome, nodePath }: ServiceTarget): string {
  const logFile = join(officeHome, "logs", "office.log");
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key>
  <string>${SERVICE_LABEL}</string>
  <key>ProgramArguments</key>
  <array>
    <string>${xml(nodePath)}</string>
    <string>${xml(entryPoint(officeHome))}</string>
  </array>
  <key>EnvironmentVariables</key>
  <dict>
    <key>OFFICE_HOME</key>
    <string>${xml(officeHome)}</string>
  </dict>
  <key>RunAtLoad</key>
  <true/>
  <key>KeepAlive</key>
  <dict>
    <key>SuccessfulExit</key>
    <false/>
  </dict>
  <key>ThrottleInterval</key>
  <integer>5</integer>
  <key>StandardOutPath</key>
  <string>${xml(logFile)}</string>
  <key>StandardErrorPath</key>
  <string>${xml(logFile)}</string>
</dict>
</plist>
`;
}

export function renderSystemdUnit({ officeHome, nodePath }: ServiceTarget): string {
  return `[Unit]
Description=Parks & Recs office (local only)

[Service]
ExecStart=${quotedForSystemd(nodePath)} ${quotedForSystemd(entryPoint(officeHome))}
Environment=${quotedForSystemd(`OFFICE_HOME=${officeHome}`)}
Restart=on-failure
RestartSec=2

[Install]
WantedBy=default.target
`;
}

export type InstallResult = "installed" | "cancelled" | "office_not_installed";
export type UninstallResult = "removed" | "not_installed";

/** Shows the login item it will add, asks y/N, then adds and starts it. */
export async function installService(
  platform: string,
  target: ServiceTarget,
  system: ServiceSystem,
): Promise<InstallResult> {
  assertSupported(platform);
  if (!system.exists(entryPoint(target.officeHome))) {
    system.show("The office is not installed yet. Run `npm run office:update` first, then try again.");
    return "office_not_installed";
  }

  const path = serviceFileFor(platform, target.homeDir);
  const content = platform === "darwin" ? renderLaunchdPlist(target) : renderSystemdUnit(target);
  system.show(`This will add a login item so the office starts when you log in:\n\n${path}\n\n${content}`);
  // Anything but an explicit yes means no (fail closed).
  if (!/^y(es)?$/i.test((await system.ask("Add it? [y/N] ")).trim())) return "cancelled";

  system.writeFile(path, content);
  if (platform === "darwin") {
    await system.run("launchctl", ["bootstrap", `gui/${String(system.uid)}`, path]);
  } else {
    await system.run("systemctl", ["--user", "daemon-reload"]);
    await system.run("systemctl", ["--user", "enable", "--now", SYSTEMD_UNIT]);
  }
  return "installed";
}

/** Stops and removes the login item. The office's history and settings stay where they are. */
export async function uninstallService(
  platform: string,
  target: ServiceTarget,
  system: ServiceSystem,
): Promise<UninstallResult> {
  const path = serviceFileFor(platform, target.homeDir);
  if (!system.exists(path)) return "not_installed";

  if (platform === "darwin") {
    await system.run("launchctl", ["bootout", `gui/${String(system.uid)}/${SERVICE_LABEL}`]);
    system.removeFile(path);
  } else {
    await system.run("systemctl", ["--user", "disable", "--now", SYSTEMD_UNIT]);
    system.removeFile(path);
    await system.run("systemctl", ["--user", "daemon-reload"]);
  }
  return "removed";
}
