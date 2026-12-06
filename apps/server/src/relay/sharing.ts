import { isDeviceName } from "@parks-and-recs/core";
import { MIN_KEY_LENGTH, settingOf } from "./relay-collector.ts";

/** What this office needs to share its own computer's notes through the relay (one-office). */
export interface Sharing {
  /** Lets this office's notes into the relay. */
  readonly computerKey: string;
  /** This computer's name on cards and in the Control tower, such as "Home-PC". */
  readonly device: string;
  /** A random id kept in office.env, so two computers cannot share under one name. */
  readonly installId: string;
}

const INSTALL_ID = /^inst_[A-Za-z0-9_]{1,59}$/;
/** Shown when the machine's name has nothing usable in it. */
export const FALLBACK_NAME = "This computer";

/**
 * The machine's own name, cleaned up to what a note may carry: up to the first dot ("home-pc.local" is
 * "home-pc"), only letters, numbers, spaces and dashes, at most 24 characters, ending on a letter or number.
 */
export function machineName(hostname: string): string {
  const cleaned = (hostname.split(".")[0] ?? "")
    .replace(/[^A-Za-z0-9 -]/g, "")
    .slice(0, 24)
    .replace(/[ -]+$/, "")
    .replace(/^[ -]+/, "");
  return isDeviceName(cleaned) ? cleaned : FALLBACK_NAME;
}

/**
 * Sharing is on only when office.env has a computer key and an install id. Without a computer key, this office
 * works on its own exactly as before and says nothing; any other problem names the setting to fix.
 */
export function sharingSettings(
  officeEnv: string,
  hostname: string,
): { readonly sharing?: Sharing; readonly problem?: string } {
  const computerKey = settingOf(officeEnv, "OFFICE_RELAY_COMPUTER_KEY");
  if (computerKey === undefined) return {};
  if (computerKey.length < MIN_KEY_LENGTH)
    return { problem: "OFFICE_RELAY_COMPUTER_KEY is too short: paste the whole computer key." };
  const installId = settingOf(officeEnv, "OFFICE_INSTALL_ID");
  if (installId === undefined || !INSTALL_ID.test(installId))
    return { problem: "OFFICE_INSTALL_ID is missing: restart the office to make one." };
  const chosen = settingOf(officeEnv, "OFFICE_DEVICE");
  if (chosen !== undefined && !isDeviceName(chosen))
    return {
      problem: "OFFICE_DEVICE must be 1-24 letters, numbers, spaces or dashes, such as Home-PC or Desk PC.",
    };
  return { sharing: { computerKey, device: chosen ?? machineName(hostname), installId } };
}
