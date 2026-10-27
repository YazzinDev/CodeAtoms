import "./FragmentStatus.css";
import type { FragmentId } from "../../../domain/model/fragment/FragmentId";
import type { FragmentType } from "../../../domain/model/fragment/FragmentType";
import type { Stage } from "../../../domain/model/representation/Stage";

interface FragmentStatusProps {
  readonly fragmentId: FragmentId;
  readonly fragmentType?: FragmentType;
  readonly stage?: Stage;
  readonly preview?: boolean;
}

/** Selection and hover share one status layout so their IDs and badges remain consistent. */
export function FragmentStatus({
  fragmentId,
  fragmentType,
  stage,
  preview = false,
}: FragmentStatusProps) {
  return (
    <div
      className={preview ? "compiler-explorer__preview-info" : "compiler-explorer__selection-info"}
    >
      <span className="compiler-explorer__status-label">{preview ? "Hovering:" : "Selected:"}</span>
      <code className="compiler-explorer__status-code">{fragmentId}</code>
      {fragmentType && (
        <span
          className={`compiler-explorer__status-badge compiler-explorer__status-badge--${preview ? "preview" : "type"}`}
        >
          {fragmentType}
        </span>
      )}
      {stage && (
        <span className="compiler-explorer__status-badge compiler-explorer__status-badge--stage">
          {stage}
        </span>
      )}
    </div>
  );
}
