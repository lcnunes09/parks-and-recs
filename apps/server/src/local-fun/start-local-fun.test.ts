import { describe, expect, it } from "vitest";
import { localFunSettingsFrom } from "./start-local-fun.ts";

describe("localFunSettingsFrom (office.env)", () => {
  it("uses the defaults: this computer, the 14B-class model, a daily cap", () => {
    expect(localFunSettingsFrom("OFFICE_TOKEN=x\n")).toEqual({
      url: "http://127.0.0.1:11435",
      model: "qwen3:14b",
      dailyCap: 300,
    });
  });

  it("reads the address, model and cap from office.env", () => {
    expect(
      localFunSettingsFrom(
        "LOCAL_LLM_URL=http://127.0.0.1:11500\nLOCAL_LLM_MODEL=gemma3:12b\nLOCAL_DAILY_CAP=50\n",
      ),
    ).toEqual({ url: "http://127.0.0.1:11500", model: "gemma3:12b", dailyCap: 50 });
  });

  it("ignores a cap that is not a whole number above zero", () => {
    for (const bad of ["0", "-3", "many", "1e9", ""])
      expect(localFunSettingsFrom(`LOCAL_DAILY_CAP=${bad}\n`).dailyCap).toBe(300);
  });

  it("keeps a non-local address as written: the office refuses it when it is used", () => {
    expect(localFunSettingsFrom("LOCAL_LLM_URL=http://10.0.0.4:11435\n").url).toBe("http://10.0.0.4:11435");
  });
});
