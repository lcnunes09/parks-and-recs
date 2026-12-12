/** Whether the office hears cloud work (a relay is set up) and whether the relay refused its key. */
export type CloudWork = { readonly on: boolean; readonly refused?: boolean };

/** The words of the "Cloud work" line at the end of Team. Only yes or no about the relay ever reaches the page. */
export function cloudWorkWords(cloudCrew: CloudWork): string {
  if (!cloudCrew.on) return "Cloud work: not set up · see docs/cloud-crew.md";
  if (cloudCrew.refused === true) return "Cloud work: Read key refused. See docs/cloud-crew.md";
  return "Cloud work: on";
}
