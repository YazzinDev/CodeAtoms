import type { ReactNode } from "react";
import { HighlightLegend } from "../molecules/HighlightLegend";
import "./ExplorerFooter.css";

interface ExplorerFooterProps {
  readonly showOptimizationChanges: boolean;
  readonly settingsButton: ReactNode;
}

/** Shows the match legend and includes optimization changes and settings on larger screens. */
export function ExplorerFooter({ showOptimizationChanges, settingsButton }: ExplorerFooterProps) {
  return (
    <footer className="compiler-explorer__footer" onClick={(event) => event.stopPropagation()}>
      <HighlightLegend showOptimizationChanges={showOptimizationChanges} />
      {settingsButton}
    </footer>
  );
}
