import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { homedir, hostname as machineHostname } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import {
  lifeClock,
  parseOfficeCode,
  statusLineOwner,
  type AgentEvent,
  type Clock,
  type HireRecord,
  type LibraryAddressView,
  type PlanLimits,
  type PlanView,
  isDeviceName,
  mergedPullRequests,
  resolveReadRepos,
  type PullRequestSource,
  type Roster,
  type SeatedMember,
} from "@parks-and-recs/core";
import { startUpdateChecks } from "./updates/update-checks.ts";
import { cloudSeenWriter, tapCloudSeen } from "./updates/cloud-seen.ts";
import { InProcessEventBus } from "./bus/in-process-event-bus.ts";
import type { OfficeMessage } from "./bus/office-messages.ts";
import { GATHER_MS } from "./relay/connect-relay.ts";
import { ensureInstallId, ensureToken, type OfficeConfig } from "./config.ts";
import { SqliteEventLog } from "./event-log/sqlite-event-log.ts";
import Database from "better-sqlite3";
import { AddedProjects } from "./release/added-projects.ts";
import { openReleases } from "./release/open-releases.ts";
import { watchBusyPauses } from "./release/office-network-note.ts";
import { BusyJobs } from "./busy-jobs.ts";
import type { Releases } from "./release/releases.ts";
import { startReleaseAsks } from "./release/start-release-asks.ts";
import { rosaSettings } from "./release/rosa-setup.ts";
import { funKeyFrom } from "./budget/anthropic-writer.ts";
import type { Writer } from "./budget/fun-desk.ts";
import { startFunOffice } from "./budget/fun-office.ts";
import { startLocalFun } from "./local-fun/start-local-fun.ts";
import { FreeTime } from "./free-time/free-time.ts";
import { FileFreeTimeStore } from "./free-time/free-time-store.ts";
import { guardedBanter } from "./free-time/guarded-banter.ts";
import { buildOfficeApp, type AnswerLogLine, type RequestLogLine } from "./http/office-app.ts";
import { startOfficeChat } from "./chat/office-chat.ts";
import { SqliteChatBook } from "./chat/sqlite-chat-book.ts";
import { HireDesk } from "./hires/hire-desk.ts";
import { AgentLibrary } from "./agent-library/agent-library.ts";
import { cachedShippedAgents } from "./agent-library/shipped.ts";
import { SqliteVersionBook } from "./agent-library/sqlite-version-book.ts";
import { SqliteHireBook } from "./hires/sqlite-hire-book.ts";
import { startOfficeLife } from "./life/office-life.ts";
import { AlertSettings } from "./alerts/alert-settings.ts";
import { SqliteAlertBook } from "./alerts/sqlite-alert-book.ts";
import { ProjectNameSettings } from "./project-names/project-names.ts";
import { scanInWorker } from "./connections/scan-in-worker.ts";
import { ConnectionSettings } from "./connections/connection-settings.ts";
import { SqliteEnvironmentBook } from "./connections/sqlite-environment-book.ts";
import { SqliteProjectNameBook } from "./project-names/sqlite-project-name-book.ts";
import { localDate, ModelRules } from "./models/model-rules.ts";
import { SqliteModelApprovals } from "./models/sqlite-model-approvals.ts";
import { officeVersion } from "./office-version.ts";
import { OfficeProjection } from "./projection/office-projection.ts";
import { QuestionDesk } from "./questions/question-desk.ts";
import { recordActivity } from "./record-activity.ts";
import { connectRelay, type ConnectRelayDeps } from "./relay/connect-relay.ts";
import { openLineTo } from "./relay/relay-listener.ts";
import { fetchFromRelay, relaySettings, repeatedSettings, settingOf } from "./relay/relay-collector.ts";
import { postToRelay } from "./relay/relay-forwarder.ts";
import { fetchHiresFromRelay, HireSync, sendHireToRelay } from "./relay/relay-hires.ts";
import { repeat, type Repeating } from "./relay/repeat.ts";
import { ApprovalFile, runOfficeCodeCommand } from "./join/join-files.ts";
import { JoinDesk } from "./join/join-desk.ts";
import { OfficeCodeCard } from "./join/office-code-card.ts";
import { answerJoinOnRelay, fetchJoinsFromRelay } from "./join/relay-joins.ts";
import { fetchSeedFromRelay, sharedLifeSeed } from "./relay/relay-seed.ts";
import {
  fetchLibraryFromRelay,
  libraryAddressView,
  LibrarySync,
  putLibraryAgentOnRelay,
  rememberedAddress,
} from "./relay/relay-library.ts";
import { sharingSettings } from "./relay/sharing.ts";
import { FeatureDesk } from "./work/feature-desk.ts";
import { SqliteFeatureBook } from "./work/sqlite-feature-book.ts";
import { DeskPlanner } from "./seats/desk-planner.ts";
import { OfficeDesks } from "./seats/office-desks.ts";
import { SqliteDeskBook } from "./seats/sqlite-desk-book.ts";
import { SqliteSeatBook } from "./seats/sqlite-seat-book.ts";
import { startTicker } from "./ticker.ts";
import { githubPullRequestSource } from "./github/github-pull-requests.ts";
import { PullRequestWatch } from "./github/pull-request-watch.ts";
import { SqlitePlanBook } from "./work/sqlite-plan-book.ts";
import { WorkTokens } from "./work/work-tokens.ts";

/** The built office page, inside the same installed version as this server (`apps/web/dist`). */
export const WEB_ROOT = fileURLToPath(new URL("../../web/dist", import.meta.url));

/** The folder of the installed version this server belongs to, such as `versions/v0.7.0/`. */
export const OFFICE_ROOT = fileURLToPath(new URL("../../..", import.meta.url));

/** Never "0.0.0.0": the office must not be reachable from the network. */
export const LOOPBACK = "127.0.0.1";

export interface OfficeDeps {
  readonly config: OfficeConfig;
  readonly clock: Clock;
  readonly roster: Roster;
  readonly writeLog: (line: RequestLogLine) => void;
  /** Notes each answer given from the office (who and which answer only). Left out, answers are not noted. */
  readonly writeAnswer?: (line: AnswerLogLine) => void;
  /** Reads an agent's definition by file name, for its harness on the card. Left out, cards show defaults. */
  readonly readDefinition?: (file: string) => string | undefined;
  /** Tells you something in the office's log, such as why sharing is off. Left out, nothing is said. */
  readonly say?: (message: string) => void;
  /** This machine's name, the default computer name when sharing. Left out, the real one is used. */
  readonly hostname?: string;
  /** Stands in for the model in tests. Left out, the real one is used once a fun key is set. */
  readonly funWriter?: Writer;
  /**
   * Looks for waiting updates (automatic-updates): runs the updater's check as a separate program. Left out (as in
   * tests), the office never checks; main.ts supplies the real one.
   */
  readonly updateChecks?: { readonly run: () => Promise<void> };
  /**
   * Puts the owner's signed rules on the relay (projects-fetch-rules-themselves): at start and when the shared library
   * address changes. Left out (as in tests), nothing is published; main.ts supplies the real one.
   */
  readonly rulesPublishing?: { readonly run: () => Promise<void> };
  /**
   * The repositories whose pull request state the office may read (read-pr-state-for-phases). Left out or empty, the
   * office reads nothing and works from its threads alone.
   */
  readonly githubRepos?: readonly string[];
  /**
   * The address of this clone's own git origin. The office always reads that repository's pull requests, so nothing
   * has to be typed for it. Others are added on this computer with `npm run office:github-repos`.
   */
  readonly githubOriginUrl?: string;
  /** Names of GitHub repositories found on this computer (names only); those not read yet are shown to the owner. */
  readonly foundRepos?: () => readonly string[];
  /** Stands in for GitHub in tests. Left out, the real reader is used once a read token is set. */
  readonly pullRequestSource?: PullRequestSource;
}

export interface RunningOffice {
  readonly address: { readonly host: string; readonly port: number };
  stop(): Promise<void>;
}

/** A file's text, or undefined when it is missing or cannot be read. */
function readIfThere(path: string): string | undefined {
  try {
    // eslint-disable-next-line security/detect-non-literal-fs-filename -- path from the owner's config
    return existsSync(path) ? readFileSync(path, "utf8") : undefined;
  } catch {
    return undefined;
  }
}

/** A JSON file's contents, or undefined when it is missing or damaged. */
function readJsonIfThere(path: string): unknown {
  const text = readIfThere(path);
  if (text === undefined) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

/** Composition root: wires the real parts together and starts listening. */
export async function startOffice({
  config,
  clock,
  roster,
  writeLog,
  writeAnswer,
  readDefinition,
  say = () => undefined,
  hostname = machineHostname(),
  funWriter,
  updateChecks,
  rulesPublishing,
  githubRepos = [],
  githubOriginUrl,
  foundRepos,
  pullRequestSource,
}: OfficeDeps): Promise<RunningOffice> {
  const token = ensureToken(config.tokenPath);
  // A second, read-only key for widgets: it opens the dashboard summary and nothing else.
  const dashboardToken = ensureToken(config.dashboardTokenPath);
  // eslint-disable-next-line security/detect-non-literal-fs-filename -- path from the owner's config
  mkdirSync(dirname(config.dbPath), { recursive: true, mode: 0o700 });
  const log = SqliteEventLog.open(config.dbPath);
  // The team list is read in place by every part of the office, so a hire (or a let-go) changes it with no restart.
  // Seats are decided here and remembered in the database, so nobody ever moves desk.
  const team: SeatedMember[] = [];
  const seats = new Map<string, number>();
  const bus = new InProcessEventBus<OfficeMessage>();
  // Your feature approvals and thread names (work-pipeline), kept with the history; the desk works out the board again after each.
  const featureBook = SqliteFeatureBook.open(config.dbPath);
  const featureDesk: FeatureDesk = new FeatureDesk({
    book: featureBook,
    view: () => projection.features(),
    now: () => clock.now().getTime(),
    hasThread: (sessionId) => projection.hasThread(sessionId),
    changed: () => {
      projection.refresh();
    },
  });
  // Your hired agents (new-agents-join-office): the file's team plus the hires, as one roster that follows changes.
  const hireBook = SqliteHireBook.open(config.dbPath);
  let sendHire: ((record: HireRecord, introduced: boolean) => Promise<void>) | undefined;
  const hires = new HireDesk<AgentEvent>({
    book: hireBook,
    bus,
    fileAgents: () => roster.agents(),
    ...(readDefinition !== undefined ? { readDefinition } : {}),
    loadSeats: () => {
      const book = SqliteSeatBook.open(config.dbPath);
      try {
        return book.load();
      } finally {
        book.close();
      }
    },
    saveSeats: (planned) => {
      const book = SqliteSeatBook.open(config.dbPath);
      try {
        book.save(planned);
      } finally {
        book.close();
      }
    },
    team,
    seats,
    now: () => clock.now().getTime(),
    approveModel: (agentId, model) => {
      modelRules.approveForTeammate(agentId, model);
    },
    publish: (record, introduced) => {
      void sendHire?.(record, introduced).catch(() => {
        say("A hire was kept here but the relay could not be told. Answer again when the relay is back.");
      });
    },
    join: (note) => {
      record(note);
    },
  });
  for (const event of log.replay()) hires.markReported(event.agentId);
  hires.rebuild();
  const liveRoster: Roster = {
    agents: () => hires.agents(),
    ...(roster.threadOrder !== undefined ? { threadOrder: () => roster.threadOrder?.() ?? [] } : {}),
    ...(roster.maxExtras !== undefined ? { maxExtras: () => roster.maxExtras?.() ?? 0 } : {}),
  };
  // eslint-disable-next-line security/detect-non-literal-fs-filename -- path from the owner's config
  const officeEnv = readFileSync(config.tokenPath, "utf8");
  // What the office can read of pull requests, read-only (read-pr-state-for-phases). The token stays in this file's
  // settings: it goes to GitHub and nowhere else, never to a window, a log or the database.
  const readToken = settingOf(officeEnv, "GITHUB_READ_TOKEN");
  const addedRepos = settingOf(officeEnv, "GITHUB_REPOS");
  const pullRequestWatch = new PullRequestWatch({
    source: pullRequestSource ?? githubPullRequestSource({ token: readToken ?? "" }),
    repos: resolveReadRepos({
      ...(githubOriginUrl !== undefined ? { originUrl: githubOriginUrl } : {}),
      ...(addedRepos !== undefined ? { added: addedRepos } : {}),
      roster: githubRepos,
    }),
    hasToken: readToken !== undefined && readToken.length > 0,
    ...(foundRepos !== undefined ? { found: foundRepos } : {}),
    // Repositories named by notes are read too (read-only); `projection` exists by the time the first read runs.
    heard: () => projection.pullRequestRepos(),
    // Pull requests older than the newest the list returns are looked up one by one (clear-stale-rows).
    named: () => projection.pullRequestRefs(),
    changed: () => {
      projection.refresh();
      bus.publish({ kind: "pull_requests_changed" });
    },
  });
  // Names what keeps the office busy: a stop of many seconds says which job held it (office-event-loop-freeze).
  const jobs = new BusyJobs({ now: () => Date.now(), log: say });
  const stopPauseWatch = watchBusyPauses({
    log: say,
    now: () => Date.now(),
    blame: (since) => jobs.blame(since),
  });
  // Rosa's door is opened further down; the projection reads what it published through this holder.
  const releasesNow: { current: Releases | undefined } = { current: undefined };
  // Everyone's desk is planned in one pass and remembered beside the old seats, which stay for a rollback.
  const deskBook = SqliteDeskBook.open(config.dbPath);
  const officeDesks = new OfficeDesks({
    planner: new DeskPlanner(deskBook, () => clock.now().getTime()),
    bus,
    team: () => team,
    fileIds: () => new Set(roster.agents().map((agent) => agent.id)),
  });
  const projection: OfficeProjection = new OfficeProjection({
    log,
    bus,
    clock,
    roster: liveRoster,
    desks: officeDesks,
    featureNotes: {
      approvals: () => featureDesk.approvals(),
      names: () => featureDesk.names(),
      roles: () => featureDesk.roles(),
      merged: () => mergedPullRequests(pullRequestWatch.reading().records),
      records: () => pullRequestWatch.reading().records,
      published: () => releasesNow.current?.published() ?? [],
      asks: () => releasesNow.current?.asks() ?? [],
    },
  });
  projection.start();
  // A hire or let-go changes who is on the team, so what every window shows is worked out again.
  const stopTeamWatch = bus.subscribe((message) => {
    // A published release can finish a row, so the board is worked out again when releases change too.
    if (message.kind === "team_changed" || message.kind === "releases_changed") projection.refresh();
  });
  // The model rule: the owner's standing approvals live in the same database; alerts are worked out live.
  const approvals = SqliteModelApprovals.open(config.dbPath);
  const modelRules = new ModelRules({
    store: approvals,
    team,
    agents: () => projection.modelFacts(),
    liveSessions: () => projection.liveSessionIds(),
    projectOf: (sessionId) => projection.threadFacts(sessionId)?.project,
    bus,
    today: () => localDate(clock.now()),
  });
  modelRules.start();
  // A setting on two lines is how a replaced key can linger. Say so (names only), so it is easy to tidy up.
  for (const name of repeatedSettings(officeEnv))
    say(
      `office.env sets ${name} on more than one line. The office uses the last one, as your shell does; delete the others so there is only one.`,
    );

  // The fun budget: a paid key in office.env, and/or Local fun (off until the owner turns it on). With neither
  // available the office never calls a model.
  const funKey = funKeyFrom(officeEnv);
  const localFun = startLocalFun({
    home: config.home,
    dbPath: config.dbPath,
    officeEnv,
    bus,
    now: () => clock.now().getTime(),
  });
  const fun = startFunOffice({
    ...(funKey !== undefined ? { key: funKey } : {}),
    dbPath: config.dbPath,
    team,
    log,
    bus,
    now: () => clock.now().getTime(),
    ...(funWriter !== undefined ? { writer: funWriter } : {}),
    chooseWriter: localFun.chooseWriter,
  });
  // Whether anything is able to write fun lines right now: a paid key, or Local fun switched on. Without either the
  // office does nothing fun at all (no meetings, no star, no thoughts), exactly as before Local fun existed.
  const funActive = () => funKey !== undefined || localFun.local.settings().on;
  if (funKey !== undefined) say("The fun budget is on.");

  // Free-time choices (local-free-time-choices): only ever the model on this computer, only while both switches are on.
  const freeTime = new FreeTime({
    gate: localFun.local,
    asker: localFun.asker,
    store: new FileFreeTimeStore(join(config.home, "free-time.json")),
    persona: (id) => {
      const member = team.find((m) => m.agentId === id);
      return member === undefined
        ? undefined
        : { name: member.name ?? member.title, title: member.title, role: member.role };
    },
    now: () => clock.now().getTime(),
    newId: () => randomBytes(8).toString("hex"),
    random: Math.random,
    changed: () => {
      bus.publish({ kind: "budget_changed" });
    },
    // A fixed written line from the agent after the owner answers a request, for the chat.
    tell: (agent, text) => {
      bus.publish({
        kind: "chat_said",
        line: { at: clock.now().getTime(), from: agent, text, kind: "life" },
      });
    },
  });
  // Once as the office starts, so a snooze that ended while it was closed returns the first time it opens.
  jobs.run("free time check", () => {
    freeTime.tick();
  });
  const freeTimeTimer = setInterval(() => {
    jobs.run("free time check", () => {
      freeTime.tick();
    });
  }, 60_000);
  freeTimeTimer.unref();

  // Work tokens per agent, from the counts on notes (show-work-tokens): rebuilt from the history, no table of its own.
  const work = new WorkTokens({
    log,
    bus,
    today: () => localDate(clock.now()),
    later: (run, ms) => {
      const timer = setTimeout(run, ms);
      timer.unref();
      return () => {
        clearTimeout(timer);
      };
    },
  });
  work.start();

  // The plan meter (show-work-tokens): the last reading from the office's status line, and whether that line is set
  // up in Claude Code's settings here (read each time a window asks, so the Control tower is never out of date).
  const planBook = SqlitePlanBook.open(config.dbPath);
  const plan = {
    view: (): PlanView => {
      const reading = planBook.latest();
      return {
        line: statusLineOwner(readIfThere(config.claudeSettingsPath)) === "ours",
        ...(reading !== undefined ? { reading } : {}),
      };
    },
    save: (limits: PlanLimits) => {
      planBook.save({ ...limits, at: clock.now().toISOString() });
    },
  };

  const stopTicker = startTicker(() => {
    jobs.run("quiet-period check (what each teammate shows)", () => {
      projection.refresh();
    });
    jobs.run("connections card check", () => {
      connections.refresh();
    });
    work.tick();
    if (funActive()) void fun.tick();
  });

  // Every note goes through here (yours and the relay's): remember when the office was last busy, and which cloud
  // reporter build a cloud note came from (automatic-updates). Neither keeps anything a note said.
  let lastActivityAt: number | undefined;
  const baseRecord = recordActivity({
    log,
    bus,
    clock,
    // A note from a name the office does not know is held aside and asked about, never drawn (new-agents-join-office).
    gate: (event) => hires.gate(event),
  });
  const record = tapCloudSeen(
    (event: Parameters<typeof baseRecord>[0]) => {
      lastActivityAt = clock.now().getTime();
      return baseRecord(event);
    },
    cloudSeenWriter(config.home),
    () => clock.now(),
  );
  // Cloud crew and one-office: only when office.env names a relay; otherwise the office never asks anyone for
  // anything, and this computer's notes never leave it.
  const relay = connectRelayFrom(config.tokenPath, {
    record,
    now: () => clock.now().getTime(),
    say,
    hostname,
    onCloudCrewChange: () => {
      bus.publish({ kind: "cloud_crew_changed" });
    },
    onHiresNews: () => {
      hireSync?.nudge(GATHER_MS);
    },
    onReleaseRequestsNews: () => {
      releaseAsks?.nudge(GATHER_MS);
    },
    // A page of relay notes is taken in as one piece of work: what to show is worked out once for the page.
    batch: (run) => {
      jobs.run("a page of relay notes", () => {
        projection.batch(run);
      });
    },
  });
  // The hired list follows the relay, so a hire made on one computer shows on the others within about a minute.
  const relayLine = relaySettings(officeEnv);
  const computerKey = settingOf(officeEnv, "OFFICE_RELAY_COMPUTER_KEY");
  let hireSync: Repeating | undefined;
  // Release requests through the relay (release-requests): started below, once Rosa's door is known.
  let releaseAsks: Repeating | undefined;
  let releasesDb: Database.Database | undefined;
  if (relayLine !== undefined) {
    if (computerKey !== undefined) sendHire = sendHireToRelay(relayLine, computerKey);
    const sync = new HireSync({
      fetchHires: fetchHiresFromRelay(relayLine),
      take: (records) => {
        hires.takeFromRelay(records);
      },
      cursor: () => hireBook.cursor(),
      setCursor: (seq) => {
        hireBook.setCursor(seq);
      },
      listening: () => relay?.lineUp() === true,
    });
    hireSync = repeat(() => sync.pollOnce());
  }

  // The office code (join-with-office-code): the owner's side. Only an office that made a code answers requests to
  // join, and only with the working keys; a joined computer has no code, so it never does.
  const readOfficeEnv = (): string => {
    try {
      // eslint-disable-next-line security/detect-non-literal-fs-filename -- the owner's own office.env path
      return readFileSync(config.tokenPath, "utf8");
    } catch {
      return "";
    }
  };
  let joinDesk: JoinDesk | undefined;
  let joinSync: Repeating | undefined;
  const readKeyNow = settingOf(officeEnv, "OFFICE_RELAY_READ_KEY");
  if (
    relayLine !== undefined &&
    computerKey !== undefined &&
    readKeyNow !== undefined &&
    parseOfficeCode(settingOf(officeEnv, "OFFICE_CODE") ?? "").ok
  ) {
    const desk = new JoinDesk({
      now: () => clock.now().getTime(),
      keys: () => ({ readKey: readKeyNow, computerKey }),
      fetchJoins: fetchJoinsFromRelay(relayLine),
      answer: answerJoinOnRelay(relayLine, computerKey),
      approval: new ApprovalFile(config.home),
      changed: () => {
        bus.publish({ kind: "joins_changed" });
      },
    });
    joinDesk = desk;
    joinSync = repeat(() => desk.pollOnce());
  }
  const officeCode = new OfficeCodeCard({
    officeEnv: readOfficeEnv,
    desk: () => joinDesk,
    run: runOfficeCodeCommand(config.home),
  });

  // Answering approvals from the office: only when office.env says OFFICE_ANSWERS=on (off by default).
  const answersOn = answersSwitchedOn(officeEnv);
  if (answersOn) say("Answering approvals from the office is on.");
  const questions = answersOn
    ? new QuestionDesk({ newId: () => randomBytes(16).toString("hex"), now: () => clock.now().getTime() })
    : undefined;

  // Rosa's release door: only when office.env names her GitHub App, its key file and the projects she may release.
  const rosa = rosaSettings(officeEnv);
  const releases =
    rosa === undefined
      ? undefined
      : openReleases(
          rosa,
          config.dbPath,
          bus,
          () => clock.now().getTime(),
          fetch,
          () => {
            const version = officeVersion(OFFICE_ROOT);
            return version === "dev" ? null : version;
          },
          (() => {
            const chosen = settingOf(officeEnv, "OFFICE_DEVICE");
            return chosen !== undefined && isDeviceName(chosen) ? chosen : undefined;
          })(),
          say,
          // Projects the office adds to Rosa's list by itself live beside the database, never in office.env.
          new AddedProjects(join(dirname(config.dbPath), "rosa-added-projects.json")),
        );
  releasesNow.current = releases;
  if (releases !== undefined) say("Rosa's release door is on.");
  // After a publish the office looks, read only, for the install file (release-install-status). It looks only
  // while a release is less than 30 minutes old, so this timer costs nothing the rest of the time.
  const installWatch =
    releases === undefined
      ? undefined
      : repeat(async () => {
          await releases.installTick().catch(() => undefined);
          return 10_000;
        }, 3_000);
  // Releases published before this start finish their rows as soon as the door is open.
  if (releases !== undefined) projection.refresh();
  // The Release keeper may ask for a card through the relay: only when this office has a relay and Rosa's door.
  if (releases !== undefined && relayLine !== undefined && computerKey !== undefined) {
    releasesDb = new Database(config.dbPath);
    releaseAsks = startReleaseAsks({
      releases,
      db: releasesDb,
      relay: relayLine,
      computerKey,
      threadFacts: (sessionId) => projection.threadFacts(sessionId),
      now: () => clock.now().getTime(),
      say,
      listening: () => relay?.lineUp() === true,
    });
  }

  // Today's chat is kept here, so a reload, a second tab and the next start show the same lines.
  const chatBook = SqliteChatBook.open(config.dbPath);
  const chat = startOfficeChat({
    book: chatBook,
    bus,
    team,
    agents: projection.snapshot(),
    now: () => clock.now().getTime(),
  });

  // Your "Needs you alerts" switches, kept here so every window and computer follows the same choice.
  const alertBook = SqliteAlertBook.open(config.dbPath);
  const alerts = new AlertSettings({ book: alertBook, bus });
  // The names you gave projects, kept here for the same reason.
  const projectNameBook = SqliteProjectNameBook.open(config.dbPath);
  const projectNames = new ProjectNameSettings({
    book: projectNameBook,
    bus,
    projects: () => [
      ...new Set([
        ...projection.projects().map((project) => project.name),
        ...projection.snapshot().flatMap((agent) => (agent.project === undefined ? [] : [agent.project])),
      ]),
    ],
  });

  // The library address as last told by the relay: the copy for a cloud project ends with its line.
  let knownLibraryAddress: string | undefined;
  // The cloud environments you named, and the Connections card built from what the office has heard.
  const scansEnd = new AbortController();
  const connections = new ConnectionSettings({
    libraryAddress: () => knownLibraryAddress,
    book: SqliteEnvironmentBook.open(config.dbPath),
    bus,
    clock,
    sessions: () => projection.sessionSources(),
    // This computer's own checks (apps wired, session folders, hooks switched off): names and times only.
    // Run in a thread of its own: on a slow drive the walk takes seconds and the office must keep answering.
    scan: (reportedProjects) =>
      scanInWorker(
        {
          home: homedir(),
          env: process.env,
          now: clock.now().getTime(),
          reportedProjects,
        },
        undefined,
        undefined,
        scansEnd.signal,
      ),
  });

  // With sharing on, every computer plays the day from the relay's seed; otherwise (or if the relay cannot say) from
  // this computer's own. The browser tests pin their own (OFFICE_LIFE_SEED).
  const ownSeed = lifeSeedFrom(officeEnv, hostname);
  const officeSeed =
    config.lifeSeed ??
    (relay?.fetchSeed === undefined
      ? ownSeed
      : await sharedLifeSeed({ fetchSeed: relay.fetchSeed, fallback: ownSeed, say }));

  const lifeNow = lifeClock(config.lifeTime, () => clock.now().getTime());
  // Office life runs here, not in each page, so a refresh, a second tab and the next start all see one office.
  const life = startOfficeLife({
    log,
    roster: liveRoster,
    team,
    seats,
    bus,
    // The real clock, unless the browser tests hold the time of day (OFFICE_LIFE_TIME).
    now: lifeNow,
    // Exactly 0 in a real office, so every computer reads the same moments from the same notes.
    shiftMs: config.lifeTime === undefined ? 0 : lifeNow() - clock.now().getTime(),
    computer: relay?.device ?? hostname,
    later: (run, ms) => {
      const timer = setTimeout(run, ms);
      timer.unref();
      return () => {
        clearTimeout(timer);
      };
    },
    officeSeed,
    // Only the office asks the fun desk, for its own meetings; no page can (continuous-office).
    fun: guardedBanter(fun.desk, {
      on: () => localFun.local.settings().on && localFun.local.settings().choices,
      chatLeft: (a, b) => freeTime.chatLeft(a, b),
      chatSaid: (a, b) => {
        freeTime.chatSaid(a, b);
      },
      chatLine: (text) => freeTime.chatLine(text),
    }),
    canTalk: funActive,
    // Free-time choices: a little before a break, ask the model on this computer what an agent feels like doing.
    wishes: { on: () => freeTime.on(), wanted: (request) => freeTime.wanted(request) },
    pixelAlert: alerts.view().pixel,
  });

  // The owner's versioned agent library (shared-agent-library); the shipped files are read fresh each time.
  const versionBook = SqliteVersionBook.open(config.dbPath);
  const agentLibrary = new AgentLibrary({
    book: versionBook,
    shipped: cachedShippedAgents(new URL("team/agents/", pathToFileURL(`${OFFICE_ROOT}/`))),
    publish: (event) => {
      bus.publish(event);
    },
    clock: () => Date.now(),
  });
  // The library follows the relay: edits made on another computer arrive here, and edits made here go out (only
  // with a computer key; without one nothing is sent). A change here brings the next round forward.
  let librarySync: Repeating | undefined;
  let stopLibraryWatch: (() => void) | undefined;
  if (relayLine !== undefined) {
    const sync = new LibrarySync({
      records: () => agentLibrary.records(),
      adopt: (raw) => agentLibrary.adopt(raw),
      fetchAgents: fetchLibraryFromRelay(relayLine),
      ...(computerKey !== undefined ? { put: putLibraryAgentOnRelay(relayLine, computerKey) } : {}),
      listening: () => relay?.lineUp() === true,
    });
    const rounds = repeat(() => sync.pollOnce());
    librarySync = rounds;
    stopLibraryWatch = bus.subscribe((message) => {
      if (message.kind === "agent_library_changed") rounds.nudge(GATHER_MS);
    });
  }

  // What windows ask for on Details. Every answer is remembered, and the Connections card tells again if it changed.
  const addressOnRelay = libraryAddressView(relayLine, computerKey);
  const remember = (view: LibraryAddressView): LibraryAddressView => {
    const next = rememberedAddress(knownLibraryAddress, view);
    if (next !== knownLibraryAddress) {
      knownLibraryAddress = next;
      connections.refresh();
      // A new address is part of the signed rules, so projects must never keep reading the old one.
      void rulesPublishing?.run();
    }
    return view;
  };
  const libraryAddressAsk = {
    read: () => addressOnRelay.read().then(remember),
    replace: () => addressOnRelay.replace().then(remember),
  };
  // Learn the address at start, so the first copy already has its line (only with a relay and a computer key).
  if (relayLine !== undefined && computerKey !== undefined) {
    void libraryAddressAsk.read();
    void rulesPublishing?.run();
  }

  const app = buildOfficeApp({
    port: config.port,
    token,
    dashboardToken,
    eventLog: log,
    record: relay?.record ?? record,
    projection,
    desks: officeDesks,
    bus,
    writeLog,
    team,
    hires,
    agentLibrary,
    agentVersions: () => agentLibrary.versions(),
    libraryAddress: libraryAddressAsk,
    ...(releases !== undefined ? { releases } : {}),
    officeCode,
    webRoot: WEB_ROOT,
    version: officeVersion(OFFICE_ROOT),
    ...(relay?.device !== undefined ? { device: relay.device } : {}),
    ...(questions !== undefined ? { questions } : {}),
    ...(writeAnswer !== undefined ? { writeAnswer } : {}),
    // The Tokens tab is only for the paid budget: without a paid key the office shows none of it, as before.
    ...(funKey !== undefined ? { budget: fun.report } : {}),
    localFun: localFun.local,
    freeTime,
    work: () => work.view(),
    plan,
    updates: {
      status: () => readJsonIfThere(join(config.home, "update-status.json")),
      quiet: () => ({
        idleForMs: lastActivityAt === undefined ? undefined : clock.now().getTime() - lastActivityAt,
        // Without answering from the office, approvals are answered in Claude itself and the office cannot see them.
        approvalOpen: (questions?.questions().length ?? 0) > 0,
      }),
    },
    cloudCrew: relay !== undefined,
    ...(relay !== undefined ? { relayRefused: relay.refused } : {}),
    life,
    chat,
    modelRules,
    alerts,
    features: featureDesk,
    pullRequests: () => pullRequestWatch.reading(),
    projectNames,
    connections,
  });
  await app.listen({ host: LOOPBACK, port: config.port });
  const checks =
    updateChecks === undefined
      ? undefined
      : startUpdateChecks({
          run: updateChecks.run,
          now: () => clock.now().getTime(),
          random: Math.random,
          every: (tick, ms) => {
            const timer = setInterval(tick, ms);
            timer.unref();
            return () => {
              clearInterval(timer);
            };
          },
        });

  const pullRequestPolling = repeat(() => pullRequestWatch.poll(), 5_000);

  const bound = app.server.address();
  const port = bound && typeof bound === "object" ? bound.port : config.port;
  const host = bound && typeof bound === "object" ? bound.address : LOOPBACK;

  return {
    address: { host, port },
    async stop() {
      scansEnd.abort();
      stopPauseWatch();
      pullRequestPolling.stop();
      checks?.stop();
      relay?.stop();
      joinSync?.stop();
      hireSync?.stop();
      librarySync?.stop();
      stopLibraryWatch?.();
      installWatch?.stop();
      releaseAsks?.stop();
      releasesDb?.close();
      stopTeamWatch();
      life.stop();
      chat.stop();
      stopTicker();
      await app.close();
      projection.stop();
      work.stop();
      planBook.close();
      modelRules.stop();
      approvals.close();
      fun.stop();
      clearInterval(freeTimeTimer);
      localFun.stop();
      chatBook.close();
      deskBook.close();
      alertBook.close();
      featureBook.close();
      hireBook.close();
      versionBook.close();
      projectNameBook.close();
      log.close();
    },
  };
}

/**
 * What this office's days are seeded from: its install id when it has one (sharing), otherwise this computer's
 * name. Either way it stays on this computer and only decides how the day plays out; it makes no install id.
 */
export function lifeSeedFrom(officeEnv: string, hostname: string): string {
  return settingOf(officeEnv, "OFFICE_INSTALL_ID") ?? `computer:${hostname}`;
}

/** Only an exact `OFFICE_ANSWERS=on` line in office.env switches answering on. */
export function answersSwitchedOn(officeEnv: string): boolean {
  return settingOf(officeEnv, "OFFICE_ANSWERS") === "on";
}

/** Reads the relay settings from office.env and connects, or returns undefined when there is no relay. */
function connectRelayFrom(
  officeEnvPath: string,
  deps: Pick<
    ConnectRelayDeps,
    "record" | "now" | "say" | "onCloudCrewChange" | "onHiresNews" | "onReleaseRequestsNews" | "batch"
  > & {
    readonly hostname: string;
  },
) {
  /* eslint-disable security/detect-non-literal-fs-filename -- path from the owner's config */
  if (settingOf(readFileSync(officeEnvPath, "utf8"), "OFFICE_RELAY_COMPUTER_KEY") !== undefined)
    ensureInstallId(officeEnvPath);
  const officeEnv = readFileSync(officeEnvPath, "utf8");
  /* eslint-enable security/detect-non-literal-fs-filename */
  const settings = relaySettings(officeEnv);
  if (settings === undefined) return undefined;
  const { sharing, problem } = sharingSettings(officeEnv, deps.hostname);
  if (problem !== undefined) deps.say(`Sharing with your other computers is off: ${problem}`);
  if (sharing) deps.say(`Sharing with your other computers as "${sharing.device}".`);
  const connection = connectRelay({
    ...deps,
    ...(sharing ? { sharing, send: postToRelay(settings, sharing) } : { send: () => Promise.resolve() }),
    fetchNotes: fetchFromRelay(settings),
    openLine: openLineTo(settings),
  });
  return {
    ...connection,
    ...(sharing ? { device: sharing.device, fetchSeed: fetchSeedFromRelay(settings) } : {}),
  };
}
