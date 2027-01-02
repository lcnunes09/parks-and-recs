import type {
  AgentDisplayState,
  AgentEvent,
  ChatLine,
  FeatureView,
  ThreadBoard,
  HeardProject,
  LifeView,
  Move,
  NeedsYouAlerts,
  ProjectAliases,
  ProjectNames,
  SaidAt,
} from "@parks-and-recs/core";
import type { SaidByOffice } from "../budget/fun-clock.ts";

/** Everything that travels on the office bus. */
export type OfficeMessage =
  | { readonly kind: "event_recorded"; readonly event: AgentEvent }
  | { readonly kind: "agent_changed"; readonly agent: AgentDisplayState }
  /** An evening thought or the star's thank-you, for every window's chat. */
  | { readonly kind: "office_said"; readonly line: SaidByOffice }
  /** Tokens were spent or a thought was kept: windows fetch the new budget report. */
  | { readonly kind: "budget_changed" }
  /** What the Cloud crew panel should say changed (the relay started or stopped refusing the read key). */
  | { readonly kind: "cloud_crew_changed" }
  /** The list of projects heard of in the last 30 days changed (a new project, a newer last note, or one aged out). */
  | { readonly kind: "projects_changed"; readonly projects: readonly HeardProject[] }
  /** The office lived another second of office life: every window draws it, and the chat tells its moves. */
  | {
      readonly kind: "life_lived";
      readonly life: LifeView;
      /** When that second ended, and what really happened in it (who went where). Only the office reads these. */
      readonly at: number;
      readonly moves: readonly Move[];
      /** The model-written lines said in that second, at their meeting. */
      readonly said: readonly SaidAt[];
    }
  /** The model wrote an invite: one line from the inviter to the invited, for the chat. */
  | { readonly kind: "invite_said"; readonly line: ChatLine }
  /** A new line in today's chat, for every window. */
  | { readonly kind: "chat_said"; readonly line: ChatLine }
  /** New work-token counts arrived, or a new day started: windows get the new figures (show-work-tokens). */
  | { readonly kind: "work_changed" }
  /** What the office can read of pull requests changed (read-pr-state-for-phases): the records or how far to trust them. */
  | { readonly kind: "pull_requests_changed" }
  /** A plan meter reading arrived: windows get the new meters (show-work-tokens). */
  | { readonly kind: "plan_changed" }
  /** The model rule's alerts or the owner's standing approvals changed: windows get the new view. */
  | { readonly kind: "model_rules_changed" }
  /** A feature moved, finished a stage, got approved or named: windows get the new board (work-pipeline). */
  | { readonly kind: "features_changed"; readonly features: readonly FeatureView[] }
  /** Threads waiting in line, or with no role, changed (seat-threads-by-role). */
  | { readonly kind: "threads_changed"; readonly threads: ThreadBoard }
  /** You changed a "Needs you alerts" switch: every window and office life (for Pixel) follow it. */
  | { readonly kind: "alerts_changed"; readonly alerts: NeedsYouAlerts }
  /** You renamed a project, or went back to its own name: every window shows the new names. */
  | { readonly kind: "project_names_changed"; readonly names: ProjectNames }
  /** You showed a project under another's name, or undid it: every window groups the same way. */
  | { readonly kind: "project_aliases_changed"; readonly aliases: ProjectAliases }
  /** You hid or restored a project on the Projects tab: every window updates live. */
  | { readonly kind: "project_hidden_changed"; readonly hidden: readonly string[] }
  /** What is and is not connected changed, or you named an environment: windows get the new rows (connect-every-project). */
  | { readonly kind: "connections_changed" }
  /** A release card opened, changed or closed, or Rosa's board changed: windows get the new releases. */
  | { readonly kind: "releases_changed" }
  /** The team list changed (a hire, a let-go, a rename): windows read it again (new-agents-join-office). */
  | { readonly kind: "team_changed" }
  /** Someone's desk or the built places changed: every window follows (bigger-office). */
  | {
      readonly kind: "desks_changed";
      readonly desks: Readonly<Record<string, string>>;
      readonly built: readonly string[];
    }
  /** The waiting requests, strangers or still-reporting list changed (new-agents-join-office). */
  | { readonly kind: "hires_changed" }
  /** A request to join arrived or was answered, or the approval switch changed: windows read the card again. */
  | { readonly kind: "joins_changed" }
  /** The agent library changed (a version, sharing or a waiting proposal): windows read it again (shared-agent-library). */
  | { readonly kind: "agent_library_changed" };
