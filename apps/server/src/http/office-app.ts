import type { Socket } from "node:net";
import {
  MAX_INTRODUCTION_BYTES,
  MODEL_NAME,
  parseAgentEvent,
  parseIntroduction,
  parseQuestionAsk,
  planLimitsSchema,
  type AgentEvent,
  type PlanLimits,
  type PlanView,
  type SeatedMember,
} from "@parks-and-recs/core";
import { existsSync } from "node:fs";
import { join } from "node:path";
import fastifyStatic from "@fastify/static";
import websocket from "@fastify/websocket";
import Fastify, { type FastifyInstance, type FastifyReply } from "fastify";
import type { EventBus } from "../bus/event-bus.ts";
import type { DesksView } from "../seats/office-desks.ts";
import type { OfficeMessage } from "../bus/office-messages.ts";
import type { AppendResult, EventLog } from "../event-log/event-log.ts";
import { registerAgentLibraryRoutes } from "./agent-library-routes.ts";
import { registerLocalFunRoutes } from "./local-fun-routes.ts";
import type { LocalFun } from "../local-fun/local-fun.ts";
import type { AgentLibrary } from "../agent-library/agent-library.ts";
import type { HiresPort } from "../hires/hire-action.ts";
import type { ModelRules } from "../models/model-rules.ts";
import type { OfficeProjection } from "../projection/office-projection.ts";
import { parseReleaseRequest, type Releases } from "../release/releases.ts";
import type { Behavior, QuestionDesk } from "../questions/question-desk.ts";
import { dashboardView } from "./dashboard-view.ts";
import {
  AGENT_ID,
  handleLiveWindow,
  isPlainKey,
  type LiveSocket,
  type LiveWindowDeps,
} from "./live-window.ts";
import { bearerToken, tokenMatches } from "./token-check.ts";

/** A real note is a few hundred bytes; anything over 4 KB is refused before it is read. */
export const MAX_BODY_BYTES = 4 * 1024;

/** The only things the office ever logs about a note. */
export interface RequestLogLine {
  readonly type: AgentEvent["type"];
  readonly agentId: string;
  readonly outcome: AppendResult;
}

export interface OfficeAppDeps {
  readonly port: number;
  readonly token: string;
  /** The read-only dashboard key (read-only-dashboard). Left out, the dashboard refuses everyone. */
  readonly dashboardToken?: string;
  readonly eventLog: EventLog;
  readonly record: (event: AgentEvent) => AppendResult;
  readonly projection: OfficeProjection;
  readonly bus: EventBus<OfficeMessage>;
  readonly writeLog: (line: RequestLogLine) => void;
  /** Who is on the team, in roster order, with each agent's desk, for the office window. */
  readonly team: readonly SeatedMember[];
  /** Everyone's desk and the built places (bigger-office). Left out, windows are told none. */
  readonly desks?: { view(): DesksView };
  /** How long a new window has to send the key. Tests shorten it. */
  readonly liveAuthTimeoutMs?: number;
  /** Which release this office is (see `officeVersion`). Left out, it is "dev". */
  readonly version?: string;
  /** This computer's name, when the office shares with your other computers (one-office). */
  readonly device?: string;
  /** The built office page (`apps/web/dist`). Left out, the office serves no page. */
  readonly webRoot?: string;
  /** Answering approvals from the office (`OFFICE_ANSWERS=on`). Left out, the office takes no questions. */
  readonly questions?: QuestionDesk;
  /** The Tokens tab's numbers, when the fun budget is on. */
  readonly budget?: LiveWindowDeps["budget"];
  /** Work tokens per agent (show-work-tokens). */
  readonly work?: LiveWindowDeps["work"];
  /** The plan meter (show-work-tokens): `POST /plan` keeps a reading; windows get the view. */
  readonly plan?: {
    readonly view: () => PlanView;
    readonly save: (limits: PlanLimits) => void;
  };
  /**
   * The update status the updater last wrote (automatic-updates), read-only, and whether now is a quiet moment for a
   * restart. Left out, the office has no update status to show.
   */
  readonly updates?: {
    readonly status: () => unknown;
    readonly quiet: () => { readonly idleForMs: number | undefined; readonly approvalOpen: boolean };
  };
  /** Whether a Cloud crew relay is set up (yes/no only). */
  readonly cloudCrew?: boolean;
  /** Whether the relay refuses the office's read key right now (yes/no only). */
  readonly relayRefused?: LiveWindowDeps["relayRefused"];
  /** Notes each answer given from the office: who and which answer, never what was asked. */
  readonly writeAnswer?: (line: AnswerLogLine) => void;
  /** How long one wait for an answer is held open. Tests shorten it. */
  readonly answerWaitMs?: number;
  /** The office's own life, for every window. Left out, windows get no life and walks are ignored. */
  readonly life?: LiveWindowDeps["life"];
  /** Today's chat, kept by the office. Left out, windows get no chat in the snapshot. */
  readonly chat?: LiveWindowDeps["chat"];
  /** The model rule (approvals and alerts). Left out, the office shows no model rule. */
  readonly modelRules?: ModelRules;
  /** Your feature approvals and thread names (work-pipeline). Left out, windows cannot approve or name. */
  readonly features?: LiveWindowDeps["features"];
  /** What the office can read of pull requests (read-pr-state-for-phases). Left out, windows are told nothing. */
  readonly pullRequests?: LiveWindowDeps["pullRequests"];
  /** Your "Needs you alerts" switches. Left out, windows get none and keep every part on. */
  readonly alerts?: LiveWindowDeps["alerts"];
  /** The names you gave projects. Left out, windows keep the office's names. */
  readonly projectNames?: LiveWindowDeps["projectNames"];
  readonly connections?: LiveWindowDeps["connections"];
  /** Rosa's releases (rosa-releases-any-project). Left out, the office has no release routes. */
  readonly releases?: Releases;
  /** Your hired agents (new-agents-join-office). Left out, the office has no hires routes. */
  readonly hires?: HiresPort;
  /** The owner's agent library (shared-agent-library). Left out, the office has no library routes. */
  readonly agentLibrary?: AgentLibrary;
  /** Local fun's switches on this computer (local-fun-writer). Left out, the office has no Local fun routes. */
  readonly localFun?: LocalFun;
  /** Free-time choices (local-free-time-choices). Left out, live windows' wishes are ignored. */
  readonly freeTime?: LiveWindowDeps["freeTime"];
  /** The shared library address, for the strip on Details. */
  readonly libraryAddress?: LiveWindowDeps["libraryAddress"];
  /** What the live windows learn of the library's versions (rows say "vN is newer"). */
  readonly agentVersions?: LiveWindowDeps["agentVersions"];
  /** The office code card and requests to join (join-with-office-code). Left out, windows get none. */
  readonly officeCode?: LiveWindowDeps["officeCode"];
}

/** The only thing the office logs about an answer. */
export interface AnswerLogLine {
  readonly answered: Behavior;
  readonly agentId: string;
}

/** One wait for an answer: short enough for proxies and timers, long enough to keep the hook's calls few. */
const ANSWER_WAIT_MS = 25_000;

/**
 * The page may load only its own files and talk only to this office: no internet, no inline scripts,
 * and no other site may frame it. Sent on every response; harmless on the JSON ones.
 */
export const PAGE_HEADERS = {
  "content-security-policy":
    "default-src 'self'; connect-src 'self'; img-src 'self' data:; style-src 'self'; script-src 'self'; frame-ancestors 'none'",
  "x-content-type-options": "nosniff",
  "referrer-policy": "no-referrer",
} as const;

const LIVE_AUTH_TIMEOUT_MS = 2_000;
/**
 * The most a window may send after its key: a library save carries up to 8 KB of rules (more when the text has
 * characters that take several bytes), so this is generous. The key itself must still fit in 1 KB (see live-window).
 */
const LIVE_MAX_MESSAGE_BYTES = 64 * 1024;

/**
 * How long a window gets to answer the office's goodbye when the office stops. The WebSocket library waits up to
 * 30 s by default, so one busy browser tab could hold up a restart or an update; after this the line is cut.
 */
export const GOODBYE_WAIT_MS = 1_000;
/** The WebSocket close code for "going away": the page shows it is offline and reconnects. */
const GOING_AWAY = 1001;

/**
 * Lets the office stop quickly. Every connection is tracked from the moment it opens (live windows included, even
 * one still being set up), each open window gets a goodbye, and a second later whatever is still open is cut.
 */
export function quickStop(
  app: FastifyInstance,
  windows: () => Iterable<Pick<LiveSocket, "close">>,
  waitMs = GOODBYE_WAIT_MS,
): void {
  const connections = new Set<Socket>();
  app.server.on("connection", (socket: Socket) => {
    connections.add(socket);
    socket.once("close", () => connections.delete(socket));
  });
  app.addHook("preClose", (done) => {
    for (const window of windows()) window.close(GOING_AWAY, "office stopping");
    // Do not hold the stop: Node waits for these connections anyway, and the timer cuts them.
    setTimeout(() => {
      for (const socket of connections) socket.destroy();
    }, waitMs).unref();
    done();
  });
}

export type OfficeApp = FastifyInstance;

const NOT_ALLOWED = { error: "not allowed" } as const;

/**
 * The check every keyed route runs before its body is read: the request must carry `expected` as its Bearer key,
 * compared in constant time. With no key to expect, it refuses everyone (fail closed).
 */
function keyCheck(expected: string | undefined) {
  return async (request: { headers: { authorization?: string | undefined } }, reply: FastifyReply) => {
    if (expected === undefined || !tokenMatches(bearerToken(request.headers.authorization), expected)) {
      return reply.code(401).send(NOT_ALLOWED);
    }
    return undefined;
  };
}

/**
 * The office's web front door. It only translates HTTP into calls on the injected parts; it knows
 * nothing about SQLite or how states are worked out (Single Responsibility, Dependency Inversion).
 */
export function buildOfficeApp(deps: OfficeAppDeps): OfficeApp {
  // Fastify's own request logging is off: it would log URLs and headers we do not need.
  // On stop, every connection is closed at once. By default Fastify closes only the connections that are idle at
  // that moment, so a window still loading the page kept its connection open and the office waited for it, for up
  // to 72 seconds, before it stopped. Windows reconnect by themselves once the office is back.
  const app = Fastify({ logger: false, bodyLimit: MAX_BODY_BYTES, forceCloseConnections: true });
  const allowedHosts = new Set([`127.0.0.1:${deps.port}`, `localhost:${deps.port}`]);

  // Runs before the body is read. A web page that tricks the browser into calling this computer
  // (DNS rebinding) still sends its own host name, so it is refused here.
  app.addHook("onRequest", async (request, reply) => {
    if (!allowedHosts.has(request.headers.host ?? "")) {
      return reply.code(403).send({ error: "wrong host" });
    }
    return undefined;
  });

  app.addHook("onSend", async (_request, reply) => {
    void reply.headers(PAGE_HEADERS);
  });

  servePage(app, deps.webRoot);

  app.get("/health", async (_request, reply) =>
    deps.eventLog.isReadable()
      ? // The release is no secret (the page shows it too); it lets the updater tell its own office from another.
        reply.code(200).send({ status: "ok", version: deps.version ?? "dev" })
      : reply.code(503).send({ status: "unavailable" }),
  );

  // Checked before the body is parsed, so strangers cannot make the office read their data.
  const withKey = { onRequest: keyCheck(deps.token) };
  // The dashboard key opens only /dashboard, and the office key does not open /dashboard: one job per key.
  const withDashboardKey = { onRequest: keyCheck(deps.dashboardToken) };

  app.get("/dashboard", withDashboardKey, async (_request, reply) => {
    void reply.header("cache-control", "no-store");
    return dashboardView({
      agents: deps.projection.snapshot(),
      team: deps.team,
      questionCount: deps.questions?.questions().length ?? 0,
      ...(deps.budget !== undefined ? { budget: deps.budget() } : {}),
    });
  });

  // Read-only: the updater writes the status; the office only passes it on, with how quiet the office is right now.
  app.get("/update-status", withKey, async (_request, reply) => {
    void reply.header("cache-control", "no-store");
    const { updates } = deps;
    if (updates === undefined) return reply.code(404).send({ error: "no update status here" });
    return { status: updates.status() ?? null, quiet: updates.quiet() };
  });

  // Read-only: which repositories the office reads (clone, added, notes) and how each went. Names and words only.
  app.get("/github-repos", withKey, async (_request, reply) => {
    void reply.header("cache-control", "no-store");
    if (deps.pullRequests === undefined)
      return reply.code(404).send({ error: "no pull request reading here" });
    return { repos: deps.pullRequests().repos ?? [] };
  });

  app.post("/events", withKey, async (request, reply) => {
    const result = parseAgentEvent(request.body);
    if (!result.ok) return reply.code(400).send({ errors: result.errors });

    const outcome = deps.record(result.event);
    // A later note from the same session closes its open question: you answered in Claude Code.
    deps.questions?.noteSeen(result.event);
    deps.writeLog({ type: result.event.type, agentId: result.event.agentId, outcome });
    // A duplicate is still "accepted": the sender's job is done, and retrying is always safe.
    return reply.code(202).send({ status: "accepted" });
  });

  const plan = deps.plan;
  if (plan !== undefined) {
    // The office's status line sends two percentages and their reset times; the schema drops anything else.
    app.post("/plan", withKey, async (request, reply) => {
      const parsed = planLimitsSchema.safeParse(request.body);
      if (!parsed.success) return reply.code(400).send({ error: "not a plan reading" });
      plan.save(parsed.data);
      deps.bus.publish({ kind: "plan_changed" });
      return reply.code(204).send();
    });
  }

  const { hires } = deps;
  if (hires !== undefined) {
    app.get("/hires", withKey, async (_request, reply) => reply.code(200).send(hires.view()));
    // Local projects introduce a waiting request here. Owner decisions (hire, decline, rename, let-go)
    // live only on the authenticated live window socket, so a local caller holding OFFICE_TOKEN can never self-approve.
    app.post("/hires", { ...withKey, bodyLimit: MAX_INTRODUCTION_BYTES }, async (request, reply) => {
      const parsed = parseIntroduction(request.body);
      if (!parsed.ok) return reply.code(400).send({ errors: parsed.errors.map((error) => error.reason) });
      const outcome = hires.introduce(parsed.introduction);
      if (outcome === "taken") return reply.code(202).send({ status: "accepted" });
      if (outcome === "too-many-waiting")
        return reply.code(429).send({ error: "too many waiting introductions" });
      return reply.code(409).send({ error: "this agent is already known" });
    });
  }

  if (deps.agentLibrary !== undefined) registerAgentLibraryRoutes(app, withKey, deps.agentLibrary);
  if (deps.localFun !== undefined) registerLocalFunRoutes(app, withKey, deps.localFun);

  const { releases } = deps;
  if (releases !== undefined) {
    app.get("/releases", withKey, async (_request, reply) => reply.code(200).send(releases.view()));
    // Rosa asks for a release here. This only opens a card: the owner's press in a window is the one approval.
    app.post("/releases", withKey, async (request, reply) => {
      const asked = parseReleaseRequest(request.body);
      if (asked === undefined) return reply.code(400).send({ error: "not a release request" });
      const { id, state, reason } = await releases.request(asked);
      return reply.code(201).send({ id, state, ...(reason === undefined ? {} : { reason }) });
    });
  }

  const questions = deps.questions;
  if (questions !== undefined) {
    // The waiting hook asks here. Only office windows can answer (see live-window.ts): there is no route for it.
    app.post("/questions", withKey, async (request, reply) => {
      const ask = parseQuestionAsk(request.body);
      if (ask === undefined) return reply.code(400).send({ error: "not a question" });
      const { id } = questions.open(ask);
      return reply.code(201).send({ id });
    });
    app.get<{ Params: { id: string } }>("/questions/:id/answer", withKey, async (request, reply) => {
      const outcome = await questions.wait(request.params.id, deps.answerWaitMs ?? ANSWER_WAIT_MS);
      if (outcome === "open") return reply.code(204).send();
      if (outcome === "closed") return reply.code(410).send({ status: "closed" });
      return reply.code(200).send({ behavior: outcome });
    });
  }

  const modelRules = deps.modelRules;
  if (modelRules !== undefined) {
    // The hook that asks before a bigger model checks here first. It only says yes or no; nothing is changed.
    app.get<{ Querystring: { agent?: string; model?: string; session?: string; project?: string } }>(
      "/model-approvals",
      withKey,
      async (request, reply) => {
        const { agent, model, session, project } = request.query;
        if (
          typeof agent !== "string" ||
          !AGENT_ID.test(agent) ||
          typeof model !== "string" ||
          !MODEL_NAME.test(model) ||
          // The thread and project are optional: when the hook could not tell, a thread or project approval
          // does not apply and the question is asked. When given, they must be plain.
          (session !== undefined && !isPlainKey(session)) ||
          (project !== undefined && !isPlainKey(project))
        ) {
          return reply.code(400).send({ error: "not a plain agent and model" });
        }
        return reply
          .code(200)
          .send({ approved: modelRules.isApproved({ agentId: agent, sessionId: session, project }, model) });
      },
    );
  }

  void app.register(websocket, {
    options: { maxPayload: LIVE_MAX_MESSAGE_BYTES },
    // quickStop says goodbye instead, and does not wait for answers.
    preClose: (done) => {
      done();
    },
  });
  // The live windows that reached the office, for their goodbye.
  const windows = new Set<LiveSocket>();
  quickStop(app, () => windows);
  void app.register((instance, _options, done) => {
    instance.get("/live", { websocket: true }, (socket) => {
      const live = socket as LiveSocket;
      windows.add(live);
      live.on("close", () => {
        windows.delete(live);
      });
      handleLiveWindow(socket, {
        token: deps.token,
        projection: deps.projection,
        team: deps.team,
        ...(deps.desks !== undefined ? { desks: deps.desks } : {}),
        bus: deps.bus,
        authTimeoutMs: deps.liveAuthTimeoutMs ?? LIVE_AUTH_TIMEOUT_MS,
        version: deps.version ?? "dev",
        ...(deps.budget !== undefined ? { budget: deps.budget } : {}),
        ...(deps.work !== undefined ? { work: deps.work } : {}),
        ...(deps.plan !== undefined ? { plan: deps.plan.view } : {}),
        ...(deps.cloudCrew !== undefined ? { cloudCrew: deps.cloudCrew } : {}),
        ...(deps.relayRefused !== undefined ? { relayRefused: deps.relayRefused } : {}),
        ...(deps.life !== undefined ? { life: deps.life } : {}),
        ...(deps.chat !== undefined ? { chat: deps.chat } : {}),
        ...(modelRules !== undefined ? { modelRules } : {}),
        ...(deps.alerts !== undefined ? { alerts: deps.alerts } : {}),
        ...(deps.features !== undefined ? { features: deps.features } : {}),
        ...(deps.pullRequests !== undefined ? { pullRequests: deps.pullRequests } : {}),
        ...(deps.projectNames !== undefined ? { projectNames: deps.projectNames } : {}),
        ...(deps.connections !== undefined ? { connections: deps.connections } : {}),
        ...(deps.agentLibrary !== undefined ? { library: deps.agentLibrary } : {}),
        ...(deps.libraryAddress !== undefined ? { libraryAddress: deps.libraryAddress } : {}),
        ...(deps.freeTime !== undefined ? { freeTime: deps.freeTime } : {}),
        ...(deps.agentVersions !== undefined ? { agentVersions: deps.agentVersions } : {}),
        ...(deps.releases !== undefined ? { releases: deps.releases } : {}),
        ...(deps.hires !== undefined ? { hires: deps.hires } : {}),
        ...(deps.officeCode !== undefined ? { officeCode: deps.officeCode } : {}),
        ...(deps.localFun !== undefined ? { localFun: deps.localFun } : {}),
        ...(questions !== undefined
          ? {
              questions,
              onAnswer: (line: AnswerLogLine) => {
                deps.writeAnswer?.(line);
              },
            }
          : {}),
        ...(deps.device !== undefined ? { device: deps.device } : {}),
      });
    });
    done();
  });

  return app;
}

/** Serves the built page: GET and HEAD only (the plugin adds no others), files under `webRoot` only, no listings. */
function servePage(app: OfficeApp, webRoot: string | undefined): void {
  if (webRoot === undefined) return;
  // eslint-disable-next-line security/detect-non-literal-fs-filename -- fixed folder inside the installed version
  if (!existsSync(join(webRoot, "index.html"))) {
    app.get("/", async (_request, reply) =>
      reply
        .code(503)
        .type("text/plain")
        .send("The office page has not been built. In the Parks & Recs folder, run: npm run build"),
    );
    return;
  }
  void app.register(fastifyStatic, { root: webRoot, prefix: "/", index: "index.html", list: false });
}
