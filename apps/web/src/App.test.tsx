import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { App } from "./App.tsx";

describe("App", () => {
  it("shows the office name while it opens", () => {
    render(<App />);

    expect(screen.getByRole("heading", { name: "Parks & Recs office" })).toBeDefined();
  });
});
