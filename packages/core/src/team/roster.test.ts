import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { frontMatter } from "./harness.ts";
import { outsideToolOf } from "./outside-tools.ts";
import {
  DESK_ITEMS,
  parseGithubRepos,
  parseMaxExtras,
  parseQuickFixModel,
  parseRoster,
  parseThreadOrder,
  teamFrom,
} from "./roster.ts";

const minimal = ["version: 1", "agents:", "  - id: builder", "    kind: claude-code-subagent"].join("\n");

describe("parseRoster", () => {
  it("reads the area of work that is not code, such as Email", () => {
    const text = [minimal, "    area: Email"].join("\n");

    expect(parseRoster(text)[0]?.area).toBe("Email");
  });

  it("gives the real roster's inbox manager the area Email", () => {
    const text = readFileSync(new URL("../../../../team/roster.yaml", import.meta.url), "utf8");

    expect(parseRoster(text).find((a) => a.id === "inbox-manager")?.area).toBe("Email");
  });

  it("reads each agent's id and marks scheduled task groups", () => {
    const text = [
      "version: 1",
      "agents:",
      "  - id: builder # the one who builds",
      "    kind: claude-code-subagent",
      "    sign_off: [merge-to-main]",
      "  - id: inbox-manager",
      "    kind: scheduled-task-group",
      "    shifts:",
      "      - name: Daily report",
      "        task: Promo filter daily report",
    ].join("\n");

    const agents = parseRoster(text);

    expect(agents.map((a) => [a.id, a.scheduled])).toEqual([
      ["builder", false],
      ["inbox-manager", true],
    ]);
  });

  it("reads the optional title, role, look and desk items", () => {
    const text = [
      "agents:",
      "  - id: reviewer",
      "    kind: claude-code-subagent",
      "    title: Reviewer",
      "    role: Reviews pull requests",
      "    look: { skin: '#f6d2b5', hair: '#d8b26a', style: pony, accessory: glasses, shirt: '#2e9a95' }",
      "    desk: [lamp, books]",
    ].join("\n");

    const [reviewer] = parseRoster(text);

    expect(reviewer).toMatchObject({
      id: "reviewer",
      title: "Reviewer",
      role: "Reviews pull requests",
      look: { skin: "#f6d2b5", hair: "#d8b26a", style: "pony", accessory: "glasses", shirt: "#2e9a95" },
      desk: ["lamp", "books"],
    });
  });

  it("leaves the optional fields out when they are not set", () => {
    const [builder] = parseRoster(minimal);

    expect(builder).toEqual({
      id: "builder",
      kind: "claude-code-subagent",
      scheduled: false,
      desk: [],
      signOff: [],
      model: { id: "claude-sonnet-5-5", source: "team-default" },
    });
  });

  it("reads the real team roster, with a title, look and desk for everyone", () => {
    const text = readFileSync(new URL("../../../../team/roster.yaml", import.meta.url), "utf8");
    const agents = parseRoster(text);

    expect(agents.map((a) => a.id)).toContain("builder");
    expect(agents.find((a) => a.id === "inbox-manager")?.scheduled).toBe(true);
    for (const agent of agents) {
      expect(agent.title, agent.id).toBeTruthy();
      expect(agent.look, agent.id).toBeDefined();
      expect(agent.desk.length, agent.id).toBeGreaterThan(0);
    }
  });

  it("reads an agent's personal name", () => {
    const [builder] = parseRoster("agents:\n  - id: builder\n    name: Leo\n    title: Builder\n");

    expect(builder).toMatchObject({ id: "builder", name: "Leo", title: "Builder" });
  });

  it.each([
    ["a name with a tag in it", "    name: <b>Leo</b>"],
    ["a name longer than 40 characters", `    name: ${"L".repeat(41)}`],
    ["an empty name", "    name: ''"],
  ])("refuses %s, and says which field to fix", (_, line) => {
    expect(() => parseRoster(`agents:\n  - id: builder\n${line}\n`)).toThrow(/"name"/);
  });

  it("gives everyone on the real roster a different personal name", () => {
    const text = readFileSync(new URL("../../../../team/roster.yaml", import.meta.url), "utf8");
    const names = parseRoster(text).map((a) => a.name);

    expect(names.every((n) => n !== undefined)).toBe(true);
    expect(new Set(names).size).toBe(names.length);
  });

  it("refuses an id that is not a plain name", () => {
    expect(() => parseRoster("agents:\n  - id: <script>\n    kind: main-session\n")).toThrow(/roster/);
  });

  it("refuses the same id twice", () => {
    expect(() => parseRoster(`${minimal}\n  - id: builder\n    kind: main-session\n`)).toThrow(/twice/);
  });

  it("refuses a roster with no agents", () => {
    expect(() => parseRoster("version: 1\n")).toThrow(/no agents/);
  });

  it("refuses more than three desk items, and items it does not know", () => {
    expect(() => parseRoster(`${minimal}\n    desk: [mug, lamp, books, plant]\n`)).toThrow(/desk/);
    expect(() => parseRoster(`${minimal}\n    desk: [rocket]\n`)).toThrow(/desk/);
  });

  it("refuses a colour that is not a plain hex colour, so nothing odd reaches the page", () => {
    expect(() => parseRoster(`${minimal}\n    look: { shirt: "red;background:url(x)" }\n`)).toThrow(/look/);
  });

  it("refuses an entry that is not an agent at all", () => {
    expect(() => parseRoster("agents:\n  - 42\n")).toThrow(/an entry in agent 1/);
  });

  it("refuses text that is not valid YAML with a clear message", () => {
    expect(() => parseRoster("agents: [")).toThrow(/roster/);
  });

  describe("models (spec: Every agent has a model)", () => {
    it("gives an agent with no model of its own the team default", () => {
      const [qa] = parseRoster("defaults:\n  model: claude-sonnet-5-5\nagents:\n  - id: qa-tester\n");
      expect(qa?.model).toEqual({ id: "claude-sonnet-5-5", source: "team-default" });
    });

    it("uses Sonnet 5.5 as the team default when the roster sets none", () => {
      const [qa] = parseRoster("agents:\n  - id: qa-tester\n");
      expect(qa?.model).toEqual({ id: "claude-sonnet-5-5", source: "team-default" });
    });

    it("reads a team default and an agent's own model", () => {
      const agents = parseRoster(
        "defaults:\n  model: claude-haiku-5-5\nagents:\n  - id: a\n  - id: b\n    model: claude-opus-5-5\n",
      );
      expect(agents.map((a) => a.model)).toEqual([
        { id: "claude-haiku-5-5", source: "team-default" },
        { id: "claude-opus-5-5", source: "agent" },
      ]);
    });

    it("gives each shift its own model, or the team default", () => {
      const [otto] = parseRoster(
        [
          "agents:",
          "  - id: inbox-manager",
          "    kind: scheduled-task-group",
          "    shifts:",
          "      - { name: Promo sweep, task: Promo sender filter, model: claude-haiku-5-5 }",
          "      - { name: Daily report, task: Promo filter daily report }",
        ].join("\n"),
      );
      expect(otto?.shifts).toEqual([
        {
          name: "Promo sweep",
          task: "Promo sender filter",
          model: { id: "claude-haiku-5-5", source: "agent" },
        },
        {
          name: "Daily report",
          task: "Promo filter daily report",
          model: { id: "claude-sonnet-5-5", source: "team-default" },
        },
      ]);
    });

    it.each([
      ["an agent model", "agents:\n  - id: builder\n    model: 'opus; rm -rf'\n"],
      ["a shift model", "agents:\n  - id: otto\n    shifts:\n      - { name: A, task: B, model: '<x>' }\n"],
    ])("refuses %s that is not a plain name, and names the agent", (_, text) => {
      expect(() => parseRoster(text)).toThrow(/model".*agent \d/);
    });

    it("refuses a team default that is not a plain name", () => {
      expect(() => parseRoster("defaults:\n  model: '<b>'\nagents:\n  - id: a\n")).toThrow(/default model/);
    });

    it("keeps every definition's model the same as the roster's, so new work starts on the right model", () => {
      const read = (path: string) => readFileSync(new URL(`../../../../${path}`, import.meta.url), "utf8");
      const agents = parseRoster(read("team/roster.yaml"));
      for (const agent of agents.filter((a) => a.definition !== undefined)) {
        expect(frontMatter(read(agent.definition ?? "")).model, agent.id).toBe(agent.model?.id);
      }
    });

    it("puts every Claude agent and shift on the real roster on Sonnet 5.5 unless you approved otherwise", () => {
      const text = readFileSync(new URL("../../../../team/roster.yaml", import.meta.url), "utf8");
      for (const agent of parseRoster(text)) {
        // An outside tool (the Codex teammate) reports its own model; the roster gives it none (add-codex-agent).
        if (outsideToolOf(agent.kind) !== undefined) {
          expect(agent.model, agent.id).toBeUndefined();
          continue;
        }
        expect(agent.model?.id, agent.id).toMatch(/^claude-(sonnet|haiku)-/);
        for (const shift of agent.shifts ?? [])
          expect(shift.model.id, shift.name).toMatch(/^claude-(sonnet|haiku)-/);
      }
    });
  });

  describe("Rosa only publishes releases (rosa-releases-any-project)", () => {
    it("asks the owner for publishing a release and never for merging", () => {
      const real = readFileSync(new URL("../../../../team/roster.yaml", import.meta.url), "utf8");
      expect(parseRoster(real).find((a) => a.id === "release-keeper")?.signOff).toEqual(["publish-release"]);
    });

    it("her definition says what she never does", () => {
      const text = readFileSync(
        new URL("../../../../team/agents/release-keeper.md", import.meta.url),
        "utf8",
      );
      expect(text).toMatch(/Merge, approve or close a pull request/);
      expect(text).not.toMatch(/merging to main/);
    });
  });

  describe("a model per role (seat-threads-by-role)", () => {
    const real = readFileSync(new URL("../../../../team/roster.yaml", import.meta.url), "utf8");

    it("puts the Release keeper and quick fixes on the cheapest model, and everyone else on Sonnet 5.5", () => {
      const agents = parseRoster(real);
      expect(agents.find((a) => a.id === "release-keeper")?.model?.id).toBe("claude-haiku-5-5");
      expect(parseQuickFixModel(real)).toBe("claude-haiku-5-5");
      for (const id of ["spec-writer", "ux-designer", "builder", "reviewer", "qa-tester", "generalist"])
        expect(agents.find((a) => a.id === id)?.model?.id, id).toBe("claude-sonnet-5-5");
    });

    it("reads the quick fix model only when it is a plain model name", () => {
      expect(parseQuickFixModel("quick_fix_model: claude-haiku-5-5")).toBe("claude-haiku-5-5");
      for (const text of ["", "quick_fix_model: '<x>'", "quick_fix_model: 5", ": :"])
        expect(parseQuickFixModel(text)).toBeUndefined();
    });
  });

  it("knows the desk items the office can draw", () => {
    expect(DESK_ITEMS).toContain("cactus");
  });
});

describe("teamFrom", () => {
  it("adds each agent's harness when given a way to read definitions, asking only for plain file names", () => {
    const asked: string[] = [];
    const team = teamFrom(
      [
        { id: "builder", scheduled: false, definition: "team/agents/builder.md", signOff: ["merge-to-main"] },
        { id: "sneaky", scheduled: false, definition: "team/agents/../../secret.md" },
        { id: "inbox-manager", scheduled: true },
      ],
      (file) => {
        asked.push(file);
        return "---\ntools: Read, Edit\nmodel: sonnet\n---\nInstructions are never read.";
      },
    );

    expect(asked).toEqual(["builder.md"]);
    expect(team.map((m) => m.harness)).toEqual([
      {
        runsOn: "computer",
        definition: "builder.md",
        model: "sonnet",
        tools: ["Read", "Edit"],
        signOff: ["merge-to-main"],
      },
      { runsOn: "computer", tools: "all", signOff: [] },
      { runsOn: "schedule", tools: "all", signOff: [] },
    ]);
  });

  it("gives the office window each agent's name, role, kind, look and desk, in roster order", () => {
    const text = [
      "agents:",
      "  - id: qa-tester",
      "    kind: claude-code-subagent",
      "    name: Kenji",
      "    title: QA tester",
      "    desk: [cactus]",
      "  - id: builder",
      "    kind: claude-code-subagent",
    ].join("\n");

    expect(teamFrom(parseRoster(text))).toEqual([
      {
        agentId: "qa-tester",
        name: "Kenji",
        title: "QA tester",
        kind: "claude-code-subagent",
        desk: ["cactus"],
        model: { id: "claude-sonnet-5-5", source: "team-default" },
      },
      {
        agentId: "builder",
        title: "Builder",
        kind: "claude-code-subagent",
        desk: [],
        model: { id: "claude-sonnet-5-5", source: "team-default" },
      },
    ]);
  });

  it("passes each agent's model and shifts through, for the model rule", () => {
    const [otto] = teamFrom(
      parseRoster(
        "agents:\n  - id: inbox-manager\n    shifts:\n      - { name: A, task: B, model: claude-haiku-5-5 }\n",
      ),
    );
    expect(otto?.model).toEqual({ id: "claude-sonnet-5-5", source: "team-default" });
    expect(otto?.shifts).toEqual([
      { name: "A", task: "B", model: { id: "claude-haiku-5-5", source: "agent" } },
    ]);
  });

  it("passes the role and look through, and fills in what older callers leave out", () => {
    const look = { style: "bun" };

    expect(
      teamFrom([
        { id: "inbox-manager", scheduled: true, role: "Email shifts", look },
        { id: "builder", scheduled: false },
      ]),
    ).toEqual([
      {
        agentId: "inbox-manager",
        title: "Inbox manager",
        kind: "scheduled-task-group",
        role: "Email shifts",
        look,
        desk: [],
      },
      { agentId: "builder", title: "Builder", kind: "claude-code-subagent", desk: [] },
    ]);
  });
});

describe("parseRoster: harness fields", () => {
  it("reads the definition and sign-off rules", () => {
    const text = [
      "version: 1",
      "agents:",
      "  - id: builder",
      "    definition: team/agents/builder.md",
      "    sign_off: [merge-to-main, add-dependency]",
    ].join("\n");
    const [builder] = parseRoster(text);
    expect(builder?.definition).toBe("team/agents/builder.md");
    expect(builder?.signOff).toEqual(["merge-to-main", "add-dependency"]);
  });

  it("gives an agent without sign-off rules an empty list", () => {
    expect(parseRoster(minimal)[0]?.signOff).toEqual([]);
  });

  it("stops on a sign-off rule that is not a plain word", () => {
    const text = ["version: 1", "agents:", "  - id: builder", "    sign_off: ['<b>merge</b>']"].join("\n");
    expect(() => parseRoster(text)).toThrow(/sign_off/);
  });
});

describe("parseThreadOrder", () => {
  it("reads the owner's order and ignores anything that is not a plain id", () => {
    const text = ["version: 1", "thread_order: [builder, 'Bad Id', generalist, 7]", "agents: []"].join("\n");
    expect(parseThreadOrder(text)).toEqual(["builder", "generalist"]);
  });

  it("is empty when the roster sets none, or is not readable", () => {
    expect(parseThreadOrder(minimal)).toEqual([]);
    expect(parseThreadOrder("{ nope")).toEqual([]);
  });
});

describe("parseMaxExtras", () => {
  it("reads a whole number from 0 to 20", () => {
    expect(parseMaxExtras("max_extras: 3\nagents: []")).toBe(3);
    expect(parseMaxExtras("max_extras: 0")).toBe(0);
  });

  it("leaves anything else unset, so the office default applies", () => {
    for (const text of [
      "",
      "agents: []",
      "max_extras: -1",
      "max_extras: 21",
      "max_extras: 1.5",
      "max_extras: many",
      ": :",
    ])
      expect(parseMaxExtras(text)).toBeUndefined();
  });
});

describe("parseGithubRepos", () => {
  it("lists plain owner/name repositories once each", () => {
    expect(
      parseGithubRepos(
        "github_repos:\n  - lcnunes09/parks-and-recs\n  - lcnunes09/parks-and-recs\n  - a/b\n",
      ),
    ).toEqual(["lcnunes09/parks-and-recs", "a/b"]);
  });

  it("drops anything that is not owner/name, so nothing odd is ever requested", () => {
    const text = "github_repos:\n  - ../etc/passwd\n  - owner/name/extra\n  - 12\n  - 'a b/c'\n  - ok/fine\n";
    expect(parseGithubRepos(text)).toEqual(["ok/fine"]);
  });

  it("means not connected when the list is missing or broken", () => {
    expect(parseGithubRepos("version: 1\n")).toEqual([]);
    expect(parseGithubRepos("github_repos: nope\n")).toEqual([]);
    expect(parseGithubRepos(": : :")).toEqual([]);
  });
});
