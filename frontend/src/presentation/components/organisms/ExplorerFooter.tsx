import { HighlightLegend } from "../molecules/HighlightLegend";
import { KeyboardControls } from "../molecules/KeyboardControls";
import "./ExplorerFooter.css";

interface ExplorerFooterProps {
  readonly showOptimizationChanges: boolean;
}

/** Shows the highlight legend and keyboard controls. */
export function ExplorerFooter({ showOptimizationChanges }: ExplorerFooterProps) {
  return (
    <footer className="compiler-explorer__footer" onClick={(event) => event.stopPropagation()}>
      <HighlightLegend showOptimizationChanges={showOptimizationChanges} />
      <KeyboardControls />
    </footer>
  );
}
