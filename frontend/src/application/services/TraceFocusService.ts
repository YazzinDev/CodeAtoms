import type { Representation } from "../../domain/model/representation/Representation";
import type { FragmentId } from "../../domain/model/fragment/FragmentId";
import type { GraphIndices } from "../../domain/services/GraphIndices";

/** Forward provenance preserves the caller's code without claiming the called function body. */
export function resolveRepresentationFragments(
  representations: readonly Representation[],
  graphIndices: GraphIndices,
): ReadonlySet<FragmentId> {
  const pendingFragments: FragmentId[] = representations.flatMap((representation) =>
    representation.fragments.map((fragment) => fragment.id),
  );
  const ownedFragments = new Set<FragmentId>();
  while (pendingFragments.length > 0) {
    const candidateFragment = pendingFragments.pop()!;
    // Several paths can reach the same instruction or block.
    if (ownedFragments.has(candidateFragment)) {
      continue;
    }
    ownedFragments.add(candidateFragment);
    for (const relation of graphIndices.outgoingRelations.get(candidateFragment) ?? []) {
      pendingFragments.push(...relation.targets);
    }
  }
  return ownedFragments;
}

/** Containment depth breaks ties between fragments covering exactly the same text. */
export function resolveFragmentDepths(graphIndices: GraphIndices): ReadonlyMap<FragmentId, number> {
  const fragmentDepths = new Map<FragmentId, number>();
  for (const fragmentId of graphIndices.fragmentById.keys()) {
    const ancestorPath: FragmentId[] = [];
    let ancestorId: FragmentId | undefined = fragmentId;
    while (ancestorId !== undefined && !fragmentDepths.has(ancestorId)) {
      ancestorPath.push(ancestorId);
      ancestorId = graphIndices.parentByFragmentId.get(ancestorId);
    }
    let ancestorDepth = ancestorId === undefined ? -1 : fragmentDepths.get(ancestorId)!;
    while (ancestorPath.length > 0) {
      fragmentDepths.set(ancestorPath.pop()!, ++ancestorDepth);
    }
  }
  return fragmentDepths;
}
