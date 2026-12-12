import { join } from "node:path";
import { formatOfficeEnv, isDeviceName, parseOfficeToken } from "@parks-and-recs/core";
import { MIN_KEY_LENGTH } from "../relay/relay-collector.ts";
import { machineName } from "../relay/sharing.ts";
import { isSkipped, settingOf, withReplacedSetting, withSetting, withSkip } from "./office-env-file.ts";
import { makeOfficeCode } from "./make-office-code.ts";
import { askForCode, checkPendingJoin, type JoinOutcome } from "./join-office.ts";
import type { SetupContext, SetupStep, SetupSystem, StepResult } from "./setup-system.ts";

const PRIVATE = 0o600;
const PRIVATE_FOLDER = 0o700;
const SKIP_HINT = "or press Enter to skip.";

/** One optional setting the setup can ask for. Keys are asked at a hidden prompt. */
interface Question {
  readonly setting: string;
  readonly label: string;
  /**
   * Shown just before the prompt, in plain words: what it is and what it's for, where to find it, and what
   * happens if you skip it. Never shown when the setting is already saved.
   */
  readonly about: readonly string[];
  readonly prompt: string;
  readonly hidden: boolean;
  readonly valid: (value: string) => boolean;
  readonly retry: string;
  /** Turns what you typed into what is saved, such as dropping a trailing slash. */
  readonly clean?: (value: string) => string;
  /** Asked only when this is true for the file so far. */
  readonly when?: (env: string) => boolean;
  /** Typing "new" at the prompt makes the value here instead of pasting it (see `makeComputerKey`). */
  readonly make?: (system: SetupSystem) => Promise<Made>;
}

/** What making a value came to: the value to save, a step only you can finish, or "you changed your mind". */
type Made = { readonly value: string } | { readonly needsYou: string } | { readonly declined: true };

const MAKE_WORD = "new";
const COMPUTER_KEY_ITEM = "Parks & Recs relay computer key";

/**
 * Makes the relay's computer key on the first computer that shares. The key goes to the relay as its
 * COMPUTER_KEY through wrangler's standard input, so it is never in a command line; it is shown once, to be
 * saved in your password manager, and only then saved here. A new key replaces the relay's old one, so it asks
 * first.
 */
async function makeComputerKey(system: SetupSystem): Promise<Made> {
  system.show(
    "A new computer key replaces the relay's COMPUTER_KEY. Any computer that already shares stops sharing until",
  );
  system.show("you paste the new key there.");
  const sure = (await system.ask("Make a new computer key for your relay? [y/N] ")).trim().toLowerCase();
  if (sure !== "y" && sure !== "yes") return { declined: true };

  const relayDir = join(system.repoDir, "apps", "relay");
  const whoami = await system.run("npx", ["wrangler", "whoami"], { cwd: relayDir });
  // wrangler whoami can end "successfully" while saying you are not signed in, so read what it says too.
  if (whoami.code !== 0 || /not (authenticated|logged in)/i.test(whoami.output)) {
    system.show("Sign in to Cloudflare in your browser, so the setup can give the key to your relay:");
    await system.run("npx", ["wrangler", "login"], { interactive: true, cwd: relayDir });
  }
  const key = system.randomKey();
  const { code } = await system.run("npx", ["wrangler", "secret", "put", "COMPUTER_KEY"], {
    cwd: relayDir,
    input: key,
  });
  if (code !== 0) {
    system.show("The relay didn't take the new key, so nothing was saved and nothing changed.");
    return {
      needsYou: "the relay didn't take a new key; see docs/cloud-crew.md, Share between your computers",
    };
  }
  system.show("");
  system.show(`Your new computer key (shown only this once): ${key}`);
  system.show(
    `Save it now in your password manager as "${COMPUTER_KEY_ITEM}". Your other computers need it:`,
  );
  system.show(
    "run the setup there and paste it at the computer key prompt. Then type clear to wipe this screen.",
  );
  await system.ask("Press Enter once it's saved: ");
  return { value: key };
}

const looksLikeKey = (value: string): boolean => value.length >= MIN_KEY_LENGTH && /^\S+$/.test(value);
const hasRelay = (env: string): boolean => settingOf(env, "OFFICE_RELAY_URL") !== undefined;
const INCOMPLETE = `That key looks incomplete. Paste the whole key, ${SKIP_HINT}`;

const QUESTIONS: readonly Question[] = [
  {
    setting: "OFFICE_RELAY_URL",
    label: "Relay address",
    about: [
      "Relay address: where your relay runs, such as https://parks-and-recs-relay.<your-name>.workers.dev.",
      "  Your cloud sessions and your other computers leave their activity notes there.",
      "  Find it: in your password manager, or in office.env on a computer that already has it.",
      "  Skip it: this office works on its own. Cloud work and your other computers won't show here.",
    ],
    prompt: "Relay address (https://…), or Enter to skip: ",
    hidden: false,
    valid: (value) => /^https:\/\/[^\s/]+[^\s]*$/.test(value),
    retry: `The relay address starts with https://. Try again, ${SKIP_HINT}`,
    clean: (value) => value.replace(/\/+$/, ""),
  },
  {
    setting: "OFFICE_RELAY_READ_KEY",
    label: "Read key",
    about: [
      "Read key: the relay's READ_KEY. It lets this office read the notes on the relay, so you see your",
      "  cloud sessions and your other computers here.",
      "  Find it: in your password manager, or in office.env on a computer that already has it.",
      "  Skip it: the Cloud crew stays empty on this computer. Everything else works.",
    ],
    prompt: "Paste the read key (nothing will show), or Enter to skip: ",
    hidden: true,
    valid: looksLikeKey,
    retry: INCOMPLETE,
    when: hasRelay,
  },
  {
    setting: "OFFICE_RELAY_COMPUTER_KEY",
    label: "Computer key",
    about: [
      "Computer key: the relay's COMPUTER_KEY. It lets this computer send its own activity to the relay, so",
      "  your other computers show this computer's work too. Every computer uses the same one.",
      "  Find it: in your password manager, or in office.env on a computer that already has it.",
      "  Skip it: this computer's work shows only here. It still sees cloud work and your other computers.",
      "  No computer key yet? On the first computer that shares, type new to make one and give it to the relay.",
    ],
    prompt: "Paste the computer key, type new to make one (nothing will show), or Enter to skip: ",
    hidden: true,
    valid: looksLikeKey,
    retry: INCOMPLETE,
    when: hasRelay,
    make: makeComputerKey,
  },
  {
    setting: "ANTHROPIC_API_KEY",
    label: "Fun-budget key",
    about: [
      "Fun-budget key: an Anthropic API key (starts with sk-ant-) that pays for the agents' café chat lines.",
      "  It comes from a workspace in your Claude Console that has a monthly spend limit, and is not your Claude Max sign-in.",
      "  Only ONE computer needs it: each office keeps its own daily budget, so two would spend twice as much.",
      "  Find it: Claude Console > your workspace > API keys. The Console shows a key only once,",
      "  so if you didn't save it, make a new one there.",
      "  Skip it: the agents stay quiet at the café, and everything else works. Skip it on all but one computer.",
    ],
    prompt: "Paste the fun-budget key (nothing will show), or Enter to skip: ",
    hidden: true,
    valid: (value) => /^sk-ant-\S{20,}$/.test(value),
    retry: `That doesn't look like a Claude API key (it starts with sk-ant-). Paste it again, ${SKIP_HINT}`,
  },
];

/** The office's settings file, office.env: the office key, the relay and its keys, the fun key and the name. */
export const officeSettingsStep: SetupStep = {
  name: "Office settings",
  async run(context) {
    const { system } = context;
    const path = join(system.officeHome, "office.env");
    const results: StepResult[] = [];
    let env = system.readFile(path) ?? "";

    const save = (next: string): void => {
      if (next === env) return;
      env = next;
      system.writeFile(path, env, PRIVATE);
      context.settingsChanged = true;
    };

    if (parseOfficeToken(env) === undefined) {
      if (env !== "")
        throw new Error(`office.env has no valid OFFICE_TOKEN line. Fix or move "${path}" first.`);
      save(formatOfficeEnv(system.randomKey()));
      results.push({ name: "Office key", status: "done", note: "made on this computer" });
    } else {
      results.push({ name: "Office key", status: "already" });
    }

    // The name comes first: a computer that joins an office is asked for under this name (join-with-office-code).
    results.push(await computerName(env, context, save));
    results.push(...(await officeCode(() => env, context, save)));

    for (const question of QUESTIONS) {
      if (question.when !== undefined && !question.when(env)) continue;
      const result = await ask(question, env, context);
      if (result.value !== undefined) save(withSetting(env, question.setting, result.value));
      if (result.skippedNow) save(withSkip(env, question.setting));
      results.push(result.result);
    }

    // Sharing was just turned on here (the computer key was made): this office gets its office code now.
    if (
      results.some((r) => r.name === "Computer key" && r.note?.startsWith("made here")) &&
      settingOf(env, CODE_SETTING) === undefined
    ) {
      const made = await makeOfficeCode(system);
      if (made.ok) {
        env = system.readFile(path) ?? env;
        context.settingsChanged = true;
        system.show(
          "Your office code is ready. Find it in the Control tower (Office code card), or run: npm run office:code",
        );
        results.push({
          name: "Office code made",
          status: "done",
          note: "see the Office code card in the Control tower",
        });
      } else {
        results.push({
          name: "Office code made",
          status: "needs_you",
          note: `${made.why}; run: npm run office:code`,
        });
      }
    }
    results.push(...makePrivate(path, context));
    return results;
  },
};

async function ask(
  question: Question,
  env: string,
  { system, askSkipped }: SetupContext,
): Promise<{ result: StepResult; value?: string; skippedNow?: boolean }> {
  const name = question.label;
  if (settingOf(env, question.setting) !== undefined) {
    system.show(`${name}: saved, nothing to do`);
    return { result: { name, status: "already" } };
  }
  if (isSkipped(env, question.setting) && !askSkipped) {
    const note = "skipped earlier";
    system.show(`${name}: skipped earlier, not saved`);
    return { result: { name, status: "skipped", note } };
  }

  system.show("");
  for (const line of question.about) system.show(line);
  for (;;) {
    const typed = (
      question.hidden ? await system.askHidden(question.prompt) : await system.ask(question.prompt)
    ).trim();
    if (question.make !== undefined && typed === MAKE_WORD) {
      const made = await question.make(system);
      if ("value" in made)
        return {
          result: { name, status: "done", note: "made here and given to the relay" },
          value: made.value,
        };
      if ("needsYou" in made) return { result: { name, status: "needs_you", note: made.needsYou } };
      continue;
    }
    if (typed === "") {
      system.show(`${name}: not saved (skipped). To add it later: bash scripts/setup.sh --ask-skipped`);
      return { result: { name, status: "skipped" }, skippedNow: true };
    }
    if (question.valid(typed)) {
      system.show(`${name}: saved`);
      return { result: { name, status: "done" }, value: question.clean?.(typed) ?? typed };
    }
    system.show(question.retry);
  }
}

const CODE_SETTING = "OFFICE_CODE";

/** What joining (or not) leaves in the settings file, and the line it adds to the report. */
function applyJoin(outcome: JoinOutcome, env: string, save: (next: string) => void): StepResult {
  const name = "Office code";
  if (outcome.kind === "joined") {
    let next = env;
    for (const [setting, value] of Object.entries(outcome.settings))
      next = withReplacedSetting(next, setting, value);
    save(next);
    return { name, status: "done", note: "joined the office" };
  }
  if (outcome.kind === "waiting")
    return {
      name,
      status: "needs_you",
      note: "waiting for the office owner; run setup again later to finish",
    };
  // Its own office, or the owner said no, or nobody answered: not asked again, unless you ask about skipped keys.
  save(withSkip(withSkip(env, CODE_SETTING), "OFFICE_RELAY_URL"));
  return {
    name,
    status: "skipped",
    note:
      outcome.kind === "own"
        ? "starting its own office; to join one later: bash scripts/setup.sh --ask-skipped"
        : outcome.kind === "refused"
          ? "the owner said no"
          : "nobody answered",
  };
}

/**
 * Join an office with its code, or start your own (join-with-office-code). Asked once on a new computer, never on one
 * that already shares or already chose.
 */
async function officeCode(
  currentEnv: () => string,
  { system, askSkipped }: SetupContext,
  save: (next: string) => void,
): Promise<StepResult[]> {
  const env = currentEnv();
  const name = "Office code";
  const pending = await checkPendingJoin(system);
  if (pending !== undefined) return [applyJoin(pending, env, save)];
  if (settingOf(env, "OFFICE_RELAY_URL") !== undefined || settingOf(env, CODE_SETTING) !== undefined)
    return [{ name, status: "already" }];
  if (isSkipped(env, CODE_SETTING) && !askSkipped)
    return [{ name, status: "skipped", note: "skipped earlier" }];
  const device = settingOf(env, "OFFICE_DEVICE") ?? "";
  return [applyJoin(await askForCode(system, device), env, save)];
}

async function computerName(
  env: string,
  { system }: SetupContext,
  save: (next: string) => void,
): Promise<StepResult> {
  const name = "Computer name";
  if (settingOf(env, "OFFICE_DEVICE") !== undefined) return { name, status: "already" };
  const suggested = machineName(system.hostname);
  for (;;) {
    const typed = (await system.ask(`Computer name [${suggested}]: `)).trim();
    const chosen = typed === "" ? suggested : typed;
    if (isDeviceName(chosen)) {
      save(withSetting(env, "OFFICE_DEVICE", chosen));
      return { name, status: "done", note: chosen };
    }
    system.show(
      "Names may have letters, numbers, spaces and dashes, up to 24 characters, such as Home-PC or Desk PC.",
    );
  }
}

/** Only you may read the settings file (it holds keys) and its folder. */
function makePrivate(path: string, { system }: SetupContext): StepResult[] {
  let loosened = false;
  for (const [target, mode] of [
    [system.officeHome, PRIVATE_FOLDER],
    [path, PRIVATE],
  ] as const) {
    const current = system.modeOf(target);
    if (current !== undefined && (current & 0o077) !== 0) {
      system.chmod(target, mode);
      if (target === path) loosened = true;
    }
  }
  return loosened ? [{ name: "Settings file", status: "done", note: "now readable only by you" }] : [];
}
