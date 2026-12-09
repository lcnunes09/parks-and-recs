import { describe, expect, it } from "vitest";
import { ApprovalLedger, notesHash, type ReleaseDetails } from "./approval.ts";

const details: ReleaseDetails = {
  repo: "o/r",
  version: "v1.1.0",
  sha: "a".repeat(40),
  notes: "- Adds a thing",
};
const now = () => 1_000;

describe("only the owner approves (spec: Rosa never approves her own release)", () => {
  it("no record means no approval (fail closed)", () => {
    expect(new ApprovalLedger(now).take(details)).toBe(false);
  });

  it("a press on the card approves exactly that version, commit and note text, once", () => {
    const ledger = new ApprovalLedger(now);
    ledger.approveFromCard(details);
    expect(ledger.take({ ...details, version: "v1.2.0" })).toBe(false);
    expect(ledger.take({ ...details, sha: "b".repeat(40) })).toBe(false);
    expect(ledger.take({ ...details, notes: "- Adds another thing" })).toBe(false);
    expect(ledger.take(details)).toBe(true);
    expect(ledger.take(details)).toBe(false);
  });

  it("the owner's own thread message approves one named version", () => {
    const ledger = new ApprovalLedger(now);
    expect(ledger.approveFromThread({ trust: "principal", author: "owner" }, details)).toBe(true);
    expect(ledger.take(details)).toBe(true);
  });

  it("another agent, a note or a comment cannot approve", () => {
    const ledger = new ApprovalLedger(now);
    for (const trust of ["relay", "peer", "data", ""]) {
      expect(ledger.approveFromThread({ trust, author: "x" }, details)).toBe(false);
    }
    expect(ledger.take(details)).toBe(false);
  });

  it("an approval is forgotten after an hour", () => {
    let time = 0;
    const ledger = new ApprovalLedger(() => time);
    ledger.approveFromCard(details);
    time = 61 * 60 * 1000;
    expect(ledger.take(details)).toBe(false);
  });

  it("the record holds a hash of the notes, never the notes", () => {
    const ledger = new ApprovalLedger(now);
    ledger.approveFromCard(details);
    expect(JSON.stringify(ledger.records())).not.toContain("Adds a thing");
    expect(ledger.records()[0]).toMatchObject({
      approvedBy: "owner",
      via: "card",
      notesHash: notesHash(details.notes),
    });
  });
});
