import { useRef, type KeyboardEvent } from "react";
import type { TraceTab } from "../../../application/services/TraceTabService";
import { TraceFileTab } from "../molecules/TraceFileTab";
import "./TraceTabBar.css";

interface TraceTabBarProps {
  readonly tabs: readonly TraceTab[];
  readonly activeTabKey: string | undefined;
  readonly tabIdPrefix: string;
  readonly panelId: string;
  readonly onSelectTraceTab: (tabKey: string) => void;
  readonly onCloseTraceTab: (tabKey: string) => void;
}

/** Keep keyboard focus inside this tab list while the page owns the selected file. */
export function TraceTabBar({
  tabs,
  activeTabKey,
  tabIdPrefix,
  panelId,
  onSelectTraceTab,
  onCloseTraceTab,
}: TraceTabBarProps) {
  const tabListRef = useRef<HTMLDivElement>(null);

  function handleTabKeyDown(
    keyboardEvent: KeyboardEvent<HTMLButtonElement>,
    tabIndex: number,
  ): void {
    const tabTargets: Readonly<Record<string, number>> = {
      // Wrap at either end so every visible tab stays reachable by keyboard.
      ArrowRight: (tabIndex + 1) % tabs.length,
      ArrowLeft: (tabIndex + tabs.length - 1) % tabs.length,
      Home: 0,
      End: tabs.length - 1,
    };
    const targetIndex = tabTargets[keyboardEvent.key];
    // Other keys retain their native button behavior.
    if (targetIndex === undefined) {
      return;
    }
    keyboardEvent.preventDefault();
    onSelectTraceTab(tabs[targetIndex].key);
    const tabButtons = tabListRef.current?.querySelectorAll<HTMLButtonElement>('[role="tab"]');
    tabButtons?.[targetIndex]?.focus();
  }

  return (
    <div className="compiler-explorer__file-bar">
      <div
        ref={tabListRef}
        className="compiler-explorer__file-tabs"
        role="tablist"
        aria-label="Trace source files"
      >
        {tabs.map((traceTab, tabIndex) => (
          <TraceFileTab
            key={traceTab.key}
            label={traceTab.label}
            tabId={`${tabIdPrefix}-${tabIndex}`}
            panelId={panelId}
            selected={traceTab.key === activeTabKey}
            onSelectTraceTab={() => onSelectTraceTab(traceTab.key)}
            onCloseTraceTab={() => onCloseTraceTab(traceTab.key)}
            onKeyDown={(keyboardEvent) => handleTabKeyDown(keyboardEvent, tabIndex)}
          />
        ))}
        {tabs.length === 0 && <span className="compiler-explorer__example-tab">Example</span>}
      </div>
    </div>
  );
}
