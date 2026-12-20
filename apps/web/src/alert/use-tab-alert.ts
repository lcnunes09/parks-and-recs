import { useEffect } from "react";
import { badgedIcon, tabTitle } from "../office-model/index.ts";

const SVG_ICON = 'link[rel="icon"][type="image/svg+xml"]';

/**
 * The waiting count in the browser tab (spec: needs-you-alert): "(2) Parks & Recs office" and a badge on the
 * office icon while something waits, the plain title and icon otherwise or with the switch off. `iconSvg` is the
 * office's own icon drawing; without it (as in most tests, or before it has loaded) only the title changes.
 * Browsers that ignore SVG icons (Safari) keep the plain icon and still show the number in the title.
 */
export function useTabAlert(
  count: number,
  enabled: boolean,
  iconSvg: string | undefined,
  /** Pull requests ready to merge: its own part of the title, never added to the waiting count or the icon badge. */
  ready = 0,
): void {
  const shown = enabled ? count : 0;
  useEffect(() => {
    document.title = tabTitle(shown, ready);
    const link = document.head.querySelector<HTMLLinkElement>(SVG_ICON);
    if (link === null) return;
    const plain = link.dataset.plain ?? link.getAttribute("href") ?? "";
    link.dataset.plain = plain;
    const badged = iconSvg === undefined ? undefined : badgedIcon(iconSvg, shown);
    link.setAttribute("href", badged ?? plain);
  }, [shown, iconSvg, ready]);
}
