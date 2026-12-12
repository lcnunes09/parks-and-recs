import { describe, expect, it } from "vitest";
import { fakeSystem } from "../test-support/fake-setup-system.ts";
import { helpersBlock, shellFileFor, shellHelpersStep, withHelpers } from "./shell-helpers.ts";

const run = async (options: Parameters<typeof fakeSystem>[0]) => {
  const fake = fakeSystem(options);
  const results = await shellHelpersStep.run({
    system: fake.system,
    askSkipped: false,
    settingsChanged: false,
  });
  return { ...fake, results };
};

describe("shell helpers", () => {
  it("picks the file each shell reads", () => {
    const at = (shell: string, platform = "linux") => shellFileFor({ shell, platform, homeDir: "/h" });
    expect(at("/bin/zsh")).toBe("/h/.zshrc");
    expect(at("/usr/bin/zsh", "darwin")).toBe("/h/.zshrc");
    expect(at("/bin/bash")).toBe("/h/.bashrc");
    expect(at("/bin/bash", "darwin")).toBe("/h/.bash_profile");
    expect(at("/usr/bin/fish")).toBeUndefined();
  });

  it("adds both commands to .zshrc for zsh, not .bashrc, keeping your own lines", async () => {
    const { files, results } = await run({
      shell: "/usr/bin/zsh",
      files: { "/home/me/.zshrc": "export A=1\n" },
    });

    const zshrc = files.get("/home/me/.zshrc") ?? "";
    expect(zshrc.startsWith("export A=1\n")).toBe(true);
    // The command fetches its own steps from GitHub's main each time, so it never needs another shell change.
    expect(zshrc).toContain('parks-update() { local s; cd "/home/me/dev/parks-and-recs" || return 1;');
    expect(zshrc).toContain("git fetch -q origin main");
    expect(zshrc).toContain("git show origin/main:packages/updater/src/launcher.ts");
    expect(zshrc).toContain('node --input-type=module-typescript - "$PWD"');
    expect(zshrc).toContain("printf '%s\\n' \"$s\" |");
    expect(zshrc).not.toContain("git pull");
    expect(zshrc).toContain("parks-open()");
    expect(files.has("/home/me/.bashrc")).toBe(false);
    expect(results[0]?.status).toBe("done");
  });

  it("changes nothing on a second run", async () => {
    const first = await run({ shell: "/bin/bash" });
    const bashrc = first.files.get("/home/me/.bashrc") ?? "";
    const second = await run({ shell: "/bin/bash", files: { "/home/me/.bashrc": bashrc } });

    expect(second.files.get("/home/me/.bashrc")).toBe(bashrc);
    expect(second.results[0]?.status).toBe("already");
  });

  it("replaces an older block in place instead of adding a second one", () => {
    const old = `a\n${helpersBlock("/old/place")}\nb\n`;
    const next = withHelpers(old, helpersBlock("/new/place"));
    expect(next).toBe(`a\n${helpersBlock("/new/place")}\nb\n`);
  });

  it("refuses a folder name a shell would run as code", () => {
    expect(() => helpersBlock("/home/me/$(rm -rf ~)")).toThrow(/shell would read as code/);
  });

  it("asks you to add them by hand for a shell it doesn't know", async () => {
    const { results } = await run({ shell: "/usr/bin/fish" });
    expect(results[0]?.status).toBe("needs_you");
  });
});
