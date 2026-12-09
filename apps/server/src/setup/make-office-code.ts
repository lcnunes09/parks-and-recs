/**
 * Making, replacing and locking the office code (join-with-office-code). It runs on the owner's computer, in the
 * project's folder, because only there is wrangler (Cloudflare's tool) and a Cloudflare sign-in. Every key goes to
 * the relay on standard input and into office.env (readable only by you); nothing here shows or reports a key or the
 * code.
 */
import { formatOfficeCode } from "@parks-and-recs/core";
import { join } from "node:path";
import { settingOf, withReplacedSetting } from "./office-env-file.ts";
import type { SetupSystem } from "./setup-system.ts";

export type CodeOutcome = { readonly ok: true } | { readonly ok: false; readonly why: string };

const PRIVATE = 0o600;

const envPath = (system: SetupSystem): string => join(system.officeHome, "office.env");

/** Signs in to Cloudflare if wrangler is not, as for the computer key. */
async function ensureSignedIn(system: SetupSystem, relayDir: string): Promise<void> {
  const whoami = await system.run("npx", ["wrangler", "whoami"], { cwd: relayDir });
  if (whoami.code !== 0 || /not (authenticated|logged in)/i.test(whoami.output)) {
    system.show("Sign in to Cloudflare in your browser, so the setup can give the key to your relay:");
    await system.run("npx", ["wrangler", "login"], { interactive: true, cwd: relayDir });
  }
}

/** Gives one secret to the relay on standard input. True when the relay took it. */
async function putSecret(
  system: SetupSystem,
  relayDir: string,
  name: string,
  value: string,
): Promise<boolean> {
  const { code } = await system.run("npx", ["wrangler", "secret", "put", name], {
    cwd: relayDir,
    input: value,
  });
  return code === 0;
}

/** Makes (or replaces) the office code: a new join key at the relay, and the code saved here. */
export async function makeOfficeCode(system: SetupSystem): Promise<CodeOutcome> {
  const env = system.readFile(envPath(system)) ?? "";
  const relayUrl = settingOf(env, "OFFICE_RELAY_URL");
  if (relayUrl === undefined) return { ok: false, why: "this office has no relay yet" };
  const relayDir = join(system.repoDir, "apps", "relay");
  await ensureSignedIn(system, relayDir);
  const joinKey = system.randomKey();
  if (!(await putSecret(system, relayDir, "JOIN_KEY", joinKey)))
    return { ok: false, why: "the relay didn't take the new join key, so nothing was changed" };
  system.writeFile(
    envPath(system),
    withReplacedSetting(env, "OFFICE_CODE", formatOfficeCode({ relayUrl, joinKey })),
    PRIVATE,
  );
  return { ok: true };
}

/**
 * Locks every other computer out: new read, computer and join keys at the relay, saved here so this computer carries
 * on. Other computers stop sharing until they join again with the new code. A key the relay did take is saved here
 * even when a later one fails, so this computer never falls out of step with the relay.
 */
export async function changeKeys(system: SetupSystem): Promise<CodeOutcome> {
  let env = system.readFile(envPath(system)) ?? "";
  if (settingOf(env, "OFFICE_RELAY_URL") === undefined)
    return { ok: false, why: "this office has no relay yet" };
  const relayDir = join(system.repoDir, "apps", "relay");
  await ensureSignedIn(system, relayDir);
  for (const [secret, setting] of [
    ["COMPUTER_KEY", "OFFICE_RELAY_COMPUTER_KEY"],
    ["READ_KEY", "OFFICE_RELAY_READ_KEY"],
  ] as const) {
    const key = system.randomKey();
    if (!(await putSecret(system, relayDir, secret, key))) {
      system.writeFile(envPath(system), env, PRIVATE);
      return { ok: false, why: `the relay didn't take the new ${secret}; keys it did take are saved here` };
    }
    env = withReplacedSetting(env, setting, key);
  }
  system.writeFile(envPath(system), env, PRIVATE);
  return makeOfficeCode(system);
}
