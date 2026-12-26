import { relayRulesCalls, createRulesPublisher } from "./publish-rules-office.ts";

/*
 * One run of "put the owner's signed rules on the relay" (change `projects-fetch-rules-themselves`), for the command
 * the office and `parks-update` start. It reads the relay address and the computer key from the office's settings,
 * asks the relay for the library address (so projects get it only through the signed, checked rules), and publishes.
 * Never throws, always answers one fixed sentence, and never prints a key.
 */

export interface RunPublishRulesInput {
  /** The text of `office.env`. */
  readonly officeEnv: string;
  /** The office folder, where the signing key and the last number published live. */
  readonly keyFolder: string;
  readonly doFetch: typeof fetch;
  readonly now: () => Date;
}

const setting = (env: string, name: string): string | undefined =>
  env
    .split(/\r?\n/)
    .map((line) => /^([A-Z_]+)=(.*)$/.exec(line.trim()))
    .filter((match) => match?.[1] === name)
    .at(-1)?.[2];

const ADDRESS_WORD = /^[0-9a-f]{32}$/;
const TIMEOUT_MS = 5_000;

/** The address, or undefined when it could not be read (never "none": the relay always has one to give). */
async function libraryAddress(url: string, key: string, doFetch: typeof fetch): Promise<string | undefined> {
  try {
    const response = await doFetch(`${url}/library/address`, {
      headers: { authorization: `Bearer ${key}` },
      redirect: "error",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) return undefined;
    const { id } = (await response.json()) as { id?: unknown };
    return typeof id === "string" && ADDRESS_WORD.test(id) ? `${url}/l/${id}` : undefined;
  } catch {
    return undefined;
  }
}

export async function runPublishRules(input: RunPublishRulesInput): Promise<string> {
  const rawUrl = setting(input.officeEnv, "OFFICE_RELAY_URL");
  const key = setting(input.officeEnv, "OFFICE_RELAY_COMPUTER_KEY");
  if (rawUrl === undefined || key === undefined || key === "" || !rawUrl.startsWith("https://")) {
    return "Rules not published: this computer has no relay settings.";
  }
  const url = rawUrl.replace(/\/$/, "");
  const publisher = createRulesPublisher({
    calls: relayRulesCalls({ url }, input.doFetch),
    computerKey: key,
    keyFolder: input.keyFolder,
    now: input.now,
  });
  const outcome = await publisher.publish(await libraryAddress(url, key, input.doFetch));
  if (outcome === "published") return "Rules published to the office relay.";
  if (outcome === "unchanged") return "Rules are already up to date on the office relay.";
  return outcome === "unreachable"
    ? "Rules not published: the office relay could not be reached."
    : "Rules not published: the office relay refused them.";
}
