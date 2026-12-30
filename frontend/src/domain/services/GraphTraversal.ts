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

interface VisitQueue {
  readonly directVisits: RepresentationVisit[];
  readonly contextualVisitsByDistance: RepresentationVisit[][];
  readonly visitedRepresentationIds: Set<RepresentationId>;
}

interface TargetFragments {
  readonly directTargetIds: ReadonlySet<FragmentId>;
  readonly contextualTargetIds: ReadonlySet<FragmentId>;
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

  const queue: VisitQueue = {
    directVisits: [
      {
        representationId: startingRepresentationId,
        fragmentIds: new Set([startingFragmentId]),
        isContextual: false,
        distance: 0,
      },
    ],
    contextualVisitsByDistance: [],
    visitedRepresentationIds: new Set(),
  };

  for (const visit of visitsInPriorityOrder(queue)) {
    // Another route may have reached this representation while the visit was waiting.
    if (queue.visitedRepresentationIds.has(visit.representationId)) {
      continue;
    }
    queue.visitedRepresentationIds.add(visit.representationId);

    const matches = findFragmentMatches(
      visit.fragmentIds,
      graphIndices,
      queue.visitedRepresentationIds,
    );
    const targets = collectTargetFragmentIds(matches, visit.isContextual, traversalResult);
    enqueueDestinations(targets, graphIndices, visit.distance + 1, queue);
  }

  return traversalResult;
}

/** Queues one visit per destination, preferring direct matches over contextual matches. */
function enqueueDestinations(
  targets: TargetFragments,
  graphIndices: GraphIndices,
  distance: number,
  queue: VisitQueue,
): void {
  const direct = groupByRepresentation(targets.directTargetIds, graphIndices);
  const contextual = groupByRepresentation(targets.contextualTargetIds, graphIndices);
  const destinationIds = new Set([...direct.keys(), ...contextual.keys()]);

  // Sort destinations so equally short routes have a stable insertion order.
  for (const representationId of [...destinationIds].sort()) {
    // A return path could add siblings to an already selected representation.
    if (queue.visitedRepresentationIds.has(representationId)) {
      continue;
    }

    const directTargets = direct.get(representationId);
    // Every destination without a direct match belongs to the contextual group.
    if (directTargets) {
      queue.directVisits.push({
        representationId,
        fragmentIds: directTargets,
        isContextual: false,
        distance,
      });
    } else {
      const visitsAtDistance = (queue.contextualVisitsByDistance[distance] ??= []);
      visitsAtDistance.push({
        representationId,
        fragmentIds: contextual.get(representationId)!,
        isContextual: true,
        distance,
      });
    }
  }
}

/** Visits queued during traversal are included in insertion order within each priority. */
function* visitsInPriorityOrder(queue: VisitQueue): Generator<RepresentationVisit> {
  yield* queue.directVisits;
  // Contextual visits can only enqueue more context, always at the next distance.
  for (const visitsAtDistance of queue.contextualVisitsByDistance) {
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
): TargetFragments {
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
