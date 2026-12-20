import { ALERTS_ON } from "@parks-and-recs/core";
import Database from "better-sqlite3";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { InProcessEventBus } from "../bus/in-process-event-bus.ts";
import type { OfficeMessage } from "../bus/office-messages.ts";
import { AlertSettings } from "./alert-settings.ts";
import { SqliteAlertBook } from "./sqlite-alert-book.ts";

const freshFile = () => join(mkdtempSync(join(tmpdir(), "alerts-")), "office.db");
const books: SqliteAlertBook[] = [];
const open = (path = ":memory:") => {
  const book = SqliteAlertBook.open(path);
  books.push(book);
  return book;
};
afterEach(() => {
  for (const book of books.splice(0)) book.close();
});

describe("SqliteAlertBook (spec: needs-you-alert, Turn each part off)", () => {
  it("has every part on before you choose", () => {
    expect(open().load()).toEqual(ALERTS_ON);
  });

  it("Remembered: keeps your choice across a restart", () => {
    const path = freshFile();
    const first = SqliteAlertBook.open(path);
    first.save({ ...ALERTS_ON, lantern: false });
    first.close();
    expect(open(path).load()).toEqual({ ...ALERTS_ON, lantern: false });
  });

  it("has the chime off and the green lamp on before you choose", () => {
    const alerts = open().load();
    expect(alerts.chime).toBe(false);
    expect(alerts.greenLamp).toBe(true);
    expect(alerts.quietUntil).toBeNull();
  });

  it("keeps the chime, green lamp and quiet time across a restart", () => {
    const path = freshFile();
    const first = SqliteAlertBook.open(path);
    const chosen = { ...ALERTS_ON, chime: true, greenLamp: false, quietUntil: 1_700_000_000_000 };
    first.save(chosen);
    first.close();
    expect(open(path).load()).toEqual(chosen);
  });

  it("keeps your four old choices from a row saved before the chime existed", () => {
    const path = freshFile();
    open(path).save(ALERTS_ON);
    const db = new Database(path);
    db.prepare("UPDATE alert_settings SET switches = ?").run(
      '{"lantern":false,"pixel":true,"jumpKey":true,"tabCount":true}',
    );
    db.close();
    expect(open(path).load()).toEqual({ ...ALERTS_ON, lantern: false });
  });

  it("falls back to defaults when the quiet time is broken", () => {
    const path = freshFile();
    open(path).save(ALERTS_ON);
    const db = new Database(path);
    db.prepare("UPDATE alert_settings SET switches = ?").run(
      JSON.stringify({ ...ALERTS_ON, quietUntil: "x" }),
    );
    db.close();
    expect(open(path).load()).toEqual(ALERTS_ON);
  });

  it("falls back to all on when the saved row is broken", () => {
    const path = freshFile();
    open(path).save(ALERTS_ON);
    const db = new Database(path);
    db.prepare("UPDATE alert_settings SET switches = ?").run('{"lantern":"maybe"}');
    db.close();
    expect(open(path).load()).toEqual(ALERTS_ON);
  });
});

describe("AlertSettings", () => {
  const setup = () => {
    const bus = new InProcessEventBus<OfficeMessage>();
    const heard: OfficeMessage[] = [];
    bus.subscribe((message) => heard.push(message));
    return { settings: new AlertSettings({ book: open(), bus }), heard };
  };

  it("saves a change and tells every window", () => {
    const { settings, heard } = setup();
    settings.set({ ...ALERTS_ON, tabCount: false });
    expect(settings.view()).toEqual({ ...ALERTS_ON, tabCount: false });
    expect(heard).toEqual([{ kind: "alerts_changed", alerts: { ...ALERTS_ON, tabCount: false } }]);
  });

  it("tells every window when only the chime, green lamp or quiet time changes", () => {
    const { settings, heard } = setup();
    settings.set({ ...ALERTS_ON, chime: true });
    settings.set({ ...ALERTS_ON, chime: true, quietUntil: 5 });
    settings.set({ ...ALERTS_ON, chime: true, quietUntil: 5, greenLamp: false });
    expect(heard).toHaveLength(3);
  });

  it("says nothing when nothing changed", () => {
    const { settings, heard } = setup();
    settings.set(ALERTS_ON);
    expect(heard).toEqual([]);
  });
});
