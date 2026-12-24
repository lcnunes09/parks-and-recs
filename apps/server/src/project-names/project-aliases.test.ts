import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { InProcessEventBus } from "../bus/in-process-event-bus.ts";
import type { OfficeMessage } from "../bus/office-messages.ts";
import { ProjectNameSettings } from "./project-names.ts";
import { SqliteProjectNameBook } from "./sqlite-project-name-book.ts";

const books: SqliteProjectNameBook[] = [];
const open = (path = ":memory:") => {
  const book = SqliteProjectNameBook.open(path);
  books.push(book);
  return book;
};
afterEach(() => {
  for (const book of books.splice(0)) book.close();
});

const setup = (known: string[] = ["next-game", "ng-cli", "unknown"]) => {
  const bus = new InProcessEventBus<OfficeMessage>();
  const heard: OfficeMessage[] = [];
  bus.subscribe((message) => heard.push(message));
  const settings = new ProjectNameSettings({ book: open(), bus, projects: () => known });
  return { settings, heard };
};

describe("ProjectNameSettings, show under (spec: match-project-name-and-titles)", () => {
  it("has no choices until the owner makes one", () => {
    expect(setup().settings.aliases()).toEqual({});
  });

  it("keeps a choice and tells every window", () => {
    const { settings, heard } = setup();

    expect(settings.showUnder("ng-cli", "next-game")).toEqual({ ok: true });

    expect(settings.aliases()).toEqual({ "ng-cli": "next-game" });
    expect(heard).toEqual([{ kind: "project_aliases_changed", aliases: { "ng-cli": "next-game" } }]);
  });

  it("undoes a choice with an empty target, and tells every window", () => {
    const { settings, heard } = setup();
    settings.showUnder("ng-cli", "next-game");
    heard.length = 0;

    expect(settings.showUnder("ng-cli", "")).toEqual({ ok: true });

    expect(settings.aliases()).toEqual({});
    expect(heard).toEqual([{ kind: "project_aliases_changed", aliases: {} }]);
  });

  it("says nothing when the choice is already that", () => {
    const { settings, heard } = setup();
    settings.showUnder("ng-cli", "next-game");
    heard.length = 0;

    expect(settings.showUnder("ng-cli", "next-game")).toEqual({ ok: true });
    expect(heard).toEqual([]);
  });

  it("refuses a project the office has not heard of, on either side, and changes nothing", () => {
    const { settings, heard } = setup();

    expect(settings.showUnder("stranger", "next-game")).toEqual({ ok: false, reason: "unknown-project" });
    expect(settings.showUnder("ng-cli", "stranger")).toEqual({ ok: false, reason: "unknown-project" });

    expect(settings.aliases()).toEqual({});
    expect(heard).toEqual([]);
  });

  it("refuses a project shown under itself, and a choice that would make a loop or a chain", () => {
    const { settings } = setup();
    settings.showUnder("ng-cli", "next-game");

    expect(settings.showUnder("next-game", "next-game")).toEqual({ ok: false, reason: "invalid" });
    expect(settings.showUnder("next-game", "ng-cli")).toEqual({ ok: false, reason: "invalid" });
    expect(settings.showUnder("unknown", "ng-cli")).toEqual({ ok: false, reason: "invalid" });
    expect(settings.aliases()).toEqual({ "ng-cli": "next-game" });
  });

  it("remembers choices across a restart", () => {
    const path = join(mkdtempSync(join(tmpdir(), "aliases-")), "office.db");
    const bus = new InProcessEventBus<OfficeMessage>();
    const known = () => ["next-game", "ng-cli"];
    new ProjectNameSettings({ book: open(path), bus, projects: known }).showUnder("ng-cli", "next-game");
    books[0]?.close();
    books.length = 0;

    const second = new ProjectNameSettings({ book: open(path), bus, projects: known });

    expect(second.aliases()).toEqual({ "ng-cli": "next-game" });
  });
});
