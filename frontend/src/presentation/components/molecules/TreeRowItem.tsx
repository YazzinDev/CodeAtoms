import type { MouseEvent } from "react";
import type { FragmentId } from "../../../domain/model/fragment/FragmentId";
import type { FragmentType } from "../../../domain/model/fragment/FragmentType";
import type { ProjectedTreeNode } from "../../../application/services/TreeRowProjectionService";
import { AstNodeIcon } from "./AstNodeIcon";
import { TreeIndentation } from "../atoms/TreeIndentation";
import "./TreeRowItem.css";

interface TreeRowItemProps {
  readonly isOtherSourceFile?: boolean;
  readonly projectedTreeRow: ProjectedTreeNode;
  readonly fragmentType?: FragmentType;
  readonly onFragmentClick?: (targetFragmentId: FragmentId) => void;
  readonly onFragmentHover?: (targetFragmentId: FragmentId | null) => void;
  readonly onFocusFragment: (targetFragmentId: FragmentId) => void;
  readonly rowId: string;
  readonly isFocused: boolean;
  readonly isSelected: boolean;
  readonly positionInSet: number;
  readonly setSize: number;
  readonly relationDescription?: string;
}

/** A row combines its nesting guides, icon and label while the viewer owns scrolling. */
export function TreeRowItem(props: TreeRowItemProps) {
  const projectedTreeRow: ProjectedTreeNode = props.projectedTreeRow;
  const targetFragmentId: FragmentId = projectedTreeRow.node.fragmentId;

  const handleFragmentClick = (clickEvent: MouseEvent<HTMLElement>): void => {
    // Prevent document-level click listener from clearing the selection.
    clickEvent.stopPropagation();
    clickEvent.nativeEvent.stopImmediatePropagation();
    props.onFocusFragment(targetFragmentId);
    props.onFragmentClick?.(targetFragmentId);
  };

  const handleFragmentHoverStart = (): void => {
    props.onFragmentHover?.(targetFragmentId);
  };

  const handleFragmentHoverEnd = (): void => {
    props.onFragmentHover?.(null);
  };

  return (
    <div
      id={props.rowId}
      className={`representation-tree__row${props.isFocused ? " representation-tree__row--focused" : ""}`}
      data-other-source-file={props.isOtherSourceFile || undefined}
      role="option"
      aria-label={`${projectedTreeRow.node.label}, depth ${projectedTreeRow.depth + 1}`}
      aria-selected={props.isSelected}
      aria-posinset={props.positionInSet}
      aria-setsize={props.setSize}
      aria-describedby={props.relationDescription ? `${props.rowId}-relation` : undefined}
      onClick={handleFragmentClick}
      onMouseEnter={handleFragmentHoverStart}
      onMouseLeave={handleFragmentHoverEnd}
    >
      <TreeIndentation depth={projectedTreeRow.depth} />

      <AstNodeIcon fragmentType={props.fragmentType} />

      <span className="representation-tree__label" onClick={handleFragmentClick}>
        {projectedTreeRow.node.label}
      </span>
      {props.relationDescription && (
        <span id={`${props.rowId}-relation`} className="ui-accessible-text">
          {props.relationDescription}
        </span>
      )}
    </div>
  );
}
