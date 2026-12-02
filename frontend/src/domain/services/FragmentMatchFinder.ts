import type { FragmentId } from "../model/fragment/FragmentId";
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
    // Include the current fragment even when it has no transformation targets.
    // Here, "direct" means we took no additional step to reach this fragment
    // from the current fragment group. The group itself may have been reached
    // through context. In that case, GraphTraversal records this match as contextual.
    const ownTransformations = {
      fragmentId,
      relations: findTransformingRelations(fragmentId, graphIndices),
    };
    addMatches([ownTransformations], "direct");
    const { inputRepresentationIds, outputRepresentationIds } = findInputAndOutputRepresentationIds(
      ownTransformations,
      graphIndices,
    );

    // Children can supply the output of a fragment that has no outgoing transformation of its own.
    let descendantsWithOutput: readonly FragmentTransformationRelations[] = [];
    if (outputRepresentationIds.size === 0) {
      descendantsWithOutput = findDescendantsWithOutgoingTransformations(fragmentId, graphIndices);
      addMatches(descendantsWithOutput, "direct");
    }

    // Output from descendants takes priority over broader context from ancestors.
    if (descendantsWithOutput.length === 0) {
      const outputAncestors = findAncestorsForContext(
        fragmentId,
        graphIndices,
        findOutgoingTransformingRelations,
        outputRepresentationIds,
        visitedRepresentationIds,
      );
      addMatches(outputAncestors, "contextual");
    }

    // Input context is searched independently of where the fragment's output was found.
    const inputAncestors = findAncestorsForContext(
      fragmentId,
      graphIndices,
      findIncomingTransformingRelations,
      inputRepresentationIds,
      visitedRepresentationIds,
    );
    addMatches(inputAncestors, "contextual");
  }
  return matches;

  function addMatches(
    transformations: readonly FragmentTransformationRelations[],
    matchType: "direct" | "contextual",
  ): void {
    for (const { fragmentId, relations } of transformations) {
      const targetFragmentIds = new Set<FragmentId>();
      for (const relation of relations) {
        getOppositeFragmentIds(fragmentId, relation).forEach((targetId) =>
          targetFragmentIds.add(targetId),
        );
      }
      matches.push({ fragmentId, targetFragmentIds, isContextual: matchType === "contextual" });
    }
  }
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
