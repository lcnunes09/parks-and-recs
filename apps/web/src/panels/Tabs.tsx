import { useRef, type KeyboardEvent, type ReactNode } from "react";

export interface Tab {
  readonly id: string;
  readonly label: string;
  /** What the tab shows. `null` for a view drawn elsewhere, such as the 3D room behind the tabs. */
  readonly panel: ReactNode;
  /** A small quiet count beside the label (slate, not orange); nothing is drawn at zero. */
  readonly count?: { readonly value: number; readonly label: string };
}

export interface TabsProps {
  readonly tabs: readonly Tab[];
  readonly selected: string;
  readonly onSelect: (id: string) => void;
  /** Something that sits beside the tabs in the same top bar (outside the tab list, which holds only tabs). */
  readonly trailing?: ReactNode;
}

/** Accessible tabs: arrow keys move between tabs, and only the chosen panel is shown. */
export function Tabs({ tabs, selected, onSelect, trailing }: TabsProps) {
  const buttons = useRef(new Map<string, HTMLButtonElement>());
  const index = Math.max(
    0,
    tabs.findIndex((t) => t.id === selected),
  );
  const current = tabs.at(index);

  const onKeyDown = (event: KeyboardEvent) => {
    const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (step === 0) return;
    const next = tabs.at((index + step + tabs.length) % tabs.length);
    if (next === undefined) return;
    onSelect(next.id);
    buttons.current.get(next.id)?.focus();
  };

  return (
    <section className="tabs">
      <div className="tabs-bar">
        <div role="tablist" aria-label="Views" onKeyDown={onKeyDown}>
          {tabs.map((tab) => (
            <button
              key={tab.id}
              ref={(element) => {
                if (element) buttons.current.set(tab.id, element);
              }}
              type="button"
              role="tab"
              id={`tab-${tab.id}`}
              aria-selected={tab.id === current?.id}
              aria-controls={tab.panel === null ? undefined : `panel-${tab.id}`}
              tabIndex={tab.id === current?.id ? 0 : -1}
              onClick={() => {
                onSelect(tab.id);
              }}
            >
              {tab.label}
              {tab.count !== undefined && tab.count.value > 0 && (
                <span className="tab-count" aria-label={`${String(tab.count.value)} ${tab.count.label}`}>
                  {tab.count.value}
                </span>
              )}
            </button>
          ))}
        </div>
        {trailing}
      </div>
      {current && current.panel !== null && (
        <div role="tabpanel" id={`panel-${current.id}`} aria-labelledby={`tab-${current.id}`}>
          {current.panel}
        </div>
      )}
    </section>
  );
}
