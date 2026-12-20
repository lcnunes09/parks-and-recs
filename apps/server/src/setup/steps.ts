import { officeSettingsStep } from "./office-settings.ts";
import {
  claudeHooksStep,
  officeInstalledStep,
  planMeterStep,
  restartStep,
  serviceStep,
  strayKeyFileStep,
  wslStep,
} from "./office-steps.ts";
import type { SetupStep } from "./setup-system.ts";
import { shellHelpersStep } from "./shell-helpers.ts";

/**
 * Every step, in order. The office is installed first, so a GitHub sign-in problem shows before you paste any
 * keys. A new step is one more entry here; the runner never changes (open/closed).
 */
export const SETUP_STEPS: readonly SetupStep[] = [
  officeInstalledStep,
  strayKeyFileStep,
  officeSettingsStep,
  serviceStep,
  wslStep,
  shellHelpersStep,
  claudeHooksStep,
  planMeterStep,
  restartStep,
];
