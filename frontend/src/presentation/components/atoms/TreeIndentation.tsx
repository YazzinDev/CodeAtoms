import "./TreeIndentation.css";

interface TreeIndentationProps {
  readonly depth: number;
}

/** A single strip draws all nesting guides, including on deeply indented rows. */
export function TreeIndentation({ depth }: TreeIndentationProps) {
  // Root rows need a small spacer because they have no parent guide.
  if (depth === 0) {
    return <span className="representation-tree__indent-spacer" />;
  }
  return (
    <span
      className="representation-tree__indent-guide"
      style={{ width: `calc(${depth} * var(--tree-indent-width))` }}
      aria-hidden="true"
    />
  );
}
