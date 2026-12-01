import type { FragmentId } from "../model/fragment/FragmentId";
import type { TraversalResult } from "../model/navigation/TraversalResult";
import type { TraversalState } from "../model/navigation/TraversalState";
import type { RelationId } from "../model/relation/RelationId";
import type { RepresentationId } from "../model/representation/RepresentationId";
import type { GraphIndices } from "./GraphIndices";
import {
  findDescendantsWithOutgoingTransformations,
  findIncomingTransformingRelations,
  findAncestorsForContext,
  findOutgoingTransformingRelations,
  findTransformingRelations,
  getOppositeFragmentIds,
  type FragmentTransformationRelations,
} from "./GraphNavigation";

interface FragmentTransformationMatch extends FragmentTransformationRelations {
  readonly isContextual: boolean;
}

interface RepresentationVisit {
  readonly representationId: RepresentationId;
  readonly distance: number;
  readonly fragmentIds: ReadonlySet<FragmentId>;
  readonly relationIds: ReadonlySet<RelationId>;
  readonly isContextual: boolean;
}

interface RepresentationMatches {
  readonly fragmentIds: Set<FragmentId>;
  readonly relationIds: Set<RelationId>;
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
  const traversalResult: TraversalState = {
    fragments: new Set(),
    contextualFragments: new Set(),
    relations: new Set(),
  };
  const startingRepresentationId: RepresentationId | undefined =
    graphIndices.representationByFragmentId.get(startingFragmentId)?.id;
  // A missing fragment cannot contribute a selection or a route to another representation.
  if (startingRepresentationId === undefined) {
    return traversalResult;
  }

  const visitedRepresentationIds = new Set<RepresentationId>();
  const directVisits: RepresentationVisit[] = [
    {
      representationId: startingRepresentationId,
      distance: 0,
      fragmentIds: new Set([startingFragmentId]),
      relationIds: new Set(),
      isContextual: false,
    },
  ];
  const contextualVisitsByDistance: RepresentationVisit[][] = [];

  // Both loops include visits appended while expanding a representation.
  for (const directVisit of directVisits) {
    expandRepresentation(directVisit);
  }
  for (const visitsAtDistance of contextualVisitsByDistance) {
    // A long direct prefix can leave gaps before the first contextual visit.
    visitsAtDistance?.forEach(expandRepresentation);
  }

  return traversalResult;

  function expandRepresentation(representationVisit: RepresentationVisit): void {
    // A preferred route may have reached this destination while its context route was waiting.
    if (visitedRepresentationIds.has(representationVisit.representationId)) {
      return;
    }

    visitedRepresentationIds.add(representationVisit.representationId);
    for (const relationId of representationVisit.relationIds) {
      traversalResult.relations.add(relationId);
    }
    const matchesByRepresentation = visitRepresentation(
      representationVisit,
      graphIndices,
      visitedRepresentationIds,
      traversalResult,
    );

    // Sort IDs so equally short routes choose the same path regardless of relation order.
    for (const representationId of [...matchesByRepresentation.keys()].sort()) {
      const representationMatches = matchesByRepresentation.get(representationId)!;
      const distance = representationVisit.distance + 1;
      const nextVisit = { ...representationMatches, representationId, distance };
      // Context can begin after any number of direct steps, so keep the full distance from the start.
      if (nextVisit.isContextual) {
        const visitsAtDistance = (contextualVisitsByDistance[distance] ??= []);
        visitsAtDistance.push(nextVisit);
      } else {
        directVisits.push(nextVisit);
      }
    }
  }
}

/** Adds the current representation's fragments to the result and finds matches for the next visits. */
function visitRepresentation(
  representationVisit: RepresentationVisit,
  graphIndices: GraphIndices,
  visitedRepresentationIds: ReadonlySet<RepresentationId>,
  traversalResult: TraversalState,
): Map<RepresentationId, RepresentationMatches> {
  const matchesByRepresentation = new Map<RepresentationId, RepresentationMatches>();
  for (const fragmentId of representationVisit.fragmentIds) {
    const transformationMatches = resolveFragmentTransformations(
      fragmentId,
      graphIndices,
      visitedRepresentationIds,
    );
    for (const transformationMatch of transformationMatches) {
      const isContextual = representationVisit.isContextual || transformationMatch.isContextual;
      addFragmentToTraversalResult(traversalResult, transformationMatch.fragmentId, isContextual);
      collectMatchesFromTransformations(
        transformationMatch,
        isContextual,
        graphIndices,
        visitedRepresentationIds,
        matchesByRepresentation,
      );
    }
  }
  return matchesByRepresentation;
}

/** Groups related fragment IDs and transformation relation IDs by destination representation. */
function collectMatchesFromTransformations(
  fragmentTransformations: FragmentTransformationRelations,
  isContextual: boolean,
  graphIndices: GraphIndices,
  visitedRepresentationIds: ReadonlySet<RepresentationId>,
  matchesByRepresentation: Map<RepresentationId, RepresentationMatches>,
): void {
  for (const relation of fragmentTransformations.relations) {
    const relatedFragmentIds = getOppositeFragmentIds(fragmentTransformations.fragmentId, relation);
    for (const relatedFragmentId of relatedFragmentIds) {
      const destinationRepresentationId =
        graphIndices.representationByFragmentId.get(relatedFragmentId)!.id;
      addNextRepresentationMatch(
        matchesByRepresentation,
        visitedRepresentationIds,
        destinationRepresentationId,
        relatedFragmentId,
        relation.id,
        isContextual,
      );
    }
  }
}

/** Keeps context for a destination only until the first direct match is found. */
function addNextRepresentationMatch(
  matchesByRepresentation: Map<RepresentationId, RepresentationMatches>,
  visitedRepresentationIds: ReadonlySet<RepresentationId>,
  destinationRepresentationId: RepresentationId,
  fragmentId: FragmentId,
  relationId: RelationId,
  isContextual: boolean,
): void {
  // Returning to a discovered representation could add siblings to its selection.
  if (visitedRepresentationIds.has(destinationRepresentationId)) {
    return;
  }

  let destinationMatches = matchesByRepresentation.get(destinationRepresentationId);
  // A direct match covers this destination for the whole selection.
  if (destinationMatches && !destinationMatches.isContextual && isContextual) {
    return;
  }

  // The first direct match replaces all context and its relations for this destination.
  if (!destinationMatches || destinationMatches.isContextual !== isContextual) {
    destinationMatches = { fragmentIds: new Set(), relationIds: new Set(), isContextual };
    matchesByRepresentation.set(destinationRepresentationId, destinationMatches);
  }

  destinationMatches.fragmentIds.add(fragmentId);
  destinationMatches.relationIds.add(relationId);
}

/** Finds the fragment's own transformations and any additional matches from its containment tree. */
function resolveFragmentTransformations(
  fragmentId: FragmentId,
  graphIndices: GraphIndices,
  visitedRepresentationIds: ReadonlySet<RepresentationId>,
): readonly FragmentTransformationMatch[] {
  const relations = findTransformingRelations(fragmentId, graphIndices);
  const fragmentMatch: FragmentTransformationMatch = { fragmentId, relations, isContextual: false };
  const transformationMatches: FragmentTransformationMatch[] = [fragmentMatch];
  const { inputRepresentationIds, outputRepresentationIds } = findInputAndOutputRepresentationIds(
    fragmentMatch,
    graphIndices,
  );

  // A group can have an input of its own while its children produce all of its output.
  const descendantsWithTransformations =
    outputRepresentationIds.size === 0
      ? findDescendantsWithOutgoingTransformations(fragmentId, graphIndices)
      : [];
  for (const descendantTransformations of descendantsWithTransformations) {
    transformationMatches.push({ ...descendantTransformations, isContextual: false });
  }

  // Outputs from descendants take precedence over a broader output from an ancestor.
  if (descendantsWithTransformations.length === 0) {
    const outputAncestors = findAncestorsForContext(
      fragmentId,
      graphIndices,
      findOutgoingTransformingRelations,
      outputRepresentationIds,
      visitedRepresentationIds,
    );
    for (const outputAncestor of outputAncestors) {
      transformationMatches.push({ ...outputAncestor, isContextual: true });
    }
  }

  const inputAncestors = findAncestorsForContext(
    fragmentId,
    graphIndices,
    findIncomingTransformingRelations,
    inputRepresentationIds,
    visitedRepresentationIds,
  );
  for (const inputAncestor of inputAncestors) {
    transformationMatches.push({ ...inputAncestor, isContextual: true });
  }

  return transformationMatches;
}

function findInputAndOutputRepresentationIds(
  fragmentTransformations: FragmentTransformationRelations,
  graphIndices: GraphIndices,
): {
  readonly inputRepresentationIds: ReadonlySet<RepresentationId>;
  readonly outputRepresentationIds: ReadonlySet<RepresentationId>;
} {
  const inputRepresentationIds = new Set<RepresentationId>();
  const outputRepresentationIds = new Set<RepresentationId>();
  for (const relation of fragmentTransformations.relations) {
    const representationIds = relation.sources.has(fragmentTransformations.fragmentId)
      ? outputRepresentationIds
      : inputRepresentationIds;
    const relatedFragmentIds = getOppositeFragmentIds(fragmentTransformations.fragmentId, relation);
    for (const relatedFragmentId of relatedFragmentIds) {
      representationIds.add(graphIndices.representationByFragmentId.get(relatedFragmentId)!.id);
    }
  }

  return { inputRepresentationIds, outputRepresentationIds };
}

/** Adds a fragment as a direct or contextual match, giving direct matches precedence. */
function addFragmentToTraversalResult(
  traversalResult: TraversalState,
  fragmentId: FragmentId,
  isContextual: boolean,
): void {
  // A direct match must not be weakened by another route that reaches the same fragment as context.
  if (traversalResult.fragments.has(fragmentId)) {
    return;
  }

  // Keep surrounding code separate so the viewers can distinguish it from direct matches.
  if (isContextual) {
    traversalResult.contextualFragments.add(fragmentId);
  } else {
    traversalResult.contextualFragments.delete(fragmentId);
    traversalResult.fragments.add(fragmentId);
  }
}
