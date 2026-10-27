import "./TreeIndentation.css";

interface TreeIndentationProps {
  readonly depth: number;
}

/** Nesting guides keep flattened AST rows readable as a tree. */
export function TreeIndentation({ depth }: TreeIndentationProps) {
  // Root rows need a small spacer because they have no parent guide.
  if (depth === 0) {
    return <span className="representation-tree__indent-spacer" />;
  }
  return (
    <>
      {Array.from({ length: depth }, (_, guideIndex) => (
        <span key={guideIndex} className="representation-tree__indent-guide" aria-hidden="true" />
      ))}
    </>
  );
}
