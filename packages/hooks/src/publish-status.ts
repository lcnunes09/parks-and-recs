/*
 * What `npm run office:publish-reporter` says when it ends (quiet-publish-reporter): one plain line, so seeing the
 * command run never makes it look like a step is waiting. The long cloud setup line is printed only when you must
 * paste it (a new key, or a line that differs from the one you were last shown) or when you ask for it.
 *
 * The office cannot see whether the line was pasted into a cloud environment. "Nothing to do" therefore means "the
 * line has not changed since you were last shown it", and the first time (nothing remembered) it says so honestly.
 */
export interface PublishFacts {
  readonly line: string;
  /** The line this computer last showed you, or undefined when none was ever shown here. */
  readonly knownLine: string | undefined;
  /** The reporter online already matched, so nothing was sent. */
  readonly unchanged: boolean;
  readonly keyCreated: boolean;
  readonly n: number;
  readonly showLine: boolean;
}

export function describePublish(facts: PublishFacts): string {
  const { line } = facts;
  if (facts.keyCreated) {
    return `A new signing key was made on this computer (it stays here), so your cloud setup line is a new one. Paste it once into your cloud environment's setup script, replacing the old line, then start a new thread:\n\n  ${line}`;
  }
  if (facts.knownLine !== undefined && facts.knownLine !== line) {
    return `Your cloud setup line changed (a new relay address or key). Paste the new line once into your cloud environment's setup script, replacing the old one, then start a new thread:\n\n  ${line}`;
  }
  if (facts.knownLine === undefined) {
    return `This is your cloud setup line. If your cloud environment already has this exact line, you have nothing to do; the office cannot see what you pasted, so check once. It never changes when the reporter does:\n\n  ${line}`;
  }
  const first = facts.unchanged
    ? "Nothing to do. The signed line has not changed since you last saw it, so your cloud environments still use it."
    : "Nothing to paste. The reporter was updated; the setup line did not change, and cloud threads pick up the new reporter by themselves.";
  return facts.showLine ? `${first}\n\n  ${line}` : first;
}
