import { settingOf } from "../relay/relay-collector.ts";
import { REPO_NAME } from "./github-port.ts";

export interface RosaSettings {
  readonly appId: string;
  /** Where the App's private key file is, on this computer only. The key itself is never in office.env. */
  readonly keyFile: string;
  /** The projects the owner connected to Rosa. */
  readonly repos: readonly string[];
}

/** Rosa's three settings from office.env, or nothing: without all three the office has no release door at all. */
export function rosaSettings(officeEnv: string): RosaSettings | undefined {
  const appId = settingOf(officeEnv, "ROSA_GITHUB_APP_ID");
  const keyFile = settingOf(officeEnv, "ROSA_GITHUB_APP_KEY_FILE");
  const list = settingOf(officeEnv, "ROSA_RELEASE_REPOS");
  if (appId === undefined || !/^\d{1,12}$/.test(appId) || keyFile === undefined || list === undefined)
    return undefined;
  const repos = list
    .split(",")
    .map((name) => name.trim())
    .filter((name) => REPO_NAME.test(name));
  return repos.length === 0 ? undefined : { appId, keyFile, repos };
}
