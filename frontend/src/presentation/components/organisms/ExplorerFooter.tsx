import type { ReactNode } from "react";
import { HighlightLegend } from "../molecules/HighlightLegend";
import "./ExplorerFooter.css";

interface ExplorerFooterProps {
  readonly showLegend: boolean;
  readonly showOptimizationChanges: boolean;
  readonly settingsButton: ReactNode;
}

/** Shows the legend for compiler views and the settings button on larger screens. */
export function ExplorerFooter({
  showLegend,
  showOptimizationChanges,
  settingsButton,
}: ExplorerFooterProps) {
  return (
    <footer className="compiler-explorer__footer" onClick={(event) => event.stopPropagation()}>
      {showLegend && <HighlightLegend showOptimizationChanges={showOptimizationChanges} />}
      {settingsButton}
    </footer>
  );
}
