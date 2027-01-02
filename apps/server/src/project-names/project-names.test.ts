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

const setup = (known: string[] = ["parks-and-recs", "unknown", "Email"]) => {
  const bus = new InProcessEventBus<OfficeMessage>();
  const heard: OfficeMessage[] = [];
  bus.subscribe((message) => heard.push(message));
  const settings = new ProjectNameSettings({ book: open(), bus, projects: () => known });
  return { settings, heard };
};

describe("ProjectNameSettings (spec: tidy-office-panels, Rename a project)", () => {
  it("has no names until you give one", () => {
    expect(setup().settings.view()).toEqual({});
  });

  it("keeps the name you give Other work and tells every window", () => {
    const { settings, heard } = setup();

    expect(settings.rename("unknown", "Taxes")).toEqual({ ok: true });

    expect(settings.view()).toEqual({ unknown: "Taxes" });
    expect(heard).toEqual([{ kind: "project_names_changed", names: { unknown: "Taxes" } }]);
  });

  it("goes back to the office's name when you clear it", () => {
    const { settings } = setup();
    settings.rename("unknown", "Taxes");

    settings.rename("unknown", "");

    expect(settings.view()).toEqual({});
  });

  it("refuses a name another project already shows, and keeps the old one", () => {
    const { settings, heard } = setup();
    settings.rename("unknown", "Taxes");
    heard.length = 0;

    expect(settings.rename("unknown", "parks-and-recs")).toEqual({ ok: false, reason: "taken" });
    expect(settings.rename("unknown", "email")).toEqual({ ok: false, reason: "taken" });

    expect(settings.view()).toEqual({ unknown: "Taxes" });
    expect(heard).toEqual([]);
  });

  it("lets a project keep or re-say its own name", () => {
    const { settings } = setup();
    settings.rename("Email", "Inbox");

    expect(settings.rename("Email", "Inbox")).toEqual({ ok: true });
  });

  it("refuses a project it has never heard of, and odd names", () => {
    const { settings } = setup();

    expect(settings.rename("stranger", "Taxes")).toEqual({ ok: false, reason: "unknown-project" });
    expect(settings.rename("unknown", "<script>")).toEqual({ ok: false, reason: "invalid" });
  });

  it("remembers names across a restart, for every window", () => {
    const path = join(mkdtempSync(join(tmpdir(), "names-")), "office.db");
    const bus = new InProcessEventBus<OfficeMessage>();
    const first = new ProjectNameSettings({ book: open(path), bus, projects: () => ["unknown"] });
    first.rename("unknown", "Taxes");
    books[0]?.close();
    books.length = 0;

    const second = new ProjectNameSettings({ book: open(path), bus, projects: () => ["unknown"] });

    expect(second.view()).toEqual({ unknown: "Taxes" });
  });

  it("hides and restores projects, persists across restart, refuses unknown projects, and emits project_hidden_changed", () => {
    const path = join(mkdtempSync(join(tmpdir(), "hidden-")), "office.db");
    const bus = new InProcessEventBus<OfficeMessage>();
    const heard: OfficeMessage[] = [];
    bus.subscribe((message) => heard.push(message));
    const first = new ProjectNameSettings({
      book: open(path),
      bus,
      projects: () => ["parks-and-recs", "unknown"],
    });

    expect(first.hidden()).toEqual([]);
    expect(first.setHidden("nope", true)).toEqual({ ok: false, reason: "unknown-project" });
    expect(first.setHidden("unknown", true)).toEqual({ ok: true });
    expect(first.hidden()).toEqual(["unknown"]);
    expect(heard).toEqual([{ kind: "project_hidden_changed", hidden: ["unknown"] }]);
    books[0]?.close();
    books.length = 0;

    const second = new ProjectNameSettings({
      book: open(path),
      bus,
      projects: () => ["parks-and-recs", "unknown"],
    });
    expect(second.hidden()).toEqual(["unknown"]);
    expect(second.setHidden("unknown", false)).toEqual({ ok: true });
    expect(second.hidden()).toEqual([]);
  });
});
