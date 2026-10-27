import "./HighlightLegend.css";
const HIGHLIGHT_LABELS = [
  { appearance: "direct", label: "Direct Transformation" },
  { appearance: "contextual", label: "Contextual Relation" },
  { appearance: "preview", label: "Hover Preview" },
  { appearance: "eliminated", label: "Eliminated (Dead Code)" },
] as const;

/** The same legend explains the colors used by text and tree viewers. */
export function HighlightLegend() {
  return (
    <div className="compiler-explorer__legend">
      {HIGHLIGHT_LABELS.map((highlight) => (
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
