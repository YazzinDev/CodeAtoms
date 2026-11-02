import "./HighlightLegend.css";

const HIGHLIGHT_LABELS = [
  { appearance: "direct", label: "Direct Transformation" },
  { appearance: "contextual", label: "Contextual Relation" },
] as const;

const OPTIMIZATION_CHANGE_LABELS = [
  { appearance: "added", label: "Added" },
  { appearance: "removed", label: "Removed" },
] as const;

/** Explains selection highlights and the active view's optimization changes. */
export function HighlightLegend({
  showOptimizationChanges,
}: {
  readonly showOptimizationChanges: boolean;
}) {
  const highlights = showOptimizationChanges
    ? [...HIGHLIGHT_LABELS, ...OPTIMIZATION_CHANGE_LABELS]
    : HIGHLIGHT_LABELS;
  return (
    <div className="compiler-explorer__legend">
      {highlights.map((highlight) => (
        <span key={highlight.appearance} className="compiler-explorer__legend-item">
          <span
            aria-hidden="true"
            className={`compiler-explorer__legend-box compiler-explorer__legend-box--${highlight.appearance}`}
          />
          <span>{highlight.label}</span>
        </span>
      ))}
    </div>
  );
}
