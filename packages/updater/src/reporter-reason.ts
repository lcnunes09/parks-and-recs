/**
 * The reasons the reporter publish script may give for stopping, as a short allow-list. The updater shows only these
 * sentences, never other output (a stack trace, a service's answer), which could carry something private.
 */
const ALLOWED: readonly RegExp[] = [
  /^This project needs npm 12\.2\.3 or later 12\.x, but this computer has npm [\w.-]+\. [^\n]*$/,
  /^The libraries are not installed for this version of the project\. [^\n]*$/,
  /^office\.env needs OFFICE_RELAY_URL \(https\) and OFFICE_RELAY_COMPUTER_KEY\. See docs\/cloud-crew\.md\.$/,
  /^The relay did not take the (?:file|signed note) \(it answered \d{3}\)\.$/,
  /^The relay did not take the reporter\.$/,
  /^The reporter could not be (?:built|published)\.$/,
];

/** The marker that tells the updater a line is one of the script's own reasons. */
export const REASON_PREFIX = "parks-reason: ";

export function isAllowedReason(text: string): boolean {
  return ALLOWED.some((pattern) => pattern.test(text));
}

/** The line the script prints when it stops: the reason when allowed, else a generic sentence. */
export function reasonLine(text: string): string {
  return `${REASON_PREFIX}${isAllowedReason(text) ? text : "The reporter could not be published."}`;
}

/** The allowed reason in a script's error output, or undefined. */
export function plainReasonFrom(stderr: string): string | undefined {
  for (const line of stderr.split(/\r?\n/)) {
    if (!line.startsWith(REASON_PREFIX)) continue;
    const text = line.slice(REASON_PREFIX.length);
    if (isAllowedReason(text)) return text;
  }
  return undefined;
}
