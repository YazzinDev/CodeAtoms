import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import type { TraceTab } from "../../../application/services/TraceTabService";
import { TraceFileTab } from "../molecules/TraceFileTab";
import { Button } from "../atoms/Button";
import "./TraceTabBar.css";

interface TraceTabBarProps {
  readonly tabs: readonly TraceTab[];
  readonly closedTabs: readonly TraceTab[];
  readonly activeTabKey: string | undefined;
  readonly tabIdPrefix: string;
  readonly panelId: string;
  readonly onSelectTraceTab: (tabKey: string) => void;
  readonly onCloseTraceTab: (tabKey: string) => void;
  readonly onReopenTraceTab: (tabKey: string) => void;
}

/** Keep keyboard focus inside this tab list while the page owns the selected file. */
export function TraceTabBar({
  tabs,
  closedTabs,
  activeTabKey,
  tabIdPrefix,
  panelId,
  onSelectTraceTab,
  onCloseTraceTab,
  onReopenTraceTab,
}: TraceTabBarProps) {
  const tabListRef = useRef<HTMLDivElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const restoreButtonRef = useRef<HTMLButtonElement>(null);
  const restoreMenuRef = useRef<HTMLDivElement>(null);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [menuPosition, setMenuPosition] = useState({ left: 0, top: 0 });
  const showRestoreButton = closedTabs.length > 0 || tabs.length === 0;

  useLayoutEffect(() => {
    // The menu only has dimensions while it is open.
    if (!dropdownOpen) {
      return;
    }

    function positionRestoreMenu(): void {
      const buttonBounds = restoreButtonRef.current?.getBoundingClientRect();
      const menuBounds = restoreMenuRef.current?.getBoundingClientRect();
      // Measuring both elements is required before the menu can be aligned.
      if (!buttonBounds || !menuBounds) {
        return;
      }
      const viewportPadding = 8;
      // Center under the button, then keep the menu within the viewport margins.
      const centeredLeft = buttonBounds.left + buttonBounds.width / 2 - menuBounds.width / 2;
      const maximumLeft = Math.max(
        viewportPadding,
        window.innerWidth - menuBounds.width - viewportPadding,
      );
      setMenuPosition({
        left: Math.min(Math.max(centeredLeft, viewportPadding), maximumLeft),
        top: buttonBounds.bottom,
      });
    }

    positionRestoreMenu();
    window.addEventListener("resize", positionRestoreMenu);
    window.addEventListener("scroll", positionRestoreMenu, true);
    return () => {
      window.removeEventListener("resize", positionRestoreMenu);
      window.removeEventListener("scroll", positionRestoreMenu, true);
    };
  }, [dropdownOpen]);

  useEffect(() => {
    function closeDropdownOnOutsideClick(event: MouseEvent): void {
      // An outside click dismisses the list without affecting tab selection.
      if (!dropdownRef.current?.contains(event.target as Node)) {
        setDropdownOpen(false);
      }
    }
    function closeDropdownOnEscape(event: globalThis.KeyboardEvent): void {
      // Escape lets keyboard users dismiss the list without reopening a tab.
      if (event.key === "Escape") {
        setDropdownOpen(false);
      }
    }
    document.addEventListener("click", closeDropdownOnOutsideClick);
    document.addEventListener("keydown", closeDropdownOnEscape);
    return () => {
      document.removeEventListener("click", closeDropdownOnOutsideClick);
      document.removeEventListener("keydown", closeDropdownOnEscape);
    };
  }, []);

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
            canClose={tabs.length > 1}
            onSelectTraceTab={() => onSelectTraceTab(traceTab.key)}
            onCloseTraceTab={() => onCloseTraceTab(traceTab.key)}
            onKeyDown={(keyboardEvent) => handleTabKeyDown(keyboardEvent, tabIndex)}
          />
        ))}
      </div>
      {showRestoreButton && (
        <div className="compiler-explorer__tab-restore" ref={dropdownRef}>
          <Button
            ref={restoreButtonRef}
            appearance="plain"
            className="compiler-explorer__tab-restore-button"
            aria-label="Reopen tabs"
            aria-expanded={dropdownOpen}
            onClick={() => setDropdownOpen(!dropdownOpen)}
          >
            <svg aria-hidden="true" width="12" height="12" viewBox="0 0 12 12" fill="none">
              <path d="M6 1V11M1 6H11" stroke="currentColor" strokeWidth="1.5" />
            </svg>
          </Button>
          {dropdownOpen && (
            <div
              ref={restoreMenuRef}
              className="compiler-explorer__tab-restore-menu"
              style={menuPosition}
            >
              {closedTabs.length === 0 ? (
                <span>No tabs available</span>
              ) : (
                closedTabs.map((traceTab) => (
                  <Button
                    appearance="plain"
                    key={traceTab.key}
                    onClick={() => {
                      onReopenTraceTab(traceTab.key);
                      setDropdownOpen(false);
                    }}
                  >
                    {traceTab.label}
                  </Button>
                ))
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
