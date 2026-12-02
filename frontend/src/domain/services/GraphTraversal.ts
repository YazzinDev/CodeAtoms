import type { FragmentId } from "../model/fragment/FragmentId";
import type { TraversalResult } from "../model/navigation/TraversalResult";
import type { RepresentationId } from "../model/representation/RepresentationId";
import { findFragmentMatches, type FragmentMatch } from "./FragmentMatchFinder";
import type { GraphIndices } from "./GraphIndices";

/** Mutable fragment sets shared while the traversal builds its read-only result. */
interface TraversalState {
  readonly fragments: Set<FragmentId>;
  readonly contextualFragments: Set<FragmentId>;
}

interface RepresentationVisit {
  readonly representationId: RepresentationId;
  readonly distance: number;
  readonly fragmentIds: ReadonlySet<FragmentId>;
  readonly isContextual: boolean;
}

/**
 * Finds related fragments for selection and preview. Direct routes take priority over context routes.
 * Within each group, the shortest route determines which fragments represent a destination.
 */
export function traverseRepresentationsBreadthFirst(
  startingFragmentId: FragmentId,
  graphIndices: GraphIndices,
): TraversalResult {
  const traversalResult: TraversalState = { fragments: new Set(), contextualFragments: new Set() };
  const startingRepresentationId =
    graphIndices.representationByFragmentId.get(startingFragmentId)?.id;

  // A missing fragment cannot contribute a selection or a route to another representation.
  if (startingRepresentationId === undefined) {
    return traversalResult;
  }

  const visitedRepresentationIds = new Set<RepresentationId>();
  const directVisits: RepresentationVisit[] = [
    {
      representationId: startingRepresentationId,
      fragmentIds: new Set([startingFragmentId]),
      isContextual: false,
      distance: 0,
    },
  ];
  const contextualVisitsByDistance: RepresentationVisit[][] = [];

  for (const visit of visitsInPriorityOrder(directVisits, contextualVisitsByDistance)) {
    // Another route may have reached this representation while the visit was waiting.
    if (visitedRepresentationIds.has(visit.representationId)) {
      continue;
    }
    visitedRepresentationIds.add(visit.representationId);

    const matches = findFragmentMatches(visit.fragmentIds, graphIndices, visitedRepresentationIds);
    const { directTargetIds, contextualTargetIds } = collectTargetFragmentIds(
      matches,
      visit.isContextual,
      traversalResult,
    );

    const directTargetsByRepresentation = groupByRepresentation(directTargetIds, graphIndices);
    const contextualTargetsByRepresentation = groupByRepresentation(
      contextualTargetIds,
      graphIndices,
    );
    const targetRepresentationIds = new Set([
      ...directTargetsByRepresentation.keys(),
      ...contextualTargetsByRepresentation.keys(),
    ]);
    const distance = visit.distance + 1;

    // Sort destinations so equally short routes have a stable insertion order.
    for (const representationId of [...targetRepresentationIds].sort()) {
      // A return path could add siblings to an already selected representation.
      if (visitedRepresentationIds.has(representationId)) {
        continue;
      }

      const directTargets = directTargetsByRepresentation.get(representationId);
      const contextualTargets = contextualTargetsByRepresentation.get(representationId);
      // Direct targets take priority for this destination.
      if (directTargets?.size) {
        directVisits.push({
          representationId,
          fragmentIds: directTargets,
          isContextual: false,
          distance,
        });
      } else {
        const visitsAtDistance = (contextualVisitsByDistance[distance] ??= []);
        visitsAtDistance.push({
          representationId,
          fragmentIds: contextualTargets!,
          isContextual: true,
          distance,
        });
      }
    }
  }

  return traversalResult;
}

/** Visits queued during traversal are included in insertion order within each priority. */
function* visitsInPriorityOrder(
  directVisits: readonly RepresentationVisit[],
  contextualVisitsByDistance: readonly RepresentationVisit[][],
): Generator<RepresentationVisit> {
  yield* directVisits;
  // Contextual visits can only enqueue more context, always at the next distance.
  for (const visitsAtDistance of contextualVisitsByDistance) {
    if (visitsAtDistance) {
      yield* visitsAtDistance;
    }
  }
}

/** Classifies local fragments for the result and collects their targets for the next visits. */
function collectTargetFragmentIds(
  matches: readonly FragmentMatch[],
  isContextualVisit: boolean,
  traversalResult: TraversalState,
): { directTargetIds: Set<FragmentId>; contextualTargetIds: Set<FragmentId> } {
  const directTargetIds = new Set<FragmentId>();
  const contextualTargetIds = new Set<FragmentId>();
  for (const match of matches) {
    // Context applies to the whole route after its first contextual match.
    if (isContextualVisit || match.isContextual) {
      traversalResult.contextualFragments.add(match.fragmentId);
      match.targetFragmentIds.forEach((targetId) => contextualTargetIds.add(targetId));
    } else {
      traversalResult.fragments.add(match.fragmentId);
      match.targetFragmentIds.forEach((targetId) => directTargetIds.add(targetId));
    }
  }

  // Only fragments matched in this visit can have become both direct and contextual.
  for (const { fragmentId } of matches) {
    if (traversalResult.fragments.has(fragmentId)) {
      traversalResult.contextualFragments.delete(fragmentId);
    }
  }
  return { directTargetIds, contextualTargetIds };
}

function groupByRepresentation(
  fragmentIds: ReadonlySet<FragmentId>,
  graphIndices: GraphIndices,
): Map<RepresentationId, Set<FragmentId>> {
  const groups = new Map<RepresentationId, Set<FragmentId>>();
  for (const fragmentId of fragmentIds) {
    const representationId = graphIndices.representationByFragmentId.get(fragmentId)!.id;
    const group = groups.get(representationId);
    if (group) {
      group.add(fragmentId);
    } else {
      groups.set(representationId, new Set([fragmentId]));
    }
  }
  return groups;
}
