import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { installInCloud, trustFromEnv, type TeamAssets } from "./cloud-install.ts";
import { parseTrust } from "./reporter-refresh.ts";

const assets: TeamAssets = {
  agents: { "builder.md": "# builder\n", "reviewer.md": "# reviewer\n" },
};

function setup() {
  const home = mkdtempSync(join(tmpdir(), "cloud-install-"));
  const bundle = join(home, "download", "bundle.mjs");
  mkdirSync(join(home, "download"));
  writeFileSync(bundle, "// the reporter");
  return { home, bundle };
}

describe("installInCloud", () => {
  it("copies the reporter, links the team and sets the hooks for the whole cloud computer", () => {
    const { home, bundle } = setup();

    const result = installInCloud({ home, bundlePath: bundle, assets });

    const installed = join(home, ".claude", "parks-and-recs", "reporter.mjs");
    expect(readFileSync(installed, "utf8")).toBe("// the reporter");
    expect(readFileSync(join(home, ".claude", "agents", "builder.md"), "utf8")).toBe("# builder\n");
    const settings = JSON.parse(readFileSync(join(home, ".claude", "settings.json"), "utf8")) as {
      hooks: Record<string, { hooks: { command: string }[] }[]>;
    };
    expect(settings.hooks.UserPromptSubmit?.[0]?.hooks[0]?.command).toBe(
      `node "${installed}" UserPromptSubmit parks-and-recs-outside`,
    );
    expect(result).toEqual({ agents: 2, line: "placed" });
    // The permanent line is placed in the cloud computer's own instructions, once (projects-fetch-rules-themselves).
    expect(readFileSync(join(home, ".claude", "CLAUDE.md"), "utf8")).toContain("parks-and-recs:rules:start");
  });

  it("installs again without adding the line twice, and a line that cannot be placed never stops the install", () => {
    const { home, bundle } = setup();
    installInCloud({ home, bundlePath: bundle, assets });
    expect(installInCloud({ home, bundlePath: bundle, assets }).line).toBe("already there");
    const text = readFileSync(join(home, ".claude", "CLAUDE.md"), "utf8");
    expect(text.split("parks-and-recs:rules:start").length - 1).toBe(1);

    const blocked = setup();
    mkdirSync(join(blocked.home, ".claude"));
    mkdirSync(join(blocked.home, ".claude", "CLAUDE.md"));
    expect(installInCloud({ home: blocked.home, bundlePath: blocked.bundle, assets }).line).toBe(
      "not placed",
    );
  });

  it("keeps the settings and helpers you already have, and gives the same result when run twice", () => {
    const { home, bundle } = setup();
    mkdirSync(join(home, ".claude", "agents"), { recursive: true });
    writeFileSync(join(home, ".claude", "agents", "builder.md"), "mine");
    writeFileSync(join(home, ".claude", "settings.json"), JSON.stringify({ theme: "dark" }));

    installInCloud({ home, bundlePath: bundle, assets });
    const first = readFileSync(join(home, ".claude", "settings.json"), "utf8");
    const second =
      (installInCloud({ home, bundlePath: bundle, assets }),
      readFileSync(join(home, ".claude", "settings.json"), "utf8"));

    expect(first).toBe(second);
    expect(JSON.parse(first)).toMatchObject({ theme: "dark" });
    expect(readFileSync(join(home, ".claude", "agents", "builder.md"), "utf8")).toBe("mine");
    expect(existsSync(join(home, ".claude", "agents", "reviewer.md"))).toBe(true);
  });

  it("remembers who to trust, so later sessions can refresh the reporter", () => {
    const { home, bundle } = setup();
    const trust = { publicKey: "A".repeat(44), relay: "https://relay.example.dev", n: 6 };

    installInCloud({ home, bundlePath: bundle, assets, trust });

    expect(parseTrust(readFileSync(join(home, ".claude", "parks-and-recs", "trust.json"), "utf8"))).toEqual(
      trust,
    );
  });

  it("remembers nothing when it was installed without the stable line", () => {
    const { home, bundle } = setup();
    installInCloud({ home, bundlePath: bundle, assets });
    expect(existsSync(join(home, ".claude", "parks-and-recs", "trust.json"))).toBe(false);
  });
});

describe("trustFromEnv", () => {
  const good = {
    PARKS_TRUST_KEY: "A".repeat(44),
    PARKS_TRUST_RELAY: "https://relay.example.dev",
    PARKS_TRUST_BUILD: "6",
  };

  it("reads what the setup line hands the installer", () => {
    expect(trustFromEnv(good)).toEqual({
      publicKey: "A".repeat(44),
      relay: "https://relay.example.dev",
      n: 6,
    });
  });

  it.each([
    { ...good, PARKS_TRUST_BUILD: "six" },
    { ...good, PARKS_TRUST_RELAY: "http://x.dev" },
    { ...good, PARKS_TRUST_KEY: "a b" },
    {},
  ])("hands back nothing for %j", (env) => {
    expect(trustFromEnv(env)).toBeUndefined();
  });
});
