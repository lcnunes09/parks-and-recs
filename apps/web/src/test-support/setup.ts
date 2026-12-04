import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

// Testing Library only cleans up by itself when test globals are on; this repo keeps them off.
afterEach(() => {
  cleanup();
});
