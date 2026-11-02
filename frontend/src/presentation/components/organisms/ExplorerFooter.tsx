import { HighlightLegend } from "../molecules/HighlightLegend";
import "./ExplorerFooter.css";

interface ExplorerFooterProps {
  readonly showOptimizationChanges: boolean;
}

/** Explains the highlights available in the active view. */
export function ExplorerFooter({ showOptimizationChanges }: ExplorerFooterProps) {
  return (
    <footer className="compiler-explorer__footer">
      <HighlightLegend showOptimizationChanges={showOptimizationChanges} />
    </footer>
  );
}
