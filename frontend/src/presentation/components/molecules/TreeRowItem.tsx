import type { MouseEvent } from "react";
import type { FragmentId } from "../../../domain/model/fragment/FragmentId";
import type { FragmentType } from "../../../domain/model/fragment/FragmentType";
import type { ProjectedTreeNode } from "../../../application/services/TreeRowProjectionService";
import { AstNodeIcon } from "../atoms/AstNodeIcon";
import { TreeIndentation } from "../atoms/TreeIndentation";
import "./TreeRowItem.css";

interface TreeRowItemProps {
  readonly projectedRow: ProjectedTreeNode;
  readonly virtualRowStart: number;
  readonly isFocused: boolean;
  readonly labelClassName: string;
  readonly fragmentType?: FragmentType;
  readonly onFragmentClick?: (targetFragmentId: FragmentId) => void;
  readonly onFragmentHover?: (targetFragmentId: FragmentId | null) => void;
  readonly onFocusFragment: (targetFragmentId: FragmentId) => void;
}

/** A row combines its nesting guides, icon and label while the viewer owns scrolling. */
export function TreeRowItem(props: TreeRowItemProps) {
  const projectedRow: ProjectedTreeNode = props.projectedRow;
  const targetFragmentId: FragmentId = projectedRow.node.fragmentId;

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

  let rowContainerClassName = "representation-tree__row";
  // Keyboard focus needs its own background even without a selected fragment.
  if (props.isFocused) {
    rowContainerClassName += " representation-tree__row--focused";
  }

  return (
    <div
      className={rowContainerClassName}
      role="treeitem"
      aria-level={projectedRow.depth + 1}
      onClick={handleFragmentClick}
      onMouseEnter={handleFragmentHoverStart}
      onMouseLeave={handleFragmentHoverEnd}
      /* Position this row without changing the layout of other virtual rows. */
      style={{
        transform: `translateY(${props.virtualRowStart}px)`,
      }}
    >
      <TreeIndentation depth={projectedRow.depth} />

      <AstNodeIcon fragmentType={props.fragmentType} />

      <span className={props.labelClassName} onClick={handleFragmentClick}>
        {projectedRow.node.label}
      </span>
    </div>
  );
}
