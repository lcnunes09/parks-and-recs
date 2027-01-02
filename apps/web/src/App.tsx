import { Suspense, useCallback, useEffect, useMemo, useRef, useState, type ComponentType } from "react";
import { useStore } from "zustand";
import type { HireAction } from "@parks-and-recs/core";
import { AgentCard } from "./panels/AgentCard.tsx";
import { HireCard } from "./panels/HireCard.tsx";
import { ChatSection } from "./panels/ChatSection.tsx";
import { FreeSection } from "./panels/FreeSection.tsx";
import type { Turn } from "./panels/left-column-sizes.ts";
import {
  archivedSets,
  buildThreadPanel,
  noDeskCount,
  visibleGroups,
  panelCounts,
  phaseWords,
  releaseNeedsYou,
} from "./office-model/index.ts";
import { projectsForLibrary } from "./office-model/library-view.ts";
import { projectFilterWords } from "./panels/project-filter-words.ts";
import { ArchiveTab } from "./panels/ArchiveTab.tsx";
import { BoardTab } from "./panels/BoardTab.tsx";
import type { OfficeCodeActions } from "./panels/OfficeCodeCard.tsx";
import type { LocalFunActions } from "./panels/LocalFunCard.tsx";
import { ReleaseBoard } from "./panels/ReleaseBoard.tsx";
import {
  ReleaseCard,
  type AskedPress,
  type ConnectPress,
  type InstallPress,
  type ReleasePress,
} from "./panels/ReleaseCard.tsx";
import { ConnectCardHost } from "./panels/ConnectCard.tsx";
import { ControlTowerTab } from "./panels/ControlTowerTab.tsx";
import type { FreeTimeActions, RequestChoice, SeeRequest } from "./panels/RequestsGroup.tsx";
import { KeyHelp } from "./panels/KeyHelp.tsx";
import { OfflineBanner } from "./panels/OfflineBanner.tsx";
import { ProjectsTab } from "./panels/ProjectsTab.tsx";
import { SummaryLine } from "./panels/SummaryLine.tsx";
import { NewVersionNote } from "./panels/NewVersionNote.tsx";
import { ReadyToMergePill } from "./panels/ReadyToMergePill.tsx";
import { Tabs } from "./panels/Tabs.tsx";
import { useReadyToMerge } from "./panels/use-ready-to-merge.ts";
import { NoDeskLabel } from "./panels/NoDeskLabel.tsx";
import { ThreadsPanel } from "./panels/ThreadsPanel.tsx";
import { TokensTab } from "./panels/TokensTab.tsx";
import { YouCard } from "./panels/YouCard.tsx";
import type { AnswerQuestion, ModelAction } from "./panels/ModelRule.tsx";
import {
  MODEL_TOOL,
  healthByPullRequest,
  unreadLookup,
  unreadCount,
  healthReadAtByPullRequest,
  lampStates,
  pullRequestFactsOf,
  screenView,
  type NeedsYouAlerts,
  type LibraryDraft,
  type ScreenView,
} from "@parks-and-recs/core";
import { useJumpKey } from "./alert/use-jump-key.ts";
import { useStable } from "./alert/use-stable.ts";
import { useQueueSiren } from "./alert/use-queue-siren.ts";
import { useTabAlert } from "./alert/use-tab-alert.ts";
import {
  ceoWords,
  chatIsPaused,
  countedRequests,
  featureAsks,
  nameOf,
  nameOrId,
  needsYouQueue,
  screenAsksOf,
  readyCount,
  readyOwners,
  type FullLook,
  type ReleasesView,
  isPageStale,
} from "./office-model/index.ts";
import { createLifeStore, type LifeStore } from "./store/life-store.ts";
import { rowsOf, type AgentRow, type OfficeStore } from "./store/office-store.ts";

/** What the 3D room needs. Injected, so tests and browsers without 3D never load three.js. */
export interface RoomProps {
  readonly rows: readonly AgentRow[];
  readonly reducedMotion: boolean;
  readonly onSelect: (agentId: string) => void;
  /** Your look, so the room draws you as you chose. */
  readonly ceoLook: FullLook;
  /** Office life, ticked by the clock in main.tsx. Left out (as in tests), everyone stays at their desks. */
  readonly life?: LifeStore;
  /** Answers you marked "Got it", so the room stops glowing for them (show-tool-effects). */
  readonly seen?: ReadonlySet<string>;
  /** "Lantern over the desk" is on (needs-you-alert). */
  readonly lantern?: boolean;
  /** The agent whose card is open: only it, and anyone who needs you, has a speech bubble. */
  readonly picked?: string | undefined;
  /** Rosa's releases, for the cork board by her desk (rosa-releases-any-project). */
  readonly releases?: ReleasesView;
  /** A click on the cork board opens the release board panel. */
  readonly onOpenReleaseBoard?: () => void;
  /** The queue counter, wall screen and lamps, and whether she is glancing at the screen (office-siren). */
  readonly queue?: {
    readonly count: number;
    readonly screen: ScreenView;
    readonly green: boolean;
    readonly glancing: boolean;
  };
}

const TICK_MS = 15_000;

/** The current time, refreshed every few seconds so "for 3 min" and the clock stay right. */
function useNow(clock: () => number): number {
  const [now, setNow] = useState(clock);
  useEffect(() => {
    const timer = setInterval(() => {
      setNow(clock());
    }, TICK_MS);
    return () => {
      clearInterval(timer);
    };
  }, [clock]);
  return now;
}

export interface AppProps {
  readonly store: OfficeStore;
  readonly clock?: () => number;
  /** Whether the browser can draw the 3D room; without it the panels still work. */
  readonly has3D?: boolean;
  /** The 3D room. Left out (as in tests), only the panels are shown. */
  readonly Room?: ComponentType<RoomProps>;
  /** Phone-sized screen: the team starts folded, as in the prototype. */
  readonly narrow?: boolean;
  /** Office life, passed through to the room. */
  readonly life?: LifeStore;
  /** Sends your Approve or Deny to the office. Left out (as in tests), Needs you only points to Claude Code. */
  readonly onAnswer?: AnswerQuestion;
  /** Approve on a model alert or Remove on a standing approval. Left out, those buttons are hidden. */
  readonly onModelAction?: ModelAction;
  /** Sends your "Needs you alerts" switches to the office. Left out (as in tests), your card has no switches. */
  readonly onAlerts?: (alerts: NeedsYouAlerts) => void;
  /** Sends your tap on a stage's approval (work-pipeline). Left out, those asks only say what waits. */
  readonly onApproveFeature?: (project: string, feature: string, stage: string) => void;
  /** Names the feature of the thread a card is about. Left out, cards cannot name one. */
  readonly onNameFeature?: (agentId: string, name: string) => void;
  /** Sends the role you chose for a thread that named none. Left out, the row has no role choice. */
  readonly onChooseRole?: (sessionId: string, role: string) => void;
  /** Asks the office for one library agent's words, for its pop-up on Details. */
  readonly onOpenLibraryAgent?: (slug: string) => void;
  /** Saves, creates or resets a library agent (the office answers with a library_result). */
  readonly onLibraryEdit?: {
    readonly save: (slug: string, draft: LibraryDraft) => void;
    readonly create: (draft: LibraryDraft) => void;
    readonly reset: (slug: string) => void;
    readonly history: (slug: string) => void;
    /** Asks for the shared library address, or a new one (the old one stops). */
    readonly address: (replace: boolean) => void;
    readonly restore: (slug: string, version: number, shipped?: boolean) => void;
  };
  /** Sends your name for a project to the office (empty clears it). Left out (as in tests), cards have no Rename. */
  readonly onRenameProject?: (project: string, name: string) => void;
  /** Shows a project under another's name, or undoes it with an empty target ("Show under"). */
  readonly onShowProjectUnder?: (project: string, target: string) => void;
  /** Hides or restores a project on the Projects tab (reversible; deletes no events). */
  readonly onSetProjectHidden?: (project: string, hidden: boolean) => void;
  /** What the Office code card and the join requests can ask of the office. Left out (as in tests), they only show. */
  readonly officeCodeActions?: OfficeCodeActions;
  /** Local fun's switches and Check (local-fun-writer). Left out, the card only shows its state. */
  readonly localFunActions?: LocalFunActions;
  /** Your answer to a request and a confirmed "Clear diary". Left out (as in tests), nothing can be sent. */
  readonly freeTimeActions?: FreeTimeActions;
  /** Puts a cloud environment on your list (connect-every-project). */
  readonly onAddEnvironment?: (name: string) => void;
  /** Sends your press on a Release card (Release, Not now, Check again, edit). Left out (as in tests), the card only reads. */
  readonly onReleasePress?: (press: ReleasePress | AskedPress | InstallPress | ConnectPress) => void;
  /** Sends an owner decision (hire, decline, rename, let-go, etc.) over the live office socket. */
  readonly onHireAction?: (agentId: string, action: HireAction) => boolean;
  /** The office icon's own drawing, for the tab's waiting badge. Left out, only the tab title counts. */
  readonly iconSvg?: string;
  /** The projects the Threads panel showed last time (empty means every project), so a reload keeps your choice. */
  readonly shownProjects?: readonly string[];
  /** The projects that existed when that choice was made: one that is not here is new, and shows. */
  readonly knownProjects?: readonly string[];
  /** Called with each new choice and the projects that exist now, to remember them in this browser. Left out (as in tests), nothing is saved. */
  readonly onShownProjects?: (projects: string[], known: string[]) => void;
}

/**
 * Composition root for the window. With the 3D room, the room fills the window and the panels float over
 * it, as in prototype v4: one connected column on the left (summary, Needs you, Team, Chat), each
 * section folding on its header, so the office stays clear; views top right; camera and agent card bottom
 * right. Needs you lives only there: the other pages hide the column and show a "Needs you N" button while
 * something waits (prototype v6.9). Without the room (no 3D, or in tests), the same panels stack on a plain page.
 */
export function App({
  store,
  clock = Date.now,
  has3D = true,
  Room,
  narrow = false,
  life,
  onAnswer,
  onModelAction,
  onAlerts,
  onApproveFeature,
  onNameFeature,
  onChooseRole,
  onOpenLibraryAgent,
  onLibraryEdit,
  onRenameProject,
  onShowProjectUnder,
  onSetProjectHidden,
  officeCodeActions,
  localFunActions,
  freeTimeActions,
  onAddEnvironment,
  onReleasePress,
  onHireAction,
  iconSvg,
  shownProjects = [],
  knownProjects = [],
  onShownProjects,
}: AppProps) {
  const status = useStore(store, (s) => s.status);
  const version = useStore(store, (s) => s.version);
  const loadedVersion = useStore(store, (s) => s.loadedVersion);
  const chatHasText = useStore(store, (s) => s.chatHasText);
  const device = useStore(store, (s) => s.device);
  const team = useStore(store, (s) => s.team);
  const heardAgents = useStore(store, (s) => s.agents);
  const select = useStore(store, (s) => s.select);
  const selected = useStore(store, (s) => s.selected);
  const reducedMotion = useStore(store, (s) => s.reducedMotion);
  const ceoLook = useStore(store, (s) => s.ceoLook);
  const setCeoLook = useStore(store, (s) => s.setCeoLook);
  const youOpen = useStore(store, (s) => s.youOpen);
  const openYou = useStore(store, (s) => s.openYou);
  const seen = useStore(store, (s) => s.seen);
  const questions = useStore(store, (s) => s.questions);
  const chat = useStore(store, (s) => s.chat);
  const budget = useStore(store, (s) => s.budget);
  const modelRules = useStore(store, (s) => s.modelRules);
  const alerts = useStore(store, (s) => s.alerts);
  const officeCode = useStore(store, (s) => s.officeCode);
  const localFun = useStore(store, (s) => s.localFun);
  const localFunFailed = useStore(store, (s) => s.localFunFailed);
  const freeTime = useStore(store, (s) => s.freeTime);
  const pullRequests = useStore(store, (s) => s.pullRequests);
  // What GitHub says about each pull request, so merged or closed work moves to the Archive (and is never counted).
  const pullRequestFacts = useMemo(() => pullRequestFactsOf(pullRequests.records), [pullRequests.records]);
  // Only from a fresh reading: an old or not-connected one gives no status, so a stale "Ready to merge" cannot show.
  const pullRequestHealth = useMemo(() => healthByPullRequest(pullRequests), [pullRequests]);
  const pullRequestReadAt = useMemo(() => healthReadAtByPullRequest(pullRequests), [pullRequests]);
  // Why an open pull request has no status: only a quiet line on its row, never counted in Needs you.
  const pullRequestUnread = useMemo(() => unreadLookup(pullRequests), [pullRequests]);
  const notReadCount = useMemo(() => unreadCount(pullRequests), [pullRequests]);
  const releases = useStore(store, (s) => s.releases);
  const hires = useStore(store, (s) => s.hires);
  const hireActionResult = useStore(store, (s) => s.hireActionResult);
  const clearHireActionResult = useStore(store, (s) => s.clearHireActionResult);
  const [hireOpen, setHireOpen] = useState<string | undefined>();
  const connections = useStore(store, (s) => s.connections);
  const library = useStore(store, (s) => s.library);
  const libraryOpen = useStore(store, (s) => s.libraryOpen);
  const openLibrary = useStore(store, (s) => s.openLibrary);
  const closeLibrary = useStore(store, (s) => s.closeLibrary);
  const libraryResult = useStore(store, (s) => s.libraryResult);
  const clearLibraryResult = useStore(store, (s) => s.clearLibraryResult);
  const libraryHistory = useStore(store, (s) => s.libraryHistory);
  const libraryAddress = useStore(store, (s) => s.libraryAddress);
  const agentVersions = useStore(store, (s) => s.agentVersions);
  const [releaseOpen, setReleaseOpen] = useState<string | undefined>();
  const [boardOpen, setBoardOpen] = useState(false);
  const [connectOpen, setConnectOpen] = useState<string | undefined>();
  const codeResult = useStore(store, (s) => s.codeResult);
  const work = useStore(store, (s) => s.work);
  const plan = useStore(store, (s) => s.plan);
  const features = useStore(store, (s) => s.features);
  const threads = useStore(store, (s) => s.threads);
  const heardProjects = useStore(store, (s) => s.projects);
  const projectNames = useStore(store, (s) => s.projectNames);
  const projectAliases = useStore(store, (s) => s.projectAliases);
  const projectHidden = useStore(store, (s) => s.projectHidden);
  const refusedShowUnder = useStore(store, (s) => s.showUnderRefused);
  const refusedRename = useStore(store, (s) => s.renameRefused);
  // Without office life (as in most tests) a still, empty life store stands in, so the hooks below always run.
  const still = useMemo(() => createLifeStore(), []);
  const lifeStore = life ?? still;
  const ceo = useStore(lifeStore, (s) => s.ceo);
  const cardLife = useStore(lifeStore, (s) =>
    selected === undefined ? undefined : s.world.agents.get(selected),
  );
  const now = useNow(clock);
  // The projects the Threads panel shows; Chat follows the same choice (empty means every project).
  const [chosenProjects, setChosenProjects] = useState<string[]>([...shownProjects]);
  const [knownAtChoice, setKnownAtChoice] = useState<string[]>([...knownProjects]);
  const [view, setView] = useState("office");
  const [boardStart, setBoardStart] = useState<"threads" | "teammates">("threads");
  // Free and Chat take turns: one is open, the other is one row. Chat is open at the start every time, and only your
  // tap changes it (fixed-height-left-column); nothing is remembered.
  const [turn, setTurn] = useState<Turn>("chat");
  const takeTurn = (next: Turn) => {
    setTurn(next);
    turnTapped.current = true;
  };
  const turnTapped = useRef(false);
  const column = useRef<HTMLElement>(null);
  useEffect(() => {
    // After a tap, focus goes to the heading of the part that opened, which folds it again.
    if (!turnTapped.current) return;
    turnTapped.current = false;
    column.current?.querySelector<HTMLElement>("[data-turn-head]")?.focus();
  }, [turn]);
  const closeCard = useCallback(() => {
    select(undefined);
  }, [select]);
  const closeYou = useCallback(() => {
    openYou(false);
  }, [openYou]);

  // An agent you just answered stops waiting at once, not when its next note arrives: its note is the one that was
  // current when you answered, so a newer note (a new ask) brings the wait back.
  const [answered, setAnswered] = useState<ReadonlyMap<string, number>>(new Map());
  const answer = useCallback<AnswerQuestion>(
    (id, behavior, allowFor) => {
      const asked = questions.find((q) => q.id === id);
      const agent = asked === undefined ? undefined : heardAgents.get(asked.agentId);
      if (agent?.state === "blocked") {
        setAnswered((before) => new Map(before).set(agent.agentId, agent.since ?? 0));
      }
      if (allowFor === undefined) onAnswer?.(id, behavior);
      else onAnswer?.(id, behavior, allowFor);
    },
    [questions, heardAgents, onAnswer],
  );
  const agents = useMemo(() => {
    const now = new Map(heardAgents);
    for (const [agentId, since] of answered) {
      const agent = now.get(agentId);
      if (agent?.state === "blocked" && (agent.since ?? 0) === since) {
        now.set(agentId, { ...agent, state: "thinking" });
      }
    }
    return now;
  }, [heardAgents, answered]);

  // What the Archive holds (clear-stale-approvals): worked out once, from the same rows the panel shows, so the
  // header, the tab, the lantern and the N key can never count what the panel has archived.
  const panelRows = useMemo(
    () => rowsOf({ team, agents, device, budget, work, projectNames }),
    [team, agents, device, budget, work, projectNames],
  );
  const threadPanel = useMemo(
    () =>
      buildThreadPanel({
        rows: panelRows,
        features,
        threads,
        names: projectNames,
        aliases: projectAliases,
        now,
        pullRequestFacts,
        pullRequestHealth,
        pullRequestReadAt,
        pullRequestUnread,
        releases,
        agentVersions,
      }),
    [
      panelRows,
      features,
      threads,
      projectNames,
      projectAliases,
      now,
      pullRequestFacts,
      pullRequestHealth,
      pullRequestReadAt,
      pullRequestUnread,
      releases,
      agentVersions,
    ],
  );
  const archive = useMemo(() => archivedSets(threadPanel), [threadPanel]);
  const openQuestions = useMemo(
    () => questions.filter((q) => !archive.agents.has(q.agentId)),
    [questions, archive],
  );
  // Who waits, in the tray's order: the tab and the N key read the same queue as Needs you.
  const queue = useMemo(() => {
    const waitingRows = panelRows.filter((r) => !archive.agents.has(r.agentId));
    const modelQuestions = onAnswer === undefined ? [] : questions.filter((q) => q.tool === MODEL_TOOL);
    const openFeatures = features.filter((f) => !archive.keys.has(`feature:${f.project}/${f.name}`));
    // Requests only count when the owner turned "Count requests in Needs you" on; otherwise there are none to add.
    const requestAsks = countedRequests(freeTime, localFun?.countRequests === true).map((r) => ({
      agentId: r.agent,
    }));
    return needsYouQueue(waitingRows, modelQuestions, featureAsks(openFeatures, waitingRows), requestAsks);
  }, [panelRows, archive, questions, onAnswer, features, freeTime, localFun]);
  // "See request" in the Free-time log: back to the office, to that entry, ringed for two seconds.
  const [seeRequest, setSeeRequest] = useState<SeeRequest | undefined>();
  // One number for everything that waits on you: the summary line, the panel, the tab, the lantern and the N key.
  const waitingOnYou =
    queue.count + officeCode.waiting.length + releaseNeedsYou(releases).length + hires.waiting.length;
  // Pull requests ready to merge: their own count and list, read from the same GitHub reading as the row chips.
  // Never part of the Needs you queue above, the lantern, the N key or any sound.
  const readyToMerge = useReadyToMerge(pullRequests);
  const readyOwnersByKey = useMemo(() => readyOwners(threadPanel), [threadPanel]);
  useTabAlert(queue.count, alerts.tabCount && status !== "no-key", iconSvg, readyCount(readyToMerge.list));
  useJumpKey(queue.agents, selected, select, alerts.jumpKey && status !== "no-key");
  // The queue counter, wall screen and lamps in the room (office-siren): the same count as the tab and the N key.
  // The green lamp reads only the pill's list and its own switch; it is never part of the count.
  // `heard`: the office has sent its first picture; before that the count is only a placeholder.
  const siren = useQueueSiren({ count: queue.count, heard: team.length > 0, settings: alerts, clock });
  const screen = useStable(screenView(queue.count, screenAsksOf(threadPanel.groups)));
  const queueScene = useMemo(
    () => ({
      count: queue.count,
      screen,
      green: lampStates({
        count: queue.count,
        ready: readyCount(readyToMerge.list),
        greenLamp: alerts.greenLamp,
      }).green,
      glancing: siren.glancing,
    }),
    [queue.count, screen, readyToMerge.list, alerts.greenLamp, siren.glancing],
  );

  if (status === "no-key") return <KeyHelp />;

  // The panel reads every row, archived asks included; the room and the card see an archived ask as quiet, so no
  // lantern burns and no Allow button shows for a question nobody is waiting on any more.
  const rows = panelRows;
  const shownRows = rows.map((r) =>
    archive.agents.has(r.agentId) && r.state === "blocked" ? { ...r, state: "idle" as const } : r,
  );
  const star = rows.find((r) => r.star === true);
  const card = rows.find((r) => r.agentId === selected);
  const titleOf = (agentId: string) =>
    nameOrId(
      rows.find((r) => r.agentId === agentId),
      agentId,
    );
  // The open card follows the office: it shows the release wherever it is now, and closes when it is gone.
  const releaseCard = [...releases.open, ...releases.held, ...releases.done].find(
    (r) => r.id === releaseOpen,
  );
  const hireCard = hires.waiting.find((record) => record.agentId === hireOpen);
  const floating = has3D && Room !== undefined;
  // The saved choice only counts for projects that have a thread now; with none of them present, every project shows
  // (and the choice stays saved for when they come back).
  const builtPanel = buildThreadPanel({
    rows,
    features,
    threads,
    names: projectNames,
    aliases: projectAliases,
    now,
    pullRequestFacts,
    pullRequestHealth,
    pullRequestReadAt,
    pullRequestUnread,
    releases,
    agentVersions,
  });
  const panelGroups = builtPanel.groups;
  const panelFree = builtPanel.free;
  const present = new Set(panelGroups.map((g) => g.project));
  const chosenPresent = chosenProjects.filter((project) => present.has(project));
  // A project that was not there when you chose is new, and shows: an old choice never hides what you had not met.
  // Every project the office knows: reported by a hook or seen on a thread, sorted, each once.
  const libraryProjects = projectsForLibrary(
    (heardProjects ?? []).map((project) => project.name),
    present,
  );
  const projectsShown =
    chosenPresent.length === 0
      ? []
      : [
          ...chosenPresent,
          ...[...present].filter(
            (project) => !chosenProjects.includes(project) && !knownAtChoice.includes(project),
          ),
        ];
  // What your project choice is hiding, for the Control tower's line about cloud threads.
  const hiddenGroups =
    projectsShown.length === 0 ? [] : panelGroups.filter((g) => !projectsShown.includes(g.project));
  const hiddenByChoice = {
    projects: hiddenGroups.map((g) => g.name),
    threads: hiddenGroups.reduce((sum, g) => sum + g.rows.length, 0),
  };
  const chooseProjects = (next: string[]) => {
    const known = [...present].sort();
    setChosenProjects(next);
    setKnownAtChoice(known);
    onShownProjects?.(next, known);
  };
  return (
    <div className={floating ? "office floating" : "office"} data-view={view}>
      {floating ? (
        <Suspense fallback={<p className="room-loading">Opening the 3D room…</p>}>
          <Room
            rows={shownRows}
            reducedMotion={reducedMotion}
            onSelect={select}
            ceoLook={ceoLook}
            seen={seen}
            {...(life ? { life } : {})}
            lantern={alerts.lantern}
            queue={queueScene}
            picked={selected}
            releases={releases}
            onOpenReleaseBoard={() => {
              setBoardOpen(true);
            }}
          />
        </Suspense>
      ) : (
        !has3D && (
          <p className="note">The 3D room is unavailable in this browser. Everything else still works.</p>
        )
      )}
      {isPageStale(loadedVersion, version) && (
        <NewVersionNote
          unsentChat={chatHasText}
          onReload={() => {
            window.location.reload();
          }}
        />
      )}
      <NoDeskLabel
        count={noDeskCount({
          ...builtPanel,
          groups: visibleGroups(panelGroups, projectsShown, projectAliases),
        })}
        onOpen={() => {
          // The first row without a desk: bring it into view and focus its title, so the owner lands on it.
          const first = visibleGroups(panelGroups, projectsShown, projectAliases)
            .flatMap((g) => g.rows)
            .find((r) => r.noDesk !== undefined && (r.phase === "working" || r.phase === "answered"));
          const row =
            first === undefined
              ? null
              : document.querySelector<HTMLElement>(`[data-row-key="${CSS.escape(first.key)}"]`);
          row?.scrollIntoView({ block: "nearest" });
          row?.querySelector<HTMLElement>(".thread-title")?.focus();
        }}
      />
      <section ref={column} className="card side" aria-label="Office panels">
        <SummaryLine
          rows={shownRows}
          now={now}
          version={version}
          waitingOnYou={waitingOnYou}
          work={phaseWords(panelCounts(threadPanel))}
        />
        <ThreadsPanel
          agentVersions={agentVersions}
          rows={rows}
          features={features}
          threads={threads}
          names={projectNames}
          aliases={projectAliases}
          now={now}
          pullRequestFacts={pullRequestFacts}
          pullRequestHealth={pullRequestHealth}
          pullRequestReadAt={pullRequestReadAt}
          pullRequestUnread={pullRequestUnread}
          count={waitingOnYou}
          onSelect={select}
          chosen={projectsShown}
          onChoose={chooseProjects}
          questions={openQuestions}
          modelRules={modelRules}
          {...(onAnswer ? { onAnswer: answer } : {})}
          {...(onApproveFeature ? { onApproveFeature } : {})}
          {...(onChooseRole ? { onChooseRole } : {})}
          joinRequests={officeCode.waiting}
          releases={releaseNeedsYou(releases)}
          releaseCards={releases}
          onReviewRelease={setReleaseOpen}
          hires={hires.waiting}
          onReviewHire={(agentId) => {
            clearHireActionResult();
            setHireOpen(agentId);
          }}
          {...(officeCodeActions ? { onJoinAnswer: officeCodeActions.answer } : {})}
          requests={freeTime.requests}
          requestsCounted={localFun?.countRequests === true}
          {...(freeTimeActions
            ? {
                onRequestAnswer: (id: string, choice: RequestChoice) => {
                  freeTimeActions.answerRequest(id, choice);
                },
              }
            : {})}
          seeRequest={seeRequest}
          narrow={narrow}
          turn={turn}
          onOpenArchive={() => {
            setView("archive");
          }}
          onTeamDetails={() => {
            setBoardStart("teammates");
            setView("board");
          }}
        />
        <FreeSection
          rows={rows}
          free={panelFree}
          open={turn === "free"}
          onSelect={select}
          onToggle={() => {
            takeTurn(turn === "free" ? "chat" : "free");
          }}
        />
        <ChatSection
          rows={shownRows}
          chat={chat}
          projects={projectsShown}
          projectWords={projectFilterWords(projectsShown, panelGroups)}
          paused={chatIsPaused(freeTime, now)}
          open={turn === "chat"}
          onToggle={() => {
            takeTurn(turn === "chat" ? "free" : "chat");
          }}
        />
      </section>
      <Tabs
        selected={view}
        onSelect={setView}
        trailing={
          <ReadyToMergePill
            list={readyToMerge.list}
            now={now}
            checkedAt={pullRequests.checkedAt}
            phone={narrow}
            owners={readyOwnersByKey}
            pulse={readyToMerge.pulse}
            notRead={notReadCount}
          />
        }
        tabs={[
          { id: "office", label: "Office", panel: null },
          {
            id: "projects",
            label: "Projects",
            panel: (
              <ProjectsTab
                rows={rows}
                now={now}
                features={features}
                names={projectNames}
                {...(refusedRename ? { refused: refusedRename } : {})}
                {...(onRenameProject ? { onRename: onRenameProject } : {})}
                aliases={projectAliases}
                hidden={projectHidden}
                {...(onSetProjectHidden ? { onSetHidden: onSetProjectHidden } : {})}
                {...(onShowProjectUnder ? { onShowUnder: onShowProjectUnder } : {})}
                {...(refusedShowUnder ? { showUnderRefused: refusedShowUnder } : {})}
                {...(heardProjects ? { heard: heardProjects } : {})}
              />
            ),
          },
          {
            id: "board",
            label: "Board",
            panel: (
              <BoardTab
                {...(onOpenLibraryAgent !== undefined && onLibraryEdit !== undefined
                  ? {
                      details: {
                        library,
                        team,
                        open: libraryOpen,
                        onOpen: (slug: string) => {
                          openLibrary(slug);
                          onOpenLibraryAgent(slug);
                        },
                        onClose: closeLibrary,
                        projects: libraryProjects,
                        result: libraryResult,
                        onClearResult: clearLibraryResult,
                        onSave: onLibraryEdit.save,
                        onCreate: onLibraryEdit.create,
                        onReset: onLibraryEdit.reset,
                        history: libraryHistory,
                        onHistory: onLibraryEdit.history,
                        address: libraryAddress,
                        onAddress: onLibraryEdit.address,
                        onRestore: onLibraryEdit.restore,
                      },
                    }
                  : {})}
                key={boardStart}
                startView={boardStart}
                rows={rows}
                now={now}
                onSelect={select}
                modelRules={modelRules}
                features={features}
                threads={threads}
                pullRequestHealth={pullRequestHealth}
                pullRequestFacts={pullRequestFacts}
                pullRequestReadAt={pullRequestReadAt}
                pullRequestUnread={pullRequestUnread}
                ceoLook={ceoLook}
                onOpenYou={() => {
                  openYou(true);
                }}
                {...(onChooseRole ? { onChooseRole } : {})}
              />
            ),
          },
          {
            // No number and no colour: history never asks for attention (clear-stale-approvals).
            id: "archive",
            label: "Archive",
            panel: <ArchiveTab archived={threadPanel.archived} names={projectNames} now={now} />,
          },
          {
            id: "tokens",
            label: "Tokens",
            panel: (
              <TokensTab
                budget={budget}
                work={work}
                plan={plan}
                now={now}
                rows={rows}
                modelRules={modelRules}
                onSelect={select}
                {...(star ? { starName: nameOf(star) } : {})}
              />
            ),
          },
          {
            id: "tower",
            label: narrow ? "Tower" : "Control tower",
            // A quiet slate count of what is not connected: never part of Needs you, and none at zero.
            ...(connections !== undefined && connections.notConnectedCount > 0
              ? { count: { value: connections.notConnectedCount, label: "not connected" } }
              : {}),
            panel: (
              <ControlTowerTab
                rows={rows}
                now={now}
                onSelect={select}
                modelRules={modelRules}
                plan={plan}
                officeCode={officeCode}
                localFun={localFun}
                localFunFailed={localFunFailed}
                freeTime={freeTime}
                {...(localFunActions ? { localFunActions } : {})}
                onSeeRequest={(id) => {
                  setView("office");
                  setSeeRequest((before) => ({ id, tick: (before?.tick ?? 0) + 1 }));
                }}
                codeResult={codeResult}
                phone={narrow}
                releases={releases}
                {...(onReleasePress === undefined
                  ? {}
                  : {
                      onCheckInstall: (repo: string) => {
                        onReleasePress({ action: "check-install", id: repo });
                      },
                    })}
                githubReading={pullRequests}
                projectNames={projectNames}
                hiddenByChoice={hiddenByChoice}
                {...(connections ? { connections } : {})}
                {...(onAddEnvironment ? { onAddEnvironment } : {})}
                onOpenReleaseBoard={() => {
                  setBoardOpen(true);
                }}
                onOpenConnect={setConnectOpen}
                {...(officeCodeActions ? { officeCodeActions } : {})}
                {...(onModelAction ? { onModelAction } : {})}
              />
            ),
          },
        ]}
      />
      {view !== "office" && queue.count > 0 && (
        // Needs you lives in the office's left column; on the other pages this takes you back to it.
        <button
          type="button"
          className="needs-you-button"
          onClick={() => {
            setView("office");
          }}
        >
          Needs you {queue.count}
        </button>
      )}
      <OfflineBanner status={status} />
      {boardOpen && releaseCard === undefined && (
        <ReleaseBoard
          view={releases}
          onReview={setReleaseOpen}
          onRelease={(id) => {
            onReleasePress?.({ action: "check-again", id });
            setReleaseOpen(id);
          }}
          onClose={() => {
            setBoardOpen(false);
          }}
          onOpenConnect={(repo) => {
            setBoardOpen(false);
            setConnectOpen(repo);
          }}
          {...(onReleasePress === undefined ? {} : { onAskedPress: onReleasePress })}
        />
      )}
      {connectOpen !== undefined && (
        // The card follows the office: it ticks as pieces come in place, and closes when its project is gone.
        <ConnectCardHost
          cards={releases.connecting}
          repo={connectOpen}
          rosa={rows.find((r) => r.agentId === "release-keeper")}
          now={now}
          {...(onReleasePress === undefined
            ? {}
            : {
                onNotNow: (repo: string) => {
                  onReleasePress({ action: "connect-not-now", id: repo });
                },
              })}
          onClose={() => {
            setConnectOpen(undefined);
          }}
        />
      )}
      {releaseCard !== undefined && (
        <ReleaseCard
          entry={releaseCard}
          rosa={rows.find((r) => r.agentId === "release-keeper")}
          onPress={onReleasePress ?? (() => undefined)}
          canPress={onReleasePress !== undefined}
          {...(releases.computerName === undefined ? {} : { computerName: releases.computerName })}
          onClose={() => {
            setReleaseOpen(undefined);
          }}
        />
      )}
      {hireCard !== undefined && (
        <HireCard
          record={hireCard}
          hiredCount={hires.hired.length}
          lastResult={hireActionResult}
          onAction={(agentId, action) => {
            clearHireActionResult();
            return onHireAction?.(agentId, action) ?? false;
          }}
          onClose={() => {
            clearHireActionResult();
            setHireOpen(undefined);
          }}
        />
      )}
      {card && (
        <AgentCard
          row={card}
          team={rows}
          now={now}
          onClose={closeCard}
          life={cardLife}
          titleOf={titleOf}
          modelRules={modelRules}
          {...(onNameFeature ? { onNameFeature } : {})}
          freeTime={freeTime}
          freeTimeOn={localFun?.on === true && localFun.choices}
          {...(freeTimeActions ? { onClearDiary: freeTimeActions.clearDiary } : {})}
          {...(onHireAction
            ? {
                onLetGo: (agentId: string) => {
                  clearHireActionResult();
                  return onHireAction(agentId, { action: "let-go" });
                },
                letGoResult: hireActionResult,
              }
            : {})}
        />
      )}
      {youOpen && (
        <YouCard
          look={ceoLook}
          onLook={setCeoLook}
          onClose={closeYou}
          where={ceoWords(ceo)}
          onWalk={(place) => {
            lifeStore.getState().walkToPlace(place);
          }}
          {...(onAlerts ? { alerts, onAlerts } : {})}
        />
      )}
    </div>
  );
}
