import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { InProcessEventBus } from "../bus/in-process-event-bus.ts";
import type { OfficeMessage } from "../bus/office-messages.ts";
import { SqliteEventLog } from "../event-log/sqlite-event-log.ts";
import { OfficeProjection } from "../projection/office-projection.ts";
import { recordActivity } from "../record-activity.ts";
import { manualClock, testRoster } from "../test-support/events.ts";
import { buildOfficeApp, type OfficeApp } from "./office-app.ts";

const PORT = 4317;
const HOST = { host: `localhost:${PORT}` };
const apps: OfficeApp[] = [];
const dirs: string[] = [];

afterEach(async () => {
  for (const app of apps.splice(0)) await app.close();
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

/** A fake built page: index.html and one script, next to a secret that must never be served. */
function builtPage(): string {
  const root = mkdtempSync(join(tmpdir(), "office-page-"));
  dirs.push(root);
  const dist = join(root, "dist");
  mkdirSync(join(dist, "assets"), { recursive: true });
  writeFileSync(join(dist, "index.html"), "<!doctype html><title>Parks &amp; Recs office</title>");
  writeFileSync(join(dist, "assets", "app.js"), "console.log('office')");
  // The office's icon files (add-office-icon), as Vite copies them from apps/web/public.
  writeFileSync(join(dist, "favicon.svg"), '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"/>');
  for (const icon of ["favicon.ico", "favicon-32.png", "apple-touch-icon.png"])
    writeFileSync(join(dist, icon), "");
  writeFileSync(join(dist, "site.webmanifest"), '{"name":"Parks & Recs office"}');
  writeFileSync(join(root, "office.env"), "OFFICE_TOKEN=secret");
  return dist;
}

function setup(webRoot?: string) {
  const log = SqliteEventLog.open(":memory:");
  const bus = new InProcessEventBus<OfficeMessage>();
  const clock = manualClock();
  const projection = new OfficeProjection({ log, bus, clock, roster: testRoster });
  const app = buildOfficeApp({
    port: PORT,
    token: "test-token-that-is-long-enough-0123456789",
    eventLog: log,
    record: recordActivity({ log, bus, clock }),
    projection,
    bus,
    writeLog: () => undefined,
    team: [],
    ...(webRoot !== undefined ? { webRoot } : {}),
  });
  apps.push(app);
  return app;
}

describe("the office page", () => {
  it("is served at / with headers that only let it load its own files", async () => {
    const app = setup(builtPage());

    const response = await app.inject({ method: "GET", url: "/", headers: HOST });

    expect(response.statusCode).toBe(200);
    expect(response.body).toContain("Parks &amp; Recs office");
    expect(response.headers["content-security-policy"]).toBe(
      "default-src 'self'; connect-src 'self'; img-src 'self' data:; style-src 'self'; script-src 'self'; frame-ancestors 'none'",
    );
    expect(response.headers["x-content-type-options"]).toBe("nosniff");
    expect(response.headers["referrer-policy"]).toBe("no-referrer");
  });

  it("serves the page's own scripts", async () => {
    const app = setup(builtPage());

    const response = await app.inject({ method: "GET", url: "/assets/app.js", headers: HOST });

    expect(response.statusCode).toBe(200);
    expect(response.headers["content-type"]).toContain("javascript");
  });

  it.each([
    ["/favicon.svg", "image/svg+xml"],
    ["/favicon.ico", "image/"],
    ["/favicon-32.png", "image/png"],
    ["/apple-touch-icon.png", "image/png"],
    ["/site.webmanifest", "application/manifest+json"],
  ])("gives %s to a browser without the key, as %s", async (url, type) => {
    const app = setup(builtPage());

    const response = await app.inject({ method: "GET", url, headers: HOST });

    expect(response.statusCode).toBe(200);
    expect(response.headers["content-type"]).toContain(type);
  });

  it("never serves anything outside the page's folder, and lists no folders", async () => {
    const app = setup(builtPage());

    for (const url of ["/../office.env", "/%2e%2e/office.env", "/assets/", "/assets/../../office.env"]) {
      const response = await app.inject({ method: "GET", url, headers: HOST });
      expect(response.statusCode, url).toBe(404);
      expect(response.body, url).not.toContain("OFFICE_TOKEN");
    }
  });

  it("accepts no other way of asking for the page than reading it", async () => {
    const app = setup(builtPage());

    const response = await app.inject({ method: "POST", url: "/", headers: HOST });

    expect(response.statusCode).toBe(404);
  });

  it("still refuses a page request that names another host", async () => {
    const app = setup(builtPage());

    const response = await app.inject({ method: "GET", url: "/", headers: { host: "evil.example:4317" } });

    expect(response.statusCode).toBe(403);
  });

  it("explains how to build the page when it is missing, and keeps the rest of the office working", async () => {
    const app = setup(join(tmpdir(), "no-such-office-page"));

    const page = await app.inject({ method: "GET", url: "/", headers: HOST });
    const health = await app.inject({ method: "GET", url: "/health", headers: HOST });

    expect(page.statusCode).toBe(503);
    expect(page.body).toContain("npm run build");
    expect(health.statusCode).toBe(200);
  });
});
