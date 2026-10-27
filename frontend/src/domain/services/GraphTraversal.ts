import type { FragmentId } from "../model/fragment/FragmentId";
import { TraversalDirection } from "../model/navigation/TraversalDirection";
import type { TraversalResult } from "../model/navigation/TraversalResult";
import type { Relation } from "../model/relation/Relation";
import type { RelationId } from "../model/relation/RelationId";
import type { GraphIndices } from "./GraphIndices";
import {
  findIncomingTransformingRelations,
  findOutgoingTransformingRelations,
  findParentFragmentId,
  findDirectionalTransformingRelations,
} from "./GraphNavigation";
import type { TraversalState } from "../model/navigation/TraversalState.ts";

/**
 * Follows transformations without parent fallback. A block continues forward through
 * its mapped children when the block itself has no outgoing transformation.
 */
export function traverseDirectTransformations(
  fragmentId: FragmentId,
  direction: TraversalDirection,
  indices: GraphIndices,
): TraversalResult {
  const state = createTraversalState();
  const pending = [fragmentId];

  while (pending.length > 0) {
    const id = pending.pop()!;
    if (state.fragments.has(id) || !indices.fragmentById.has(id)) {
      continue;
    }
    state.fragments.add(id);
    enqueueDirectTransformationTargets(id, direction, indices, state, pending);
  }

  return {
    fragments: state.fragments,
    contextualFragments: state.contextualFragments,
    relations: state.relations,
  };
}

function enqueueDirectTransformationTargets(
  id: FragmentId,
  direction: TraversalDirection,
  indices: GraphIndices,
  state: TraversalState,
  pending: FragmentId[],
): void {
  const relations = findDirectionalTransformingRelations(id, direction, indices);
  // A complete block includes its instructions' outputs, but a child never inherits a direct source.
  if (direction === TraversalDirection.FORWARD && relations.length === 0) {
    enqueueUnvisitedFragments(findForwardMappedDescendants(id, indices), state.fragments, pending);
  }
  for (const relation of relations) {
    if (relation.sources.size === 0 || relation.targets.size === 0) {
      continue;
    }
    state.relations.add(relation.id);
    const targets = direction === TraversalDirection.FORWARD ? relation.targets : relation.sources;
    enqueueUnvisitedFragments(targets, state.fragments, pending);
  }
}

function enqueueUnvisitedFragments(
  fragmentIds: Iterable<FragmentId>,
  visited: ReadonlySet<FragmentId>,
  pending: FragmentId[],
): void {
  for (const id of fragmentIds) {
    if (!visited.has(id)) {
      pending.push(id);
    }
  }
}

/**
 * Traverses transformation relations forward through the compiler pipeline.
 */
export function traverseForward(fragmentId: FragmentId, indices: GraphIndices): TraversalResult {
  const state: TraversalState = createTraversalState();

  visitForward(fragmentId, indices, state, false);

  return {
    fragments: state.fragments,
    contextualFragments: state.contextualFragments,
    relations: state.relations,
  };
}

/**
 * Traverses transformation relations backward through the compiler pipeline.
 */
export function traverseBackward(fragmentId: FragmentId, indices: GraphIndices): TraversalResult {
  const state: TraversalState = createTraversalState();

  visitBackward(fragmentId, indices, state, false);

  return {
    fragments: state.fragments,
    contextualFragments: state.contextualFragments,
    relations: state.relations,
  };
}

/**
 * Recursively visits forward transformations, preserving contextual paths.
 */
function visitForward(
  fragmentId: FragmentId,
  indices: GraphIndices,
  state: TraversalState,
  isContextual: boolean,
): void {
  // Skips previously processed paths, except when a contextual fragment is reached directly.
  if (!registerVisitedFragment(fragmentId, state, isContextual)) {
    return;
  }

  const outgoingRelations: readonly Relation[] = findOutgoingTransformingRelations(
    fragmentId,
    indices,
  );

  // Without a whole-fragment mapping, check its parts before falling back to surrounding context.
  if (outgoingRelations.length === 0) {
    continueForwardFromUnmappedFragment(fragmentId, indices, state, isContextual);
    return;
  }

  for (const relation of outgoingRelations) {
    state.relations.add(relation.id);

    for (const targetId of relation.targets) {
      visitForward(targetId, indices, state, isContextual);
    }
  }
}

/** A block continues through mapped children. Only a move to a parent becomes contextual. */
function continueForwardFromUnmappedFragment(
  fragmentId: FragmentId,
  indices: GraphIndices,
  state: TraversalState,
  isContextual: boolean,
): void {
  const mappedDescendants = findForwardMappedDescendants(fragmentId, indices);
  // A whole Hack block includes the binary outputs of its individual instructions.
  if (mappedDescendants.length > 0) {
    for (const descendantId of mappedDescendants) {
      visitForward(descendantId, indices, state, isContextual);
    }
    return;
  }
  const parentId = findNearestTransformingParent(fragmentId, indices, TraversalDirection.FORWARD);
  // An unmapped part can only show its surrounding mapping as context.
  if (parentId !== undefined) {
    visitForward(parentId, indices, state, true);
  }
}

/** Uses the nearest mapped children only when a whole fragment has no forward mapping. */
function findForwardMappedDescendants(
  fragmentId: FragmentId,
  indices: GraphIndices,
): readonly FragmentId[] {
  const pendingDescendants: FragmentId[] = [
    ...(indices.childrenByFragmentId.get(fragmentId) ?? []),
  ];
  const mappedDescendants: FragmentId[] = [];
  while (pendingDescendants.length > 0) {
    const descendantId = pendingDescendants.pop()!;
    // A mapped child owns this branch. Do not also follow narrower children of that mapping.
    if (findOutgoingTransformingRelations(descendantId, indices).length > 0) {
      mappedDescendants.push(descendantId);
      continue;
    }
    pendingDescendants.push(...(indices.childrenByFragmentId.get(descendantId) ?? []));
  }
  return mappedDescendants;
}

/**
 * Recursively visits backward transformations, preserving contextual paths.
 */
function visitBackward(
  fragmentId: FragmentId,
  indices: GraphIndices,
  state: TraversalState,
  isContextual: boolean,
): void {
  // Skips previously processed paths, except when a contextual fragment is reached directly.
  if (!registerVisitedFragment(fragmentId, state, isContextual)) {
    return;
  }

  const incomingRelations: readonly Relation[] = findIncomingTransformingRelations(
    fragmentId,
    indices,
  );

  if (incomingRelations.length === 0) {
    const parentId: FragmentId | undefined = findNearestTransformingParent(
      fragmentId,
      indices,
      TraversalDirection.BACKWARD,
    );

    if (parentId !== undefined) {
      visitBackward(parentId, indices, state, true);
    }

    return;
  }

  for (const relation of incomingRelations) {
    state.relations.add(relation.id);

    for (const sourceId of relation.sources) {
      visitBackward(sourceId, indices, state, isContextual);
    }
  }
}

/**
 * Finds the nearest parent with a transformation in the specified direction.
 */
function findNearestTransformingParent(
  fragmentId: FragmentId,
  indices: GraphIndices,
  direction: TraversalDirection,
): FragmentId | undefined {
  let parentId: FragmentId | undefined = findParentFragmentId(fragmentId, indices);

  while (parentId !== undefined) {
    const transformingRelations: readonly Relation[] =
      direction === TraversalDirection.FORWARD
        ? findOutgoingTransformingRelations(parentId, indices)
        : findIncomingTransformingRelations(parentId, indices);

    if (transformingRelations.length > 0) {
      return parentId;
    }

    parentId = findParentFragmentId(parentId, indices);
  }

  return undefined;
}

/**
 * Registers a fragment while keeping direct and contextual results separate.
 */
function registerVisitedFragment(
  fragmentId: FragmentId,
  state: TraversalState,
  isContextual: boolean,
): boolean {
  if (state.fragments.has(fragmentId)) {
    return false;
  }

  if (isContextual) {
    if (state.contextualFragments.has(fragmentId)) {
      return false;
    }

    state.contextualFragments.add(fragmentId);
    return true;
  }

  state.contextualFragments.delete(fragmentId);
  state.fragments.add(fragmentId);

  return true;
}

/**
 * Creates the mutable state used during traversal.
 */
function createTraversalState(): TraversalState {
  return {
    fragments: new Set<FragmentId>(),
    contextualFragments: new Set<FragmentId>(),
    relations: new Set<RelationId>(),
  };
}
