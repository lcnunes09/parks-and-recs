import { parseOfficeCode } from "@parks-and-recs/core";
import { settingOf } from "../relay/relay-collector.ts";
import type { JoinAnswer, JoinDesk, JoinsView } from "./join-desk.ts";

export type MakeWhat = "new" | "change-keys";

export interface OfficeCodeCardDeps {
  /** office.env as it is now (read each time, so a code made while the office runs shows at once). */
  readonly officeEnv: () => string;
  /** The owner's join desk; none when this office has no code or no keys. */
  readonly desk: () => Pick<JoinDesk, "view" | "setApproval" | "approve" | "refuse"> | undefined;
  /** Runs `npm run office:code` in the project's folder. */
  readonly run: (
    what: MakeWhat,
  ) => Promise<{ readonly ok: true } | { readonly ok: false; readonly why: string }>;
}

/** What the Office code card and the join requests read. Never the code, the relay address or a key. */
export interface OfficeCodeView extends JoinsView {
  /** no-relay: the office does not share. no-code: it shares but has no code of its own. ready: has a code. */
  readonly state: "no-relay" | "no-code" | "ready";
}

/**
 * Everything the window needs about the office code: the card, the requests to join, and the owner's answers. The
 * code itself leaves only through `reveal`, which windows call when you press Show or Copy.
 */
export class OfficeCodeCard {
  private readonly deps: OfficeCodeCardDeps;

  constructor(deps: OfficeCodeCardDeps) {
    this.deps = deps;
  }

  view(): OfficeCodeView {
    const env = this.deps.officeEnv();
    const shares = settingOf(env, "OFFICE_RELAY_URL") !== undefined;
    const state = !shares ? "no-relay" : this.reveal() === undefined ? "no-code" : "ready";
    const desk = this.deps.desk()?.view();
    return {
      state,
      approval: desk?.approval ?? true,
      waiting: state === "ready" ? (desk?.waiting ?? []) : [],
      joined: state === "ready" ? (desk?.joined ?? []) : [],
    };
  }

  /** The code, or undefined when there is none or the line is damaged. */
  reveal(): string | undefined {
    const code = settingOf(this.deps.officeEnv(), "OFFICE_CODE");
    return code !== undefined && parseOfficeCode(code).ok ? code : undefined;
  }

  async answer(id: string, answer: "approve" | "refuse"): Promise<JoinAnswer> {
    const desk = this.deps.desk();
    if (desk === undefined) return "not-found";
    return answer === "approve" ? desk.approve(id) : desk.refuse(id);
  }

  setApproval(on: boolean): void {
    this.deps.desk()?.setApproval(on);
  }

  make(what: MakeWhat): ReturnType<OfficeCodeCardDeps["run"]> {
    return this.deps.run(what);
  }
}
