import { describe, expect, it } from "vitest";
import { installLook, installWords, parseInstall, type InstallView } from "./release-install.ts";

const T0 = Date.parse("2026-12-20T10:44:00");
const MIN = 60_000;
const at = (m: number) => T0 + m * MIN;

const view = (change: Partial<InstallView> = {}): InstallView => ({
  tag: "v0.17.0",
  status: "building",
  publishedAt: T0,
  watching: true,
  busy: false,
  buildUrl: "https://github.com/o/r/actions",
  ...change,
});

const time = (ms: number) => new Date(ms).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });

describe("what each install status says", () => {
  it("building: the heading, the line under it, and how often the office looks", () => {
    const words = installWords(view({ checkedAt: at(1), lastLookAt: at(1) }), { now: at(2) });
    expect(words).toMatchObject({
      heading: "Published, building the install file…",
      sub: "The build usually takes about 3 minutes. The office looks again by itself.",
      foot: "Looking every 30 seconds",
      look: "building",
    });
  });

  it("building after 10 minutes: looking every 2 minutes", () => {
    const words = installWords(view({ checkedAt: at(11) }), { now: at(12) });
    expect(words.foot).toBe("Looking every 2 minutes");
  });

  it("ready: run parks-update, naming the version, nothing else to press", () => {
    const words = installWords(view({ status: "ready", watching: false, checkedAt: at(3) }), { now: at(4) });
    expect(words).toMatchObject({
      heading: "Ready: run parks-update",
      sub: "Both install files are attached. Run parks-update on your computer to install v0.17.0.",
      look: "ready",
      check: false,
      link: false,
    });
    expect(words.foot).toBeUndefined();
  });

  it("did not appear while the office still looks: the link, Check again and the last look", () => {
    const words = installWords(view({ status: "missing", checkedAt: at(21), lastLookAt: at(21) }), {
      now: at(22),
    });
    expect(words).toMatchObject({
      heading: "The install file did not appear",
      sub: "The build may have failed. Nothing is lost: re-running it on GitHub fixes it.",
      foot: `Still looking every 2 minutes · last look ${time(at(21))}`,
      look: "missing",
      check: true,
      link: true,
    });
  });

  it("did not appear after the office stopped looking: says when it stopped", () => {
    const words = installWords(
      view({ status: "missing", watching: false, stoppedAt: at(30), lastLookAt: at(30), checkedAt: at(30) }),
      { now: at(40) },
    );
    expect(words.foot).toBe(`Stopped looking at ${time(at(30))} · last look ${time(at(30))}`);
    expect(words.check).toBe(true);
  });

  it("installed: names this computer, and falls back to 'this computer'", () => {
    const installed = view({ status: "installed", watching: false });
    expect(installWords(installed, { now: at(5), computerName: "Home-PC" })).toMatchObject({
      heading: "Installed on Home-PC",
      sub: "Home-PC runs v0.17.0. Nothing to do.",
      look: "installed",
      check: false,
    });
    expect(installWords(installed, { now: at(5) })).toMatchObject({
      heading: "Installed on this computer",
      sub: "This computer runs v0.17.0. Nothing to do.",
    });
  });

  it("cannot reach GitHub: keeps the last status and says as of when", () => {
    const words = installWords(view({ error: "unreachable", checkedAt: at(1), lastLookAt: at(3) }), {
      now: at(4),
    });
    expect(words.heading).toBe("Published, building the install file…");
    expect(words.foot).toBe(`As of ${time(at(1))} · cannot reach GitHub right now. Will look again.`);
    expect(words.look).toBe("offline");
  });

  it("cannot reach GitHub before any look worked: no time to give", () => {
    const words = installWords(view({ error: "unreachable", lastLookAt: at(1) }), { now: at(2) });
    expect(words.foot).toBe("Cannot reach GitHub right now. Will look again.");
  });

  it("a final status never changes because of a failed read", () => {
    const words = installWords(view({ status: "ready", watching: false, error: "unreachable" }), {
      now: at(9),
    });
    expect(words.heading).toBe("Ready: run parks-update");
    expect(words.foot).toBeUndefined();
  });

  it("GitHub refused: plain reason, last look, and Check again", () => {
    const words = installWords(view({ error: "refused", watching: false, lastLookAt: at(2) }), {
      now: at(9),
    });
    expect(words).toMatchObject({
      heading: "Can’t check this release right now",
      sub: "GitHub did not let Rosa read it. Her access may have been removed. The office is not trying again by itself.",
      foot: `Last look ${time(at(2))}`,
      look: "refused",
      check: true,
    });
  });

  it("while a Check again read runs: the last line says so, and the button is busy", () => {
    const words = installWords(view({ status: "missing", busy: true, lastLookAt: at(21) }), { now: at(22) });
    expect(words.foot).toBe("Reading the release on GitHub…");
    expect(words.busy).toBe(true);
  });

  it("never uses words of alarm", () => {
    const all = [
      view(),
      view({ status: "ready", watching: false }),
      view({ status: "missing" }),
      view({ status: "installed" }),
      view({ error: "refused" }),
      view({ error: "unreachable" }),
    ]
      .map((v) => Object.values(installWords(v, { now: at(30) })).join(" "))
      .join(" ");
    expect(all).not.toMatch(/error|failed to|alert|warning|urgent|blocked/i);
  });
});

describe("what Check again shows once it is done", () => {
  it("says 'still not there' with the time", () => {
    const words = installWords(view({ status: "missing", lastLookAt: at(23) }), {
      now: at(23),
      justChecked: true,
    });
    expect(words.foot).toBe(`Checked ${time(at(23))} · still not there`);
  });

  it("says GitHub did not answer, and that what was known is still shown", () => {
    const words = installWords(view({ status: "missing", error: "unreachable", lastLookAt: at(23) }), {
      now: at(23),
      justChecked: true,
    });
    expect(words.foot).toBe(`Checked ${time(at(23))} · no answer from GitHub. Showing what was known.`);
  });

  it("says GitHub still said no", () => {
    const words = installWords(view({ error: "refused", watching: false, lastLookAt: at(23) }), {
      now: at(23),
      justChecked: true,
    });
    expect(words.foot).toBe(`Checked ${time(at(23))} · GitHub still said no.`);
  });
});

describe("the look of each status", () => {
  it("ready and installed are soft green; the rest are slate; two have a dashed edge", () => {
    expect(installLook("ready")).toEqual({ tone: "green", dashed: false });
    expect(installLook("installed")).toEqual({ tone: "green", dashed: false });
    expect(installLook("building")).toEqual({ tone: "slate", dashed: false });
    expect(installLook("offline")).toEqual({ tone: "slate", dashed: false });
    expect(installLook("missing")).toEqual({ tone: "slate", dashed: true });
    expect(installLook("refused")).toEqual({ tone: "slate", dashed: true });
  });
});

describe("reading the install block the office sends", () => {
  const good = {
    tag: "v0.17.0",
    status: "ready",
    publishedAt: 1,
    watching: false,
    busy: false,
    buildUrl: "https://github.com/o/r/actions",
  };

  it("keeps a well-formed block", () => {
    expect(parseInstall(good)).toEqual(good);
  });

  it("drops anything that is not the exact shape", () => {
    expect(parseInstall(undefined)).toBeUndefined();
    expect(parseInstall({ ...good, status: "exploded" })).toBeUndefined();
    expect(parseInstall({ ...good, tag: "../x" })).toBeUndefined();
    expect(parseInstall({ ...good, publishedAt: "yesterday" })).toBeUndefined();
  });

  it("takes the build link only when it is a plain GitHub actions address", () => {
    expect(parseInstall({ ...good, buildUrl: "javascript:alert(1)" })?.buildUrl).toBeUndefined();
    expect(parseInstall({ ...good, buildUrl: "https://evil.example/actions" })?.buildUrl).toBeUndefined();
  });

  it("takes an error only from the closed list", () => {
    expect(parseInstall({ ...good, error: "refused" })?.error).toBe("refused");
    expect(parseInstall({ ...good, error: "Bad credentials ghs_x" })?.error).toBeUndefined();
  });
});
