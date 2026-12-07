import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { installInCloud, type TeamAssets } from "./cloud-install.ts";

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
    expect(result).toEqual({ agents: 2 });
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
});
