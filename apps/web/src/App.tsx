import { useCallback, useEffect, useState } from "react";
import { useStore } from "zustand";
import { AgentCard } from "./panels/AgentCard.tsx";
import { BoardTab } from "./panels/BoardTab.tsx";
import { KeyHelp } from "./panels/KeyHelp.tsx";
import { NeedsYouTray } from "./panels/NeedsYouTray.tsx";
import { OfflineBanner } from "./panels/OfflineBanner.tsx";
import { ProjectsTab } from "./panels/ProjectsTab.tsx";
import { SummaryLine } from "./panels/SummaryLine.tsx";
import { Tabs } from "./panels/Tabs.tsx";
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
  /** Whether the browser can draw the 3D room; without it the panels still work. */
  readonly has3D?: boolean;
}

/** Composition root for the window: reads the store and lays out the panels. The 3D room joins later. */
export function App({ store, clock = Date.now, has3D = true }: AppProps) {
  const status = useStore(store, (s) => s.status);
  const team = useStore(store, (s) => s.team);
  const agents = useStore(store, (s) => s.agents);
  const select = useStore(store, (s) => s.select);
  const selected = useStore(store, (s) => s.selected);
  const now = useNow(clock);
  const [tab, setTab] = useState("team");
  const closeCard = useCallback(() => {
    select(undefined);
  }, [select]);

  if (status === "no-key") return <KeyHelp />;

  const rows = rowsOf({ team, agents });
  const card = rows.find((r) => r.agentId === selected);
  return (
    <div className="office">
      <SummaryLine rows={rows} now={now} />
      <OfflineBanner status={status} />
      {!has3D && (
        <p className="note">The 3D room is unavailable in this browser. Everything else below still works.</p>
      )}
      <NeedsYouTray rows={rows} now={now} onShow={select} />
      <Tabs
        selected={tab}
        onSelect={setTab}
        tabs={[
          { id: "team", label: "Team", panel: <TeamList rows={rows} now={now} onSelect={select} /> },
          { id: "projects", label: "Projects", panel: <ProjectsTab rows={rows} /> },
          { id: "board", label: "Board", panel: <BoardTab rows={rows} now={now} onSelect={select} /> },
        ]}
      />
      {card && <AgentCard row={card} now={now} onClose={closeCard} />}
    </div>
  );
}
