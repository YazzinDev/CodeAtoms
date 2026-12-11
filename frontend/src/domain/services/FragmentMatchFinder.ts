import type { FragmentId } from "../model/fragment/FragmentId";
import type { Relation } from "../model/relation/Relation";
import type { RepresentationId } from "../model/representation/RepresentationId";
import type { GraphIndices } from "./GraphIndices";
import {
  findChildFragmentIds,
  findIncomingTransformingRelations,
  findOutgoingTransformingRelations,
  findParentFragmentId,
  findTransformationTargets,
} from "./GraphNavigation";

/** A local fragment, its transformation targets and the kind of match within this representation. */
export interface FragmentMatch {
  readonly fragmentId: FragmentId;
  readonly targetFragmentIds: ReadonlySet<FragmentId>;
  readonly isContextual: boolean;
}

/** Finds matches for the entire visit, including local fragments without transformation targets. */
export function findFragmentMatches(
  fragmentIds: ReadonlySet<FragmentId>,
  graphIndices: GraphIndices,
  visitedRepresentationIds: ReadonlySet<RepresentationId>,
): FragmentMatch[] {
  const matches: FragmentMatch[] = [];
  for (const fragmentId of fragmentIds) {
    const inputs = findTransformationTargets(
      fragmentId,
      graphIndices,
      findIncomingTransformingRelations,
      visitedRepresentationIds,
    );
    const outputs = findTransformationTargets(
      fragmentId,
      graphIndices,
      findOutgoingTransformingRelations,
      visitedRepresentationIds,
    );

    // Keep the selected fragment even when no transformation leads to another representation.
    matches.push({
      fragmentId,
      targetFragmentIds: new Set([...inputs.targetFragmentIds, ...outputs.targetFragmentIds]),
      isContextual: false,
    });

    const ownOutputs = new Set([...visitedRepresentationIds, ...outputs.targetRepresentationIds]);
    const coveredOutputs = findDescendantMatches(fragmentId, graphIndices, ownOutputs, matches);
    findAncestorMatches(
      fragmentId,
      graphIndices,
      findOutgoingTransformingRelations,
      coveredOutputs,
      matches,
    );

    const coveredInputs = new Set([...visitedRepresentationIds, ...inputs.targetRepresentationIds]);
    findAncestorMatches(
      fragmentId,
      graphIndices,
      findIncomingTransformingRelations,
      coveredInputs,
      matches,
    );
  }
  return matches;
}

/** Each containment branch supplies its nearest output for each destination. */
function findDescendantMatches(
  fragmentId: FragmentId,
  graphIndices: GraphIndices,
  excludedRepresentationIds: ReadonlySet<RepresentationId>,
  matches: FragmentMatch[],
): Set<RepresentationId> {
  const coveredOutputs = new Set(excludedRepresentationIds);
  const pending = findChildFragmentIds(fragmentId, graphIndices).map((childId) => ({
    fragmentId: childId,
    excludedRepresentationIds,
  }));

  while (pending.length > 0) {
    const visit = pending.pop()!;
    const targets = findTransformationTargets(
      visit.fragmentId,
      graphIndices,
      findOutgoingTransformingRelations,
      visit.excludedRepresentationIds,
    );
    let branchExclusions = visit.excludedRepresentationIds;

    // Descendants inherit these exclusions. Sibling branches can still reach the same destination.
    if (targets.targetFragmentIds.size > 0) {
      matches.push({
        fragmentId: visit.fragmentId,
        targetFragmentIds: targets.targetFragmentIds,
        isContextual: false,
      });
      targets.targetRepresentationIds.forEach((id) => coveredOutputs.add(id));
      branchExclusions = new Set([...branchExclusions, ...targets.targetRepresentationIds]);
    }

    for (const childId of findChildFragmentIds(visit.fragmentId, graphIndices)) {
      pending.push({ fragmentId: childId, excludedRepresentationIds: branchExclusions });
    }
  }
  return coveredOutputs;
}

/** Keeps all targets of the nearest eligible ancestor for each representation in one direction. */
function findAncestorMatches(
  fragmentId: FragmentId,
  graphIndices: GraphIndices,
  findRelations: (fragmentId: FragmentId, graphIndices: GraphIndices) => readonly Relation[],
  coveredRepresentations: Set<RepresentationId>,
  matches: FragmentMatch[],
): void {
  let parentId = findParentFragmentId(fragmentId, graphIndices);
  while (parentId !== undefined) {
    const targets = findTransformationTargets(
      parentId,
      graphIndices,
      findRelations,
      coveredRepresentations,
    );

    // Only an ancestor supplying a new destination contributes local context.
    if (targets.targetFragmentIds.size > 0) {
      matches.push({
        fragmentId: parentId,
        targetFragmentIds: targets.targetFragmentIds,
        isContextual: true,
      });
      targets.targetRepresentationIds.forEach((id) => coveredRepresentations.add(id));
    }

    parentId = findParentFragmentId(parentId, graphIndices);
  }
}
