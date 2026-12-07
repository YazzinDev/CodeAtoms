import type { CompilationTrace } from "../model/compilation/CompilationTrace";

/** Removes the Hack and Binary views and relations that touch their fragments. */
export function omitMachineOutput(trace: CompilationTrace): CompilationTrace {
  const removedRepresentations = trace.representations.filter(
    (representation) => representation.id === "HACK" || representation.id === "BINARY",
  );
  if (removedRepresentations.length === 0) {
    return trace;
  }
  const removedFragments = new Set(
    removedRepresentations.flatMap((representation) =>
      representation.fragments.map((fragment) => fragment.id),
    ),
  );
  return {
    ...trace,
    representations: trace.representations.filter(
      (representation) => !removedRepresentations.includes(representation),
    ),
    relations: trace.relations.filter(
      (relation) =>
        ![...relation.sources, ...relation.targets].some((id) => removedFragments.has(id)),
    ),
  };
}
