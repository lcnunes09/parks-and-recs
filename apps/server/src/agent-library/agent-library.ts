import {
  HISTORY_SHOWN,
  type LibraryHistoryEntry,
  markOf,
  slugOfName,
  type LibraryCard,
  type LibraryDetail,
  agentKeyOf,
  AGENT_SLUG,
  checkIndexText,
  checkLine,
  checkModel,
  checkTools,
  cleanRules,
  LIBRARY_LIMITS,
  parseLibraryRecord,
  RESERVED_SLUGS,
  type LibraryRecord,
  resolveDefinition,
  rulePartsOf,
  useDefault as shippedAsVersion,
  suggestionDraft,
  renderHelperFile,
  helperFileName,
  parseDefinition,
  type Suggestion,
  type AgentDefinition,
  type DefinitionError,
  type OwnerVersion,
  type SourceLabel,
  type VersionSource,
} from "@parks-and-recs/core";
import type { SqliteVersionBook, StoredVersion } from "./sqlite-version-book.ts";

/** What the owner types in the editor. Everything here is untrusted until `validate` has run. */
export interface AgentDraft {
  readonly name?: string;
  readonly short: string;
  readonly description: string;
  readonly rules: string;
  readonly projects: readonly string[];
  readonly shared: boolean;
  readonly model?: string | undefined;
  readonly tools?: readonly string[] | undefined;
}

export type LibraryEvent = { readonly kind: "agent_library_changed" };

/** What the owner sees for a waiting suggestion: the words today and the words proposed. */
export interface ProposalView {
  readonly slug: string;
  readonly nextVersion: number;
  readonly before: string;
  readonly after: string;
  readonly note: string;
}

export type LibraryResult =
  | { readonly ok: true; readonly version: number; readonly changed: boolean }
  | { readonly ok: false; readonly errors: readonly DefinitionError[] };

export interface EffectiveAgent {
  readonly definition: AgentDefinition;
  readonly source: SourceLabel;
  readonly newerShipped: boolean;
  readonly shared: boolean;
  readonly projects: readonly string[];
  /** When the version threads read now was saved; absent for a shipped default nobody changed. */
  readonly changedAt?: number;
}

interface Stored extends OwnerVersion {
  readonly shared: boolean;
  readonly projects: readonly string[];
  /** Set on a version made by Restore: the version whose words it took. */
  readonly restoredFrom?: number;
  /** When this version was saved, in milliseconds since the epoch (read from the book, not from the saved words). */
  readonly changedAt?: number;
}

export interface AgentLibraryDeps {
  readonly book: SqliteVersionBook;
  /** The shipped defaults (read from team/agents), looked up fresh so a release shows up without a restart. */
  readonly shipped: () => readonly AgentDefinition[];
  readonly publish: (event: LibraryEvent) => void;
  readonly clock: () => number;
}

/**
 * The owner's versioned agent library. Only `save`, `create`, `restore`, `useDefault` and `accept` change what threads
 * read, and only the office's owner-keyed door calls them. `propose` (notes, the retrospective) stores a proposal
 * and nothing else.
 */
export class AgentLibrary {
  private readonly deps: AgentLibraryDeps;

  constructor(deps: AgentLibraryDeps) {
    this.deps = deps;
  }

  effective(slug: string): EffectiveAgent | undefined {
    const shipped = this.shippedFor(slug);
    const versions = this.stored(slug);
    const latest = versions[0];
    if (shipped === undefined) {
      if (latest === undefined) return undefined;
      return {
        definition: latest.definition,
        source: "Edited by you",
        newerShipped: false,
        shared: latest.shared,
        projects: latest.projects,
        ...(latest.changedAt === undefined ? {} : { changedAt: latest.changedAt }),
      };
    }
    const resolved = resolveDefinition(shipped, versions);
    return {
      ...resolved,
      shared: latest?.shared ?? true,
      projects: latest?.projects ?? [],
      ...(latest?.changedAt === undefined ? {} : { changedAt: latest.changedAt }),
    };
  }

  /** Every agent the owner can see: shipped ones plus ones the owner made. */
  list(): EffectiveAgent[] {
    const slugs = new Set([...this.deps.shipped().map((a) => a.slug), ...this.deps.book.slugs()]);
    return [...slugs].sort().flatMap((slug) => this.effective(slug) ?? []);
  }

  /** One small card per agent for the Details page: no rules, only what the owner scans. */
  cards(): LibraryCard[] {
    return this.list().map((agent) => this.cardOf(agent));
  }

  /** One agent with all its words, for its pop-up; nothing for an unknown agent. */
  detail(slug: string): LibraryDetail | undefined {
    const agent = this.effective(slug);
    if (agent === undefined) return undefined;
    const { definition } = agent;
    return {
      ...this.cardOf(agent),
      description: definition.description,
      rules: definition.rules,
      ...(definition.model === undefined ? {} : { model: definition.model }),
      tools: definition.tools,
      projects: agent.projects,
      ...(agent.changedAt === undefined ? {} : { changedAt: agent.changedAt }),
    };
  }

  private cardOf(agent: EffectiveAgent): LibraryCard {
    const { definition } = agent;
    return {
      slug: definition.slug,
      name: definition.name,
      short: definition.short,
      version: definition.version,
      mark: markOf(agent.source),
      shared: agent.shared,
      recommended: agent.projects.length,
      hasDefault: this.shippedFor(definition.slug) !== undefined,
      newerDefault: agent.newerShipped,
      suggestions: this.proposals(definition.slug).length,
    };
  }

  /** Each agent's current version by its name (any capitals and spacing), for rows that report a version. */
  versions(): Record<string, number> {
    return Object.fromEntries(
      this.list().map((agent) => [agentKeyOf(agent.definition.name), agent.definition.version]),
    );
  }

  /** Owner versions, newest first. */
  history(slug: string): Stored[] {
    return this.stored(slug);
  }

  /** Edits an agent that exists. A name never comes with a save: only `create` may name an agent. */
  save(slug: string, draft: AgentDraft): LibraryResult {
    return this.write(slug, draft, "edited", false);
  }

  create(slug: string, draft: AgentDraft & { name: string }): LibraryResult {
    if (!AGENT_SLUG.test(slug) || RESERVED_SLUGS.includes(slug))
      return fail("slug", "Use lower-case letters, digits and dashes.");
    if (this.effective(slug) !== undefined) return fail("slug", "An agent with that address already exists.");
    if (this.list().length >= LIBRARY_LIMITS.agents)
      return fail("agents", "The library holds 40 agents at most.");
    return this.write(slug, draft, "edited", true);
  }

  /** A new agent from its name: the address word is made from the name, with -2, -3 ... when it is taken. */
  createNamed(draft: AgentDraft & { name: string }): LibraryResult & { slug?: string } {
    const base = slugOfName(draft.name);
    if (base === undefined) return fail("name", "Give the agent a name.");
    let slug = base;
    for (let n = 2; this.effective(slug) !== undefined || RESERVED_SLUGS.includes(slug); n += 1) {
      const tail = `-${String(n)}`;
      slug = `${base.slice(0, 40 - tail.length)}${tail}`;
    }
    const result = this.create(slug, draft);
    return result.ok ? { ...result, slug } : result;
  }

  /**
   * Puts an older version's words (short line, description, rules) back as the next version. Everything else stays
   * as it is now: the name, model, tools, sharing and projects. `fromShipped` picks the shipped words when the owner
   * holds a version with the same number.
   */
  restore(slug: string, version: number, fromShipped = false): LibraryResult {
    const shipped = this.shippedFor(slug);
    const kept = fromShipped ? undefined : this.stored(slug).find((v) => v.definition.version === version);
    const old = kept?.definition ?? (shipped?.version === version ? shipped : undefined);
    if (old === undefined) return fail("version", "That version is not kept.");
    const now = this.effective(slug);
    if (now === undefined) return fail("slug", "No such agent.");
    const latest = this.stored(slug)[0];
    return this.append(
      slug,
      this.nextVersion(slug),
      {
        ...now.definition,
        short: old.short,
        description: old.description,
        rules: old.rules,
        parts: rulePartsOf(old.rules),
      },
      now.shared,
      now.projects,
      "edited",
      latest?.baseShippedVersion ?? shipped?.version ?? 0,
      version,
    );
  }

  /** The newest kept versions with their words, for History: Compare and Restore read from this. */
  historyView(slug: string): LibraryHistoryEntry[] {
    const kept: LibraryHistoryEntry[] = this.stored(slug).map((one) => ({
      version: one.definition.version,
      label:
        one.restoredFrom !== undefined
          ? `Restored from v${String(one.restoredFrom)}`
          : one.source === "default"
            ? "Default"
            : one.source === "retrospective"
              ? "Accepted from the retrospective"
              : "Edited by you",
      short: one.definition.short,
      rules: one.definition.rules,
      ...(one.changedAt === undefined ? {} : { changedAt: one.changedAt }),
    }));
    // The shipped words stay readable: listed unless the owner already holds a copy of them under that number.
    const shipped = this.shippedFor(slug);
    const copied = this.stored(slug).some(
      (one) => one.source === "default" && one.definition.version === shipped?.version,
    );
    if (shipped !== undefined && !copied)
      kept.push({
        version: shipped.version,
        label: "Default",
        short: shipped.short,
        rules: shipped.rules,
        shipped: true,
      });
    // Newest first; on a tie the owner's own version comes before the shipped one.
    kept.sort((x, y) => y.version - x.version || Number(x.shipped === true) - Number(y.shipped === true));
    return kept.slice(0, HISTORY_SHOWN);
  }

  /** What the relay keeps for each agent: the version threads read now, with its time (0 for an untouched default). */
  records(): LibraryRecord[] {
    return this.list().map((agent) => ({
      slug: agent.definition.slug,
      name: agent.definition.name,
      short: agent.definition.short,
      description: agent.definition.description,
      rules: agent.definition.rules,
      version: agent.definition.version,
      changedAt: agent.changedAt ?? 0,
      shared: agent.shared,
      projects: agent.projects,
      model: agent.definition.model,
      tools: agent.definition.tools,
    }));
  }

  /**
   * Takes one agent that arrived from the owner's relay (another computer's edit). The relay is not trusted: the
   * record goes through the same checks as a save, and only a newer one (a higher version, or the same version
   * saved later) is kept, as the relay itself decides. Returns whether anything changed.
   */
  adopt(raw: unknown): boolean {
    const parsed = parseLibraryRecord(raw);
    if (!parsed.ok) return false;
    const { record } = parsed;
    const known = this.effective(record.slug);
    if (known === undefined && this.list().length >= LIBRARY_LIMITS.agents) return false;
    let version = record.version;
    if (known !== undefined) {
      const have = known.definition.version;
      if (record.version < have) return false;
      // The same version number made on two computers: neither edit may be lost. The words that win (later time,
      // and when the times match the words themselves, so both computers choose alike) become the next version;
      // the other stays in history under its own number. Nothing here depends on the clocks being right.
      const mine = this.stored(record.slug).find((one) => one.definition.version === record.version);
      if (record.version === have && mine !== undefined) {
        if (sameWords(mine, record)) return false;
        const mineAt = known.changedAt ?? 0;
        const theirsWin =
          record.changedAt !== mineAt ? record.changedAt > mineAt : wordsKey(record) > wordsKeyOfStored(mine);
        if (!theirsWin) return false;
        version = this.nextVersion(record.slug);
      }
    }
    const definition: AgentDefinition = {
      slug: record.slug,
      name: record.name,
      short: record.short,
      description: record.description,
      rules: record.rules,
      parts: rulePartsOf(record.rules),
      model: record.model,
      tools: record.tools,
      version,
    };
    const entry: Stored = {
      definition,
      baseShippedVersion: this.shippedFor(record.slug)?.version ?? 0,
      source: "edited",
      shared: record.shared,
      projects: [...record.projects],
    };
    this.deps.book.append({
      slug: record.slug,
      version,
      json: JSON.stringify(entry),
      changedAt: record.changedAt,
    });
    this.deps.publish({ kind: "agent_library_changed" });
    return true;
  }

  useDefault(slug: string): LibraryResult {
    const shipped = this.shippedFor(slug);
    if (shipped === undefined) return fail("slug", "No default for that agent.");
    const versions = this.stored(slug);
    const next = shippedAsVersion(shipped, versions);
    const latest = versions[0];
    return this.append(
      slug,
      next.definition.version,
      next.definition,
      latest?.shared ?? true,
      latest?.projects ?? [],
      "default",
      shipped.version,
    );
  }

  /** Stores a proposal only. It cannot change what threads read. */
  propose(slug: string, draft: AgentDraft): LibraryResult {
    const checked = this.validate(slug, draft);
    if (!checked.ok) return checked;
    this.deps.book.setProposal(slug, JSON.stringify(draft), this.deps.clock());
    this.deps.publish({ kind: "agent_library_changed" });
    return { ok: true, version: this.effective(slug)?.definition.version ?? 0, changed: false };
  }

  /**
   * The retrospective's one door (weekly-retrospective): a suggestion becomes a waiting proposal built from the
   * agent as it is now. A suggestion that would change the model or tools, or change nothing, is not stored.
   */
  suggest(slug: string, suggestion: Suggestion): LibraryResult {
    const current = this.effective(slug);
    if (current === undefined) return fail("slug", "No such agent.");
    const built = suggestionDraft(current, suggestion);
    if (!built.ok)
      return fail(
        "suggestion",
        built.reason === "widens" ? "A suggestion cannot change tools or model." : "Nothing would change.",
      );
    const { model, ...rest } = built.draft;
    return this.propose(slug, {
      ...rest,
      ...(model === undefined ? {} : { model }),
      tools: [...rest.tools],
      projects: [...rest.projects],
    });
  }

  /** The waiting proposal as before and after, for the card in Needs you and for Details. */
  proposalView(slug: string): ProposalView | undefined {
    const [draft] = this.proposals(slug);
    const current = this.effective(slug);
    if (draft === undefined || current === undefined) return undefined;
    return {
      slug,
      nextVersion: current.definition.version + 1,
      before: current.definition.rules,
      after: draft.rules,
      note: "Tools and model stay the same.",
    };
  }

  /** "Not now": the proposal goes away and the library is unchanged. */
  decline(slug: string): { ok: true } {
    this.deps.book.clearProposal(slug);
    this.deps.publish({ kind: "agent_library_changed" });
    return { ok: true };
  }

  /**
   * The helper files `parks-update` writes on a computer: one per agent, version inside. An agent whose file would not
   * read back as itself is left out and counted, so a bad edit never reaches a session as a broken helper.
   */
  helperFiles(): { files: { name: string; text: string }[]; skipped: number } {
    const files: { name: string; text: string }[] = [];
    let skipped = 0;
    for (const { definition } of this.list()) {
      const text = renderHelperFile(definition);
      if (parseDefinition(text, definition.slug).ok)
        files.push({ name: helperFileName(definition.slug), text });
      else skipped += 1;
    }
    return { files, skipped };
  }

  proposals(slug: string): AgentDraft[] {
    const row = this.deps.book.proposal(slug);
    if (row === undefined) return [];
    try {
      const draft = JSON.parse(row.json) as unknown;
      return isDraft(draft) ? [draft] : [];
    } catch {
      return [];
    }
  }

  /** The owner accepts the waiting proposal: it becomes a version through the same checks as an edit. */
  accept(slug: string): LibraryResult {
    const [draft] = this.proposals(slug);
    if (draft === undefined) return fail("proposal", "There is no proposal waiting.");
    // Only the words of a proposal are taken. Whatever model or tools it names, the agent keeps its own, so a
    // proposal can never widen what the agent may do.
    const current = this.effective(slug);
    const { name: _ignored, model: _model, tools: _tools, ...words } = draft;
    const result = this.write(
      slug,
      { ...words, shared: current?.shared ?? draft.shared, projects: current?.projects ?? draft.projects },
      "retrospective",
      false,
    );
    if (result.ok) this.deps.book.clearProposal(slug);
    return result;
  }

  // -- internals ---------------------------------------------------------------------------------------------------

  private shippedFor(slug: string): AgentDefinition | undefined {
    return this.deps.shipped().find((a) => a.slug === slug);
  }

  private stored(slug: string): Stored[] {
    return this.deps.book.history(slug).flatMap((row: StoredVersion) => {
      try {
        return [{ ...(JSON.parse(row.json) as Stored), changedAt: row.changedAt }];
      } catch {
        return [];
      }
    });
  }

  private validate(
    slug: string,
    draft: AgentDraft,
  ): LibraryResult | { ok: true; rules: string; name: string } {
    const errors: DefinitionError[] = [];
    const name = draft.name ?? this.effective(slug)?.definition.name ?? slug;
    for (const [field, value, max] of [
      ["name", name, LIBRARY_LIMITS.name],
      ["short", draft.short, LIBRARY_LIMITS.short],
      ["description", draft.description, LIBRARY_LIMITS.description],
    ] as const) {
      const error =
        checkLine(field, value, max) ?? (field === "description" ? undefined : checkIndexText(field, value));
      if (error) errors.push(error);
    }
    const rules = cleanRules(draft.rules);
    if (rules.error) errors.push(rules.error);
    const modelError = draft.model === undefined ? undefined : checkModel(draft.model);
    if (modelError) errors.push(modelError);
    const toolsError = draft.tools === undefined ? undefined : checkTools(draft.tools);
    if (toolsError) errors.push(toolsError);
    if (
      draft.projects.length > LIBRARY_LIMITS.projects ||
      draft.projects.some((p) => checkLine("projects", p, LIBRARY_LIMITS.projectName) !== undefined)
    )
      errors.push({ field: "projects", reason: "Up to 20 plain project names." });
    if (errors.length > 0) return { ok: false, errors };
    return { ok: true, rules: rules.text, name };
  }

  private write(slug: string, draft: AgentDraft, source: VersionSource, creating: boolean): LibraryResult {
    // Only `create` gives an agent a name, after its own limit, reserved-word and exists checks.
    if (!creating && draft.name !== undefined) return fail("name", "A name cannot be changed here.");
    const checked = this.validate(slug, draft);
    if (!("rules" in checked)) return checked;
    const current = this.effective(slug);
    const shipped = this.shippedFor(slug);
    if (!creating && current === undefined && shipped === undefined) return fail("slug", "No such agent.");
    const base = current?.definition ?? shipped;
    const words = {
      short: draft.short,
      description: draft.description,
      rules: checked.rules,
    };
    const wordsChanged =
      current === undefined ||
      words.short !== current.definition.short ||
      words.description !== current.definition.description ||
      words.rules !== current.definition.rules;
    const metaChanged =
      current === undefined ||
      (draft.model !== undefined && draft.model !== current.definition.model) ||
      draft.shared !== current.shared ||
      draft.projects.join("\n") !== current.projects.join("\n");
    if (!wordsChanged && !metaChanged)
      return { ok: true, version: current.definition.version, changed: false };
    const version = wordsChanged ? (current?.definition.version ?? 0) + 1 : current.definition.version;
    const definition: AgentDefinition = {
      slug,
      name: checked.name,
      ...words,
      parts: rulePartsOf(checked.rules),
      model: draft.model ?? base?.model,
      tools: draft.tools ?? base?.tools ?? [],
      version,
    };
    const baseShipped = this.stored(slug)[0]?.baseShippedVersion ?? shipped?.version ?? 0;
    return this.append(slug, version, definition, draft.shared, draft.projects, source, baseShipped);
  }

  private nextVersion(slug: string): number {
    return (this.effective(slug)?.definition.version ?? 0) + 1;
  }

  private append(
    slug: string,
    version: number,
    base: AgentDefinition,
    shared: boolean,
    projects: readonly string[],
    source: VersionSource,
    baseShippedVersion: number,
    restoredFrom?: number,
  ): LibraryResult {
    const entry: Stored = {
      definition: { ...base, version },
      baseShippedVersion,
      source,
      shared,
      projects: [...projects],
      ...(restoredFrom === undefined ? {} : { restoredFrom }),
    };
    // The same version number again only means its sharing or projects changed (the row is replaced).
    this.deps.book.append({ slug, version, json: JSON.stringify(entry), changedAt: this.deps.clock() });
    this.deps.publish({ kind: "agent_library_changed" });
    return { ok: true, version, changed: true };
  }
}

const isStrings = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((item) => typeof item === "string");

/** A stored proposal is read back through the same shape check as anything else; the save then checks the words. */
function isDraft(value: unknown): value is AgentDraft {
  if (typeof value !== "object" || value === null) return false;
  const d = value as Record<string, unknown>;
  return (
    typeof d["short"] === "string" &&
    typeof d["description"] === "string" &&
    typeof d["rules"] === "string" &&
    typeof d["shared"] === "boolean" &&
    isStrings(d["projects"]) &&
    (d["model"] === undefined || typeof d["model"] === "string") &&
    (d["tools"] === undefined || isStrings(d["tools"]))
  );
}

const fail = (field: string, reason: string): LibraryResult => ({ ok: false, errors: [{ field, reason }] });

/** Everything an owner can set on an agent, as one string, so two computers can tell whether they hold the same. */
function wordsKey(record: LibraryRecord): string {
  return JSON.stringify([
    record.name,
    record.short,
    record.description,
    record.rules,
    record.model ?? "",
    [...record.tools],
    record.shared,
    [...record.projects],
  ]);
}

function wordsKeyOfStored(one: Stored): string {
  const d = one.definition;
  return JSON.stringify([
    d.name,
    d.short,
    d.description,
    d.rules,
    d.model ?? "",
    [...d.tools],
    one.shared,
    [...one.projects],
  ]);
}

function sameWords(one: Stored, record: LibraryRecord): boolean {
  return wordsKeyOfStored(one) === wordsKey(record);
}
