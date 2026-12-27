import type { KeyboardEvent } from "react";
import type { TraceTab } from "../../../application/services/TraceTabService";
import type { Representation } from "../../../domain/model/representation/Representation";
import type { RepresentationId } from "../../../domain/model/representation/RepresentationId";
import { useTraceTabOverflow } from "../../hooks/useTraceTabOverflow";
import { TraceFileTab } from "../molecules/TraceFileTab";
import { ReopenViewsDropdown } from "../molecules/dropdown/ReopenViewsDropdown";
import { IconButton } from "../atoms/IconButton";
import { SvgIcon } from "../atoms/SvgIcon";
import chevronLeftIconUrl from "../../assets/icons/navigation/chevron-left.svg";
import chevronRightIconUrl from "../../assets/icons/navigation/chevron-right.svg";
import "./TraceTabBar.css";

interface TraceTabBarProps {
  readonly tabs: readonly TraceTab[];
  readonly closedTabs: readonly TraceTab[];
  readonly hiddenRepresentations: readonly Representation[];
  readonly activeTabKey: string | undefined;
  readonly tabIdPrefix: string;
  readonly panelId: string;
  readonly onSelectTraceTab: (tabKey: string) => void;
  readonly onCloseTraceTab: (tabKey: string) => string | undefined;
  readonly onReopenTraceTab: (tabKey: string) => void;
  readonly onReopenRepresentation: (representationId: RepresentationId) => void;
}

/** Shows tabs and scroll buttons. A menu reopens closed tabs and hidden representations. */
export function TraceTabBar(props: TraceTabBarProps) {
  const {
    tabListRef,
    canScrollLeft,
    canScrollRight,
    showLeftScrollButton,
    showRightScrollButton,
    measureScrollEdges,
    scrollTabs,
  } = useTraceTabOverflow(props.tabs, props.activeTabKey);

  /** Moves between tabs and closes the focused tab with Delete. */
  function handleTabKeyDown(
    keyboardEvent: KeyboardEvent<HTMLButtonElement>,
    tabIndex: number,
  ): void {
    // Modified shortcuts and composition belong to the browser or input method.
    if (
      keyboardEvent.altKey ||
      keyboardEvent.ctrlKey ||
      keyboardEvent.metaKey ||
      keyboardEvent.shiftKey ||
      keyboardEvent.nativeEvent.isComposing
    ) {
      return;
    }
    if (keyboardEvent.key === "Delete" && props.tabs.length > 1) {
      keyboardEvent.preventDefault();
      // Holding Delete must not close the next tab when focus moves.
      if (!keyboardEvent.repeat) {
        handleCloseTraceTab(props.tabs[tabIndex].key);
      }
      return;
    }

    const tabTargets: Readonly<Record<string, number>> = {
      // After the last tab, ArrowRight selects the first. ArrowLeft does the reverse.
      ArrowRight: (tabIndex + 1) % props.tabs.length,
      ArrowLeft: (tabIndex + props.tabs.length - 1) % props.tabs.length,
      Home: 0,
      End: props.tabs.length - 1,
    };
    const targetIndex = tabTargets[keyboardEvent.key];
    // Leave other keys to the browser.
    if (targetIndex === undefined) {
      return;
    }
    keyboardEvent.preventDefault();
    props.onSelectTraceTab(props.tabs[targetIndex].key);
    tabListRef.current?.querySelectorAll<HTMLButtonElement>('[role="tab"]')[targetIndex]?.focus();
  }

  function handleCloseTraceTab(tabKey: string): void {
    const replacementTabKey = props.onCloseTraceTab(tabKey);
    if (replacementTabKey === undefined) {
      return;
    }
    const replacementIndex = props.tabs.findIndex((traceTab) => traceTab.key === replacementTabKey);
    // Focus the surviving tab before removing the closed tab.
    const replacementButton = tabListRef.current
      ?.querySelectorAll<HTMLButtonElement>('[role="tab"]')
      .item(replacementIndex);
    replacementButton?.focus();
  }

  return (
    <div
      className="compiler-explorer__file-bar"
      onClick={(event) => {
        // Selecting, scrolling and reopening tabs keep the fragment selection.
        if (event.target instanceof Element && event.target.closest("button")) {
          event.stopPropagation();
        }
      }}
    >
      <div
        className="compiler-explorer__tab-scroll"
        data-overflow-left={canScrollLeft}
        data-overflow-right={canScrollRight}
      >
        <div
          ref={tabListRef}
          className="compiler-explorer__file-tabs"
          role="tablist"
          aria-label="Trace source files"
          onScroll={measureScrollEdges}
        >
          {props.tabs.map((traceTab, tabIndex) => (
            <TraceFileTab
              key={traceTab.key}
              label={traceTab.label}
              tabId={`${props.tabIdPrefix}-${tabIndex}`}
              panelId={props.panelId}
              selected={traceTab.key === props.activeTabKey}
              canClose={props.tabs.length > 1}
              onSelectTraceTab={() => props.onSelectTraceTab(traceTab.key)}
              onCloseTraceTab={() => handleCloseTraceTab(traceTab.key)}
              onKeyDown={(keyboardEvent) => handleTabKeyDown(keyboardEvent, tabIndex)}
            />
          ))}
        </div>
        {showLeftScrollButton && (
          <IconButton
            shape="square"
            className="compiler-explorer__tab-scroll-button compiler-explorer__tab-scroll-button--left"
            label="Scroll tabs left"
            onClick={() => scrollTabs("left")}
          >
            <SvgIcon iconUrl={chevronLeftIconUrl} size={14} />
          </IconButton>
        )}
        {showRightScrollButton && (
          <IconButton
            shape="square"
            className="compiler-explorer__tab-scroll-button compiler-explorer__tab-scroll-button--right"
            label="Scroll tabs right"
            onClick={() => scrollTabs("right")}
          >
            <SvgIcon iconUrl={chevronRightIconUrl} size={14} />
          </IconButton>
        )}
      </div>
      <ReopenViewsDropdown
        closedTabs={props.closedTabs}
        hiddenRepresentations={props.hiddenRepresentations}
        onReopenTraceTab={props.onReopenTraceTab}
        onReopenRepresentation={props.onReopenRepresentation}
      />
    </div>
  );
}
