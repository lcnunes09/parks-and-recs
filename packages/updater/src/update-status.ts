/* eslint-disable security/detect-object-injection -- the key is one of the four named steps, never outside input */
/*
 * The update status (automatic-updates): everything the office says about "am I up to date?", computed as a pure
 * function of facts. Each fact comes from one small port elsewhere; here nothing touches git, the network or a file,
 * so every sentence the office will show is covered by a plain test.
 *
 * Two rules shape it. The office states only what it knows ("not known yet" rather than a guess), and it names one
 * action at a time, in a fixed order, with the count of what is still waiting behind it. The screens are not drawn
 * here; the UX designer owns them.
 */

import { PINNED_NPM } from "./pinned-npm.ts";

export type ItemState = "up to date" | "behind" | "not known yet" | "not applicable";
export type CloneState = { readonly ok: true } | { readonly ok: false; readonly why: string };

/** What the office could read. `undefined` means "could not read it", never "no". */
export interface UpdateFacts {
  /** When the facts were gathered (ISO, UTC); the screen shows it in local time. */
  readonly checkedAt: string;
  /** GitHub or the relay could not be reached, so the facts are not trustworthy. */
  readonly checkFailed: boolean;
  /** An update is being applied right now. */
  readonly updating: boolean;
  readonly autoOn: boolean;
  /** This computer has a relay set up (its address and key in office.env). */
  readonly relayConfigured: boolean;
  /** Merged commits not yet in this computer's copy. */
  readonly codeBehind: number | undefined;
  /** A newer release exists than the running office. */
  readonly releaseBehind: boolean | undefined;
  /** Merged changes that ship in the office and are in no release yet. */
  readonly unreleased: number | undefined;
  readonly relayBehind: boolean | undefined;
  readonly reporterBehind: boolean | undefined;
  /** What the cloud threads' own notes say: the current reporter, an older one, or none has reported since it changed. */
  readonly cloudReporter: "current" | "older" | "none";
  /** A cloud thread has reported in using the stable setup (once true it stays true). */
  readonly stableSetupConfirmed: boolean;
  readonly cloudflareSignedIn: boolean | undefined;
  readonly clone: CloneState | undefined;
  /** The stable setup line, to copy; it holds an address and a public key only. */
  readonly cloudSetupLine?: string;
  /** A step that failed several times in a row and was stopped, so it is not retried (automatic-updates). */
  readonly stuck?: StuckStep;
  /** Other computers that reported their own state. */
  readonly otherComputers: readonly { readonly name: string; readonly behind: boolean }[];
}

export type StuckStep = "bring_in_changes" | "install_dependencies" | "relay_and_reporter" | "release";

export type ActionKind =
  | "clean_folder"
  | "sign_in_cloudflare"
  | "fix_failed_step"
  | "update_now"
  | "paste_cloud_line"
  | "publish_release";

/** What to look at for each step that keeps failing: one plain sentence and the command that shows the reason. */
const STUCK_HELP: Record<StuckStep, { readonly what: string; readonly command: string }> = {
  bring_in_changes: {
    what: "Bringing in the merged changes failed several times, so the office stopped trying.",
    command: "git pull",
  },
  install_dependencies: {
    what: "Installing the project's packages failed several times, so the office stopped trying.",
    command: `npx -y ${PINNED_NPM} ci`,
  },
  relay_and_reporter: {
    what: "Putting the relay or the cloud reporter online failed several times, so the office stopped trying.",
    command: "npm run office:sync-cloud",
  },
  release: {
    what: "Updating to the new release failed several times, so the office stopped trying.",
    command: "npm run office:update",
  },
};

/** One thing for you to do: what, where, what changes afterwards, and the command ready to copy. */
export interface UpdateAction {
  readonly kind: ActionKind;
  readonly what: string;
  readonly where: string;
  readonly after: string;
  readonly command?: string;
  /** Said only where the office cannot see whether you did it. */
  readonly cannotSee?: string;
}

export type UpdateState = "up_to_date" | "updating" | "will_handle" | "needs_you" | "cannot_check";

export interface UpdateStatus {
  readonly state: UpdateState;
  readonly headline: string;
  /** What the office will do by itself (auto on), in plain words. */
  readonly will: readonly string[];
  readonly action?: UpdateAction;
  /** How many more things wait behind the named action. */
  readonly more: number;
  readonly items: {
    readonly code: ItemState;
    readonly release: ItemState;
    readonly relay: ItemState;
    readonly reporter: ItemState;
    readonly cloud: ItemState;
  };
  /** Other computers that said they are behind: information, never a task. */
  readonly otherBehind: readonly string[];
  readonly checkedAt: string;
}

const flag = (behind: boolean | undefined): ItemState =>
  behind === undefined ? "not known yet" : behind ? "behind" : "up to date";

function itemsOf(facts: UpdateFacts): UpdateStatus["items"] {
  const relay = (value: boolean | undefined): ItemState =>
    facts.relayConfigured ? flag(value) : "not applicable";
  return {
    code: flag(
      facts.codeBehind === undefined ? undefined : facts.codeBehind > 0 || facts.releaseBehind === true,
    ),
    release: flag(facts.unreleased === undefined ? undefined : facts.unreleased > 0),
    relay: relay(facts.relayBehind),
    reporter: relay(facts.reporterBehind),
    cloud: !facts.relayConfigured
      ? "not applicable"
      : facts.cloudReporter === "current"
        ? "up to date"
        : facts.cloudReporter === "older"
          ? "behind"
          : "not known yet",
  };
}

const plural = (count: number, one: string, many: string) => `${String(count)} ${count === 1 ? one : many}`;

/** The actions that are open right now, in the fixed order of importance. */
function actionsOf(
  facts: UpdateFacts,
  waiting: { code: boolean; relay: boolean; reporter: boolean },
): UpdateAction[] {
  const actions: UpdateAction[] = [];
  const anythingToApply = waiting.code || waiting.relay || waiting.reporter;

  if (anythingToApply && facts.clone?.ok === false) {
    actions.push({
      kind: "clean_folder",
      what: `Clear the project folder so the update can be applied: ${facts.clone.why}.`,
      where: "In the project folder on this computer.",
      after: "The update will be applied, and nothing you worked on is touched.",
    });
  }
  if (waiting.relay && facts.cloudflareSignedIn === false) {
    actions.push({
      kind: "sign_in_cloudflare",
      what: "Sign in to Cloudflare so the relay can be put online.",
      where: "In a terminal on this computer.",
      after: "The update will finish by itself afterwards.",
      command: "cd apps/relay && npx wrangler login",
    });
  }
  if (facts.stuck !== undefined) {
    const help = STUCK_HELP[facts.stuck];
    actions.push({
      kind: "fix_failed_step",
      what: help.what,
      where: "In a terminal in the project folder on this computer. This command shows the reason.",
      after: "Once it works, the office carries on by itself.",
      command: help.command,
    });
  }
  if (!facts.autoOn && anythingToApply && facts.clone?.ok !== false) {
    actions.push({
      kind: "update_now",
      what: "Apply the waiting update.",
      where: "In a terminal on this computer.",
      after: "This computer, the relay and the cloud reporter will match the latest merged work.",
      command: "parks-update",
    });
  }
  if (facts.relayConfigured && !facts.stableSetupConfirmed) {
    actions.push({
      kind: "paste_cloud_line",
      what: "Paste the cloud setup line into your cloud environment's setup script, once, then start a new thread.",
      where: "In your cloud environment's settings on Claude.",
      after:
        "Cloud threads then keep their reporter current by themselves, and this line never changes again.",
      ...(facts.cloudSetupLine !== undefined ? { command: facts.cloudSetupLine } : {}),
      cannotSee:
        "The office cannot see whether it was pasted; it will notice when a cloud thread reports in.",
    });
  }
  if (facts.unreleased !== undefined && facts.unreleased > 0) {
    actions.push({
      kind: "publish_release",
      what:
        `${plural(facts.unreleased, "change", "changes")} that affect the office ${facts.unreleased === 1 ? "waits" : "wait"} ` +
        "for a release and do not reach the office until one is published. Publishing is your decision.",
      where: "On GitHub, in the project's releases.",
      after: "Your computers can then update to it.",
    });
  }
  return actions;
}

export function updateStatus(facts: UpdateFacts): UpdateStatus {
  const items = itemsOf(facts);
  const otherBehind = facts.otherComputers
    .filter((computer) => computer.behind)
    .map((computer) => computer.name);
  const base = { items, otherBehind, checkedAt: facts.checkedAt, will: [] as readonly string[], more: 0 };

  if (facts.checkFailed || facts.codeBehind === undefined) {
    return {
      ...base,
      state: "cannot_check",
      headline: "Could not check for updates just now. It will try again soon.",
    };
  }

  const waiting = {
    code: facts.codeBehind > 0 || facts.releaseBehind === true,
    relay: facts.relayConfigured && facts.relayBehind === true,
    reporter: facts.relayConfigured && facts.reporterBehind === true,
  };
  if (facts.updating) {
    return { ...base, state: "updating", headline: "Updating now. Nothing for you to do." };
  }

  const actions = actionsOf(facts, waiting);
  const [action, ...rest] = actions;
  // What the office would do by itself: only with auto on, and only the steps that nothing blocks.
  const canDo = (step: "code" | "relay" | "reporter") => {
    if (!facts.autoOn || !waiting[step] || facts.clone?.ok === false) return false;
    return step !== "relay" || facts.cloudflareSignedIn !== false;
  };
  const will = [
    ...(canDo("code") ? ["bring in the merged changes"] : []),
    ...(canDo("reporter") ? ["publish the cloud reporter"] : []),
    ...(canDo("relay") ? ["put the relay online"] : []),
  ];

  if (action !== undefined) {
    return {
      ...base,
      state: "needs_you",
      headline: "One thing left for you.",
      will,
      action,
      more: rest.length,
    };
  }
  if (will.length > 0) {
    return {
      ...base,
      state: "will_handle",
      headline: "An update is waiting. The office will handle it and you need to do nothing.",
      will,
    };
  }
  return { ...base, state: "up_to_date", headline: "You are up to date." };
}
