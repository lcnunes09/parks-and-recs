/**
 * The connect card and the Connections line for a project that asked for a release but is not connected yet
 * (rosa-connect-new-repos). A strict read of what the office sent, and the card's words (the approved drawing,
 * section 35). Names, codes and numbers only: nothing a thread wrote can reach a screen.
 */

export type PieceState = "ok" | "missing" | "unknown";

/** The first piece that is missing, the same closed list the asking thread's words come from. */
export type ConnectCode =
  | "not-connected"
  | "not-installed"
  | "not-listed"
  | "no-rule"
  | "rule-skippable"
  | "no-sign-in"
  | "plan-blocks-rule"
  | "other-rule";

export interface ConnectCardView {
  readonly repo: string;
  /** "waiting": a piece is missing. "connected": all done lately. */
  readonly kind: "waiting" | "connected";
  readonly checkedAt: number;
  readonly asks?: number;
  readonly since?: number;
  readonly installed?: PieceState;
  readonly list?: PieceState;
  readonly rule?: PieceState;
  readonly missing?: ConnectCode;
  readonly installUrl?: string;
  readonly addedToList?: boolean;
  readonly madeRule?: boolean;
}

const CODES: readonly string[] = [
  "not-connected",
  "not-installed",
  "not-listed",
  "no-rule",
  "rule-skippable",
  "no-sign-in",
  "plan-blocks-rule",
  "other-rule",
];
const PIECES: readonly string[] = ["ok", "missing", "unknown"];
const REPO = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})\/[A-Za-z0-9._-]{1,100}$/;
/** The button opens only GitHub: the App's install page, or the page that lists installed Apps. */
const INSTALL_PAGE =
  /^https:\/\/github\.com\/(?:apps\/[A-Za-z0-9-]{1,60}\/installations\/new|settings\/installations)$/;

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null;
const piece = (v: unknown): PieceState | undefined =>
  typeof v === "string" && PIECES.includes(v) ? (v as PieceState) : undefined;
const count = (v: unknown): number | undefined =>
  typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : undefined;

function parseCard(v: unknown): ConnectCardView | undefined {
  if (!isObject(v) || typeof v.repo !== "string" || !REPO.test(v.repo)) return undefined;
  if (v.kind !== "waiting" && v.kind !== "connected") return undefined;
  const checkedAt = count(v.checkedAt);
  if (checkedAt === undefined) return undefined;
  if (v.missing !== undefined && !(typeof v.missing === "string" && CODES.includes(v.missing)))
    return undefined;
  if (v.installed !== undefined && piece(v.installed) === undefined) return undefined;
  if (v.list !== undefined && piece(v.list) === undefined) return undefined;
  if (v.rule !== undefined && piece(v.rule) === undefined) return undefined;
  const asks = count(v.asks);
  const since = count(v.since);
  const installUrl =
    typeof v.installUrl === "string" && INSTALL_PAGE.test(v.installUrl) ? v.installUrl : undefined;
  return {
    repo: v.repo,
    kind: v.kind,
    checkedAt,
    ...(asks === undefined ? {} : { asks }),
    ...(since === undefined ? {} : { since }),
    ...(piece(v.installed) === undefined ? {} : { installed: piece(v.installed) as PieceState }),
    ...(piece(v.list) === undefined ? {} : { list: piece(v.list) as PieceState }),
    ...(piece(v.rule) === undefined ? {} : { rule: piece(v.rule) as PieceState }),
    ...(typeof v.missing === "string" ? { missing: v.missing as ConnectCode } : {}),
    ...(installUrl === undefined ? {} : { installUrl }),
    ...(typeof v.addedToList === "boolean" ? { addedToList: v.addedToList } : {}),
    ...(typeof v.madeRule === "boolean" ? { madeRule: v.madeRule } : {}),
  };
}

/** Reads the connect cards with a strict shape check; anything else is dropped, never trusted. */
export function parseConnectCards(value: unknown): ConnectCardView[] {
  if (!Array.isArray(value)) return [];
  return value
    .slice(0, 50)
    .map(parseCard)
    .filter((card): card is ConnectCardView => card !== undefined);
}

/** How one row looks: the icon and word go together, so no state depends on colour. */
export type RowState = "done" | "todo" | "wait" | "look";

export interface ConnectRow {
  readonly label: string;
  readonly hint: string;
  readonly state: RowState;
  readonly word: string;
}

export interface ConnectCardWords {
  readonly headline: string;
  readonly text: string;
  readonly rows: readonly ConnectRow[];
  /** The one button (only when the owner's own step is left). */
  readonly button?: { readonly text: string; readonly href: string };
  /** One quiet link, never a button that changes anything. */
  readonly link?: { readonly text: string; readonly href: string };
  /** The small line under the button. */
  readonly hint?: string;
  /** The small closing line. */
  readonly note?: string;
  /** Whether the card offers its quiet "Not now" (only while the owner's step is left). */
  readonly canNotNow: boolean;
  /** "info" is a calm slate box; "good" is the green one of a finished connection. */
  readonly tone: "info" | "good";
}

const projectOf = (repo: string): string => repo.split("/")[1] ?? repo;
const RULES_PAGE = (repo: string): string => `https://github.com/${repo}/settings/rules`;
const NEW_RULE_PAGE = (repo: string): string => `https://github.com/${repo}/settings/rules/new`;
const RULES_DOCS =
  "https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/about-rulesets";

const ROW_TEXT = {
  installed: { label: "Rosa's App installed", hint: "On GitHub, on this project only." },
  list: { label: "On the release list", hint: "Added by the office once the App is seen." },
  rule: { label: "Main-line rule", hint: "A pull request is required and nobody may skip it." },
} as const;

function rowsOf(card: ConnectCardView): readonly ConnectRow[] {
  const done = card.kind === "connected";
  const installed = done || card.installed === "ok";
  const listOk = done || card.list === "ok";
  const ruleOk = done || card.rule === "ok";
  const second: Pick<ConnectRow, "state" | "word"> = listOk
    ? { state: "done", word: "In place" }
    : installed
      ? { state: "wait", word: "The office does this" }
      : { state: "todo", word: "After step 1" };
  const stopWord = (): Pick<ConnectRow, "state" | "word"> =>
    card.missing === "plan-blocks-rule"
      ? { state: "look", word: "Cannot be made here" }
      : card.missing === "no-sign-in" || card.missing === "other-rule" || card.missing === "rule-skippable"
        ? { state: "look", word: "Needs a look" }
        : { state: "wait", word: "The office does this" };
  const third: Pick<ConnectRow, "state" | "word"> = ruleOk
    ? { state: "done", word: "In place" }
    : installed
      ? stopWord()
      : { state: "todo", word: "After step 1" };
  return [
    {
      ...ROW_TEXT.installed,
      ...(installed ? { state: "done", word: "In place" } : { state: "todo", word: "Not yet" }),
    },
    { ...ROW_TEXT.list, ...second },
    { ...ROW_TEXT.rule, ...third },
  ] as readonly ConnectRow[];
}

/** The card's words for one project, from the drawing. Addresses are built only from a plain owner/name. */
export function connectCard(card: ConnectCardView): ConnectCardWords {
  const project = projectOf(card.repo);
  const plain = REPO.test(card.repo);
  const rows = rowsOf(card);
  if (card.kind === "connected") {
    const did = [
      card.addedToList === true ? "added it to the release list" : undefined,
      card.madeRule === true ? "made the main-line rule" : undefined,
    ].filter((one): one is string => one !== undefined);
    const office = did.length === 0 ? "" : ` The office ${did.join(" and ")}.`;
    return {
      headline: "Connected",
      text: `${project} can ask for a release.${office} Changes now reach the main line only through pull requests.`,
      rows,
      ...(plain ? { link: { text: "Undo the rule in GitHub ↗", href: RULES_PAGE(card.repo) } } : {}),
      note: "The waiting request went on by itself. Releasing still needs your press in the office.",
      canNotNow: false,
      tone: "good",
    };
  }
  const missing = card.missing ?? "not-connected";
  switch (missing) {
    case "not-connected":
    case "not-installed":
      return {
        headline: "One step is left, and it is yours",
        text: `Install Rosa's App on ${project} on GitHub. The office does the rest after that.`,
        rows,
        ...(card.installUrl === undefined
          ? {}
          : { button: { text: "Open GitHub to install Rosa's App", href: card.installUrl } }),
        hint: `Choose “Only select repositories” and tick ${project}.`,
        canNotNow: true,
        tone: "info",
      };
    case "not-listed":
      return {
        headline: "The office is finishing the setup",
        text: "Nothing for you to do. The release list and the main-line rule are being set up.",
        rows,
        note: "The waiting request goes on by itself.",
        canNotNow: false,
        tone: "info",
      };
    case "no-rule":
      return {
        headline: "The office is finishing the setup",
        text: "The project is on the release list. The office is setting the main-line rule.",
        rows,
        note: "The waiting request goes on by itself.",
        canNotNow: false,
        tone: "info",
      };
    case "no-sign-in":
      return {
        headline: "The rule could not be made",
        text: "The office could not use your GitHub sign-in on this computer, or it is not allowed to change this project's rules. Nothing was changed.",
        rows,
        ...(plain
          ? { link: { text: "Add the rule by hand in GitHub ↗", href: NEW_RULE_PAGE(card.repo) } }
          : {}),
        canNotNow: false,
        tone: "info",
      };
    case "plan-blocks-rule":
      return {
        headline: "Rules are not available here",
        text: "GitHub does not allow main-line rules on private projects on the free plan, so the office stopped. Releasing stays off for this project until a rule exists.",
        rows,
        link: { text: "How GitHub rules work ↗", href: RULES_DOCS },
        canNotNow: false,
        tone: "info",
      };
    case "other-rule":
      return {
        headline: "This project already has a main-line rule",
        text: "It does not need a pull request, and the office never edits a rule. Add the pull request requirement to it, then the card ticks itself.",
        rows,
        ...(plain ? { link: { text: "Open the rule ↗", href: RULES_PAGE(card.repo) } } : {}),
        canNotNow: false,
        tone: "info",
      };
    case "rule-skippable":
      return {
        headline: "The main-line rule needs a change from you",
        text: "The rule lets Rosa's App skip it. Remove the App from its skip list.",
        rows,
        ...(plain ? { link: { text: "Open the rule ↗", href: RULES_PAGE(card.repo) } } : {}),
        canNotNow: false,
        tone: "info",
      };
  }
}

/** The Connections card's line for a project, in the same words as the refusal the asking thread reads. */
export function connectionLine(card: ConnectCardView): string {
  if (card.kind === "connected") return "Release: connected";
  switch (card.missing ?? "not-connected") {
    case "not-connected":
    case "not-installed":
      return "Release: install Rosa's App on this project";
    case "not-listed":
      return "Release: the office is adding this project";
    case "no-rule":
      return "Release: the office is setting the main-line rule";
    case "rule-skippable":
      return "Release: remove Rosa's App from the rule's skip list";
    case "no-sign-in":
      return "Release: the main-line rule could not be made";
    case "plan-blocks-rule":
      return "Release: rules are not available on this plan";
    case "other-rule":
      return "Release: the main-line rule needs a look";
  }
}

/** One line of the Connections card's release group. `opens` says whether a tap opens the project's connect card. */
export interface ReleaseLine {
  readonly repo: string;
  readonly text: string;
  /** done: a green tick. wait: the office is on it (clock). look: something for the owner (info ring). */
  readonly look: "done" | "wait" | "look";
  readonly opens: boolean;
}

/**
 * The Connections card's lines for releases: projects that asked and are not connected first, then ones that
 * finished lately, then the other projects on the list ("Release: connected", opening nothing). Never counted as Needs you.
 */
export function releaseLines(
  cards: readonly ConnectCardView[],
  listed: readonly string[],
): readonly ReleaseLine[] {
  const waiting = cards.filter((card) => card.kind === "waiting");
  const connected = cards.filter((card) => card.kind === "connected");
  const named = new Set(cards.map((card) => card.repo));
  const rest = listed.filter((repo) => !named.has(repo));
  return [
    ...waiting.map((card): ReleaseLine => ({
      repo: card.repo,
      text: connectionLine(card),
      look: card.missing === "not-listed" || card.missing === "no-rule" ? "wait" : "look",
      opens: true,
    })),
    ...connected.map((card): ReleaseLine => ({
      repo: card.repo,
      text: connectionLine(card),
      look: "done",
      opens: true,
    })),
    ...rest.map((repo): ReleaseLine => ({ repo, text: "Release: connected", look: "done", opens: false })),
  ];
}
