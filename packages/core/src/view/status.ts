import type { PermissionMode, RunsIn } from "../events/index.ts";
import { WORK_STATE_PRIORITY, type AgentPlace, type ExtraTeammate, type WorkState } from "../state/index.ts";

/** What the window knows about one agent right now (the server's display state). */
export interface AgentView {
  readonly agentId: string;
  readonly state: WorkState;
  readonly project?: string;
  readonly tool?: string;
  readonly since?: number;
  readonly statusLine?: string;
  /** Facts about the session that decided the status (For you), when Claude Code reported them. */
  readonly sessionSince?: number;
  readonly model?: string;
  /** Which release this agent is on, or true when newly hired and has not reported yet. */
  readonly newHire?: true;
  /** The outside tool the deciding session runs in (add-antigravity-agent), such as "Antigravity". */
  readonly outsideTool?: string;
  readonly runsIn?: RunsIn;
  readonly sessionName?: string;
  /** The feature (branch topic) the session works on (work-pipeline). */
  readonly feature?: string;
  readonly topic?: string;
  /** Which of your computers the deciding session runs on, such as "Laptop" (one-office). */
  readonly device?: string;
  /** Where a cloud request came from: the environment's name you set, and Claude Code's start code. */
  readonly cloudEnv?: string;
  readonly startedFrom?: string;
  /** The Claude cloud thread the session runs in, for "Open the thread" (only cloud sessions). */
  readonly threadId?: string;
  /** The pull request the session opened, as owner/repo#number, for "Show me" (show-me-opens-pr-or-thread). */
  readonly pullRequest?: string;
  /** Every pull request the deciding session reported (up to five, oldest first). */
  readonly pullRequests?: readonly string[];
  /** Each busy session with its computer, when the agent works on more than one (one-office). */
  readonly places?: readonly AgentPlace[];
  /** Harness facts (harness in the office): when the office last heard from the agent, its permission mode… */
  readonly lastHeardAt?: number;
  readonly permissionMode?: PermissionMode;
  /** …and, while it works as a helper, the agent that started it. */
  readonly helperOf?: string;
  /** Set for an extra teammate (one-teammate-per-thread): who they are, since they are not on the team list. */
  readonly extra?: ExtraTeammate;
}

export type StatusGroup = "working" | "needs-you" | "for-you" | "free" | "off";

interface StatusEntry {
  /** The status in plain words, for the list, board and card. */
  readonly word: string;
  /** The dot colour, a plain hex colour. */
  readonly colour: string;
  /** Which number of the summary line the agent counts towards. */
  readonly group: StatusGroup;
  /** What the name tag says instead of the project, when it says something else. */
  readonly tag?: string;
}

/**
 * One table for every status (Open/Closed): the dot, list, board, card and summary all read from here, so
 * they can never disagree. TypeScript fails the build if core adds a state this table does not cover.
 */
export const STATUS: Readonly<Record<WorkState, StatusEntry>> = {
  blocked: { word: "Waiting for you", colour: "#f08a24", group: "needs-you" },
  calling_tool: { word: "Working", colour: "#2fa36b", group: "working" },
  thinking: { word: "Thinking", colour: "#3b82c4", group: "working" },
  handoff: { word: "Handing off", colour: "#8a63d2", group: "working" },
  replied: { word: "Replied", colour: "#14a3a3", group: "for-you" },
  done: { word: "Done", colour: "#7cc47f", group: "free" },
  idle: { word: "Free", colour: "#9aa5a0", group: "free" },
  clocked_out: { word: "Off shift", colour: "#5d6763", group: "off", tag: "back later" },
};

/** "2 working · 1 needs you · 5 free" (the work words and the "needs you" number can be given, so they agree with the panel), plus "· 1 off shift" only when someone is. */
export function summaryLine(
  team: readonly AgentView[],
  waitingOnYou?: number,
  workWords?: readonly string[],
): string {
  const count = (group: StatusGroup) => team.filter((a) => STATUS[a.state].group === group).length;
  // The page passes the same number as the panel and the tab, which also counts threads no agent state shows.
  const needs = waitingOnYou ?? count("needs-you");
  // The same goes for the work: a teammate may hold several threads, so the page passes the panel's own words
  // ("2 working", "3 in review"...), counted from the same rows as every project header. Left out, teammates count.
  const work =
    workWords === undefined || workWords.length === 0 ? [`${count("working")} working`] : workWords;
  const parts = [...work, `${needs} ${needs === 1 ? "needs" : "need"} you`];
  parts.push(`${count("free")} free`);
  const off = count("off");
  if (off > 0) parts.push(`${off} off shift`);
  return parts.join(" · ");
}

/** Most urgent first, using core's priority list; ties keep roster order (a stable sort). */
export function byUrgency<T extends AgentView>(team: readonly T[]): T[] {
  return [...team].sort(
    (a, b) => WORK_STATE_PRIORITY.indexOf(a.state) - WORK_STATE_PRIORITY.indexOf(b.state),
  );
}
