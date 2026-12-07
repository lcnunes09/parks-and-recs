import {
  existsSync,
  lstatSync,
  mkdirSync,
  readdirSync,
  readlinkSync,
  symlinkSync,
  unlinkSync,
} from "node:fs";
import { join } from "node:path";

/*
 * Makes the team's helpers (`team/agents/*.md`) available to every project on this computer by linking them into
 * Claude Code's own agents folder (one-teammate-per-thread, "The team is available on every project").
 * Links, not copies, so an office update reaches them. Never overwrites a file you already have; disconnecting
 * removes only links that point into the office.
 */

/* eslint-disable security/detect-non-literal-fs-filename --
   Paths are the owner's own office folder and ~/.claude/agents, never outside input. */

export interface TeamLinkPlan {
  /** Helper files that would be linked. */
  readonly toLink: readonly string[];
  /** Helper files you already have under the same name (left alone). */
  readonly yours: readonly string[];
  /** Helper files already linked to this office. */
  readonly alreadyLinked: readonly string[];
}

const isHelper = (name: string): boolean => /^[a-z0-9][a-z0-9-]*\.md$/.test(name);

function helpersIn(source: string): string[] {
  try {
    return readdirSync(source).filter(isHelper).sort();
  } catch {
    return [];
  }
}

/** What a link at `path` points to, or undefined when it is not a link. */
function linkTarget(path: string): string | undefined {
  try {
    return lstatSync(path).isSymbolicLink() ? readlinkSync(path) : undefined;
  } catch {
    return undefined;
  }
}

const inside = (source: string, target: string | undefined): boolean =>
  target !== undefined && target.startsWith(`${source}/`);

export function planTeamLinks(source: string, target: string): TeamLinkPlan {
  const toLink: string[] = [];
  const yours: string[] = [];
  const alreadyLinked: string[] = [];
  for (const name of helpersIn(source)) {
    const there = join(target, name);
    if (linkTarget(there) === join(source, name)) alreadyLinked.push(name);
    else if (existsSync(there) || linkTarget(there) !== undefined) yours.push(name);
    else toLink.push(name);
  }
  return { toLink, yours, alreadyLinked };
}

/** Links every helper that is free to link, and returns their names. */
export function linkTeam(source: string, target: string): readonly string[] {
  const { toLink } = planTeamLinks(source, target);
  if (toLink.length > 0) mkdirSync(target, { recursive: true });
  for (const name of toLink) symlinkSync(join(source, name), join(target, name));
  return toLink;
}

/** Removes the links that point into the office, and only those. Returns their names. */
export function unlinkTeam(source: string, target: string): readonly string[] {
  let names: string[];
  try {
    names = readdirSync(target).filter(isHelper).sort();
  } catch {
    return [];
  }
  const removed: string[] = [];
  for (const name of names) {
    if (!inside(source, linkTarget(join(target, name)))) continue;
    unlinkSync(join(target, name));
    removed.push(name);
  }
  return removed;
}
