import { useEffect, useState } from "react";
import { useStore } from "zustand";
import { KeyHelp } from "./panels/KeyHelp.tsx";
import { NeedsYouTray } from "./panels/NeedsYouTray.tsx";
import { OfflineBanner } from "./panels/OfflineBanner.tsx";
import { SummaryLine } from "./panels/SummaryLine.tsx";
import { TeamList } from "./panels/TeamList.tsx";
import { rowsOf, type OfficeStore } from "./store/office-store.ts";

const TICK_MS = 15_000;

/** The current time, refreshed every few seconds so "for 3 min" and the clock stay right. */
function useNow(clock: () => number): number {
  const [now, setNow] = useState(clock);
  useEffect(() => {
    const timer = setInterval(() => {
      setNow(clock());
    }, TICK_MS);
    return () => {
      clearInterval(timer);
    };
  }, [clock]);
  return now;
}

export interface AppProps {
  readonly store: OfficeStore;
  readonly clock?: () => number;
}

/** Composition root for the window: reads the store and lays out the panels. The 3D room joins later. */
export function App({ store, clock = Date.now }: AppProps) {
  const status = useStore(store, (s) => s.status);
  const team = useStore(store, (s) => s.team);
  const agents = useStore(store, (s) => s.agents);
  const select = useStore(store, (s) => s.select);
  const now = useNow(clock);

  if (status === "no-key") return <KeyHelp />;

  const rows = rowsOf({ team, agents });
  return (
    <div className="office">
      <SummaryLine rows={rows} now={now} />
      <OfflineBanner status={status} />
      <NeedsYouTray rows={rows} now={now} onShow={select} />
      <TeamList rows={rows} now={now} onSelect={select} />
    </div>
  );
}
