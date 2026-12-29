import type { CompilationTrace } from "../model/compilation/CompilationTrace";
import type { FragmentId } from "../model/fragment/FragmentId";
import { RelationType } from "../model/relation/RelationType";
import type { Representation } from "../model/representation/Representation";
import type { RepresentationId } from "../model/representation/RepresentationId";
import type { FragmentTextMapping } from "../model/representation/content/FragmentTextMapping";
import type { TextContent } from "../model/representation/content/TextContent";
import type { TextRange } from "../model/representation/content/TextRange";
import type { TreeContent } from "../model/representation/content/TreeContent";
import type { TreeNode } from "../model/representation/content/TreeNode";
import { validateOptimizationSteps } from "./OptimizationStepValidator";

export const ValidationErrorCode = {
  BLANK_DISPLAY_NAME: "BLANK_DISPLAY_NAME",
  INVALID_SOURCES: "INVALID_SOURCES",
  DUPLICATE_REPRESENTATION_ID: "DUPLICATE_REPRESENTATION_ID",
  DUPLICATE_FRAGMENT_ID: "DUPLICATE_FRAGMENT_ID",
  DUPLICATE_RELATION_ID: "DUPLICATE_RELATION_ID",
  INVALID_CONTAINS_SOURCE_COUNT: "INVALID_CONTAINS_SOURCE_COUNT",
  INVALID_CONTAINS_TARGET_COUNT: "INVALID_CONTAINS_TARGET_COUNT",
  MULTIPLE_CONTAINS_PARENTS: "MULTIPLE_CONTAINS_PARENTS",
  CROSS_REPRESENTATION_CONTAINS: "CROSS_REPRESENTATION_CONTAINS",
  CYCLIC_CONTAINMENT_HIERARCHY: "CYCLIC_CONTAINMENT_HIERARCHY",
  EMPTY_RELATION_SOURCES: "EMPTY_RELATION_SOURCES",
  EMPTY_RELATION_TARGETS: "EMPTY_RELATION_TARGETS",
  EMPTY_OPTIMIZATION_RELATION: "EMPTY_OPTIMIZATION_RELATION",
  SELF_TRANSFORMATION: "SELF_TRANSFORMATION",
  UNKNOWN_RELATION_SOURCE: "UNKNOWN_RELATION_SOURCE",
  UNKNOWN_RELATION_TARGET: "UNKNOWN_RELATION_TARGET",
  FRAGMENT_NOT_IN_REPRESENTATION: "FRAGMENT_NOT_IN_REPRESENTATION",
  INVALID_TEXT_RANGE: "INVALID_TEXT_RANGE",
  EMPTY_TEXT_RANGES: "EMPTY_TEXT_RANGES",
  DUPLICATE_TEXT_MAPPING: "DUPLICATE_TEXT_MAPPING",
  MISSING_TEXT_MAPPING: "MISSING_TEXT_MAPPING",
  CHILD_RANGE_OUTSIDE_PARENT: "CHILD_RANGE_OUTSIDE_PARENT",
  INVALID_LINE_NUMBER_MAPPING: "INVALID_LINE_NUMBER_MAPPING",
  TREE_NODE_NOT_IN_FRAGMENTS: "TREE_NODE_NOT_IN_FRAGMENTS",
  MISSING_TREE_NODE: "MISSING_TREE_NODE",
  DUPLICATE_TREE_NODE: "DUPLICATE_TREE_NODE",
  TREE_CONTAINMENT_MISMATCH: "TREE_CONTAINMENT_MISMATCH",
  CYCLIC_TREE_NODE_HIERARCHY: "CYCLIC_TREE_NODE_HIERARCHY",
  INVALID_OPTIMIZATION_STEP: "INVALID_OPTIMIZATION_STEP",
} as const;

export type ValidationErrorCode = (typeof ValidationErrorCode)[keyof typeof ValidationErrorCode];

export interface ValidationError {
  readonly code: ValidationErrorCode;
  readonly message: string;
  readonly entityId?: string;
  readonly representationId?: string;
}

export interface TraceValidationResult {
  readonly isValid: boolean;
  readonly errors: readonly ValidationError[];
}

export class TraceValidationException extends Error {
  readonly errors: readonly ValidationError[];

  constructor(message: string, errors: readonly ValidationError[]) {
    super(message);
    this.name = "TraceValidationException";
    this.errors = errors;
  }
}

const enum DfsVisitState {
  Unvisited = 0,
  Visiting = 1,
  Visited = 2,
}

/**
 * Validates a compilation trace against all formal metamodel integrity rules.
 * Returns a diagnostic result without throwing exceptions.
 */
export function checkCompilationTrace(trace: CompilationTrace): TraceValidationResult {
  const errors: ValidationError[] = [];

  // Identity and uniqueness guarantees
  const traceIds = new Set<string>();
  for (const representation of trace.representations) {
    // Every representation needs a readable title in the explorer.
    if (representation.displayName.trim().length === 0) {
      errors.push({
        code: ValidationErrorCode.BLANK_DISPLAY_NAME,
        message: `Representation '${representation.id}' has a blank display name.`,
        representationId: representation.id,
      });
    }
    // Source names identify tabs and must be nonblank and unique within a representation.
    if (
      representation.sources.some((sourceName) => sourceName.trim().length === 0) ||
      new Set(representation.sources).size !== representation.sources.length
    ) {
      errors.push({
        code: ValidationErrorCode.INVALID_SOURCES,
        message: `Representation '${representation.id}' has blank or duplicate source names.`,
        representationId: representation.id,
      });
    }
    // Enforces global uniqueness of representation identifiers across the compilation trace.
    if (traceIds.has(representation.id)) {
      errors.push({
        code: ValidationErrorCode.DUPLICATE_REPRESENTATION_ID,
        message: `Duplicate representation ID '${representation.id}'.`,
        entityId: representation.id,
      });
    } else {
      traceIds.add(representation.id);
    }
  }

  const representationByFragmentId = new Map<FragmentId, Representation>();
  for (const representation of trace.representations) {
    indexFragments(representation, traceIds, representationByFragmentId, errors);
  }

  for (const relation of trace.relations) {
    // Enforces unique identifiers for every relation in the trace.
    if (traceIds.has(relation.id)) {
      errors.push({
        code: ValidationErrorCode.DUPLICATE_RELATION_ID,
        message: `Relation ID '${relation.id}' is already in use.`,
        entityId: relation.id,
      });
    } else {
      traceIds.add(relation.id);
    }
  }

  // Both text ranges and tree edges must agree with the direct CONTAINS parents.
  const parentByChild = validateContainmentHierarchy(trace, errors);
  for (const representation of trace.representations) {
    const fragmentIds = new Set(representation.fragments.map((fragment) => fragment.id));
    const { content, id } = representation;

    // Dispatches content-specific validation for text documents vs. hierarchical syntax trees.
    if ("text" in content) {
      validateTextContent(content, id, fragmentIds, parentByChild, errors);
    } else {
      validateTreeContent(content, id, fragmentIds, parentByChild, errors);
    }
  }

  // Relation structural rules and referential integrity
  for (const relation of trace.relations) {
    const isOptimization = relation.type === RelationType.OPTIMIZED_TO;
    // An insertion or removal must have fragments on the side where the change occurs.
    if (isOptimization && relation.sources.size === 0 && relation.targets.size === 0) {
      errors.push({
        code: ValidationErrorCode.EMPTY_OPTIMIZATION_RELATION,
        message: `Optimization relation '${relation.id}' has neither source nor target fragments.`,
        entityId: relation.id,
      });
    }

    // Mapping and containment need source fragments.
    if (!isOptimization && relation.sources.size === 0) {
      errors.push({
        code: ValidationErrorCode.EMPTY_RELATION_SOURCES,
        message: `Relation '${relation.id}' has no source fragments.`,
        entityId: relation.id,
      });
    }

    // Validates source and target cardinality specific to containment hierarchies.
    if (relation.type === RelationType.CONTAINS) {
      // Enforces exactly one source parent per containment relation.
      if (relation.sources.size !== 1) {
        errors.push({
          code: ValidationErrorCode.INVALID_CONTAINS_SOURCE_COUNT,
          message: `CONTAINS relation '${relation.id}' must have exactly one source fragment, but has ${relation.sources.size}.`,
          entityId: relation.id,
        });
      }
      // Requires at least one child fragment to be contained.
      if (relation.targets.size < 1) {
        errors.push({
          code: ValidationErrorCode.INVALID_CONTAINS_TARGET_COUNT,
          message: `CONTAINS relation '${relation.id}' must have at least one target fragment.`,
          entityId: relation.id,
        });
      }
    } else if (!isOptimization && relation.targets.size === 0) {
      errors.push({
        code: ValidationErrorCode.EMPTY_RELATION_TARGETS,
        message: `Relation '${relation.id}' of type '${relation.type}' must have at least one target fragment.`,
        entityId: relation.id,
      });
    }

    // Verifies that referenced source fragments exist in the declared fragment registry.
    for (const sourceId of relation.sources) {
      if (!representationByFragmentId.has(sourceId)) {
        errors.push({
          code: ValidationErrorCode.UNKNOWN_RELATION_SOURCE,
          message: `Relation '${relation.id}' references undeclared source fragment '${sourceId}'.`,
          entityId: relation.id,
        });
      }
    }

    // Verifies that referenced target fragments exist in the declared fragment registry.
    for (const targetId of relation.targets) {
      if (!representationByFragmentId.has(targetId)) {
        errors.push({
          code: ValidationErrorCode.UNKNOWN_RELATION_TARGET,
          message: `Relation '${relation.id}' references undeclared target fragment '${targetId}'.`,
          entityId: relation.id,
        });
      }
    }

    // Containment and transformations have different representation boundaries.
    const isContains = relation.type === RelationType.CONTAINS;
    const isTransforming =
      relation.type === RelationType.MAPS_TO || relation.type === RelationType.OPTIMIZED_TO;

    for (const sourceId of relation.sources) {
      const sourceRepresentation = representationByFragmentId.get(sourceId);
      // Skips boundary checks if the source representation was undeclared (already reported above).
      if (!sourceRepresentation) {
        continue;
      }

      for (const targetId of relation.targets) {
        const targetRepresentation = representationByFragmentId.get(targetId);
        // Skips boundary checks if the target representation was undeclared (already reported above).
        if (!targetRepresentation) {
          continue;
        }

        // Containment is strictly intra-representation, so parent and child must belong to the same representation.
        if (isContains && sourceRepresentation.id !== targetRepresentation.id) {
          errors.push({
            code: ValidationErrorCode.CROSS_REPRESENTATION_CONTAINS,
            message: `CONTAINS relation '${relation.id}' crosses representations ('${sourceRepresentation.id}' -> '${targetRepresentation.id}').`,
            entityId: relation.id,
          });
        }

        // Transformations must bridge different pipeline stages, so self-transformations within the same representation are prohibited.
        if (isTransforming && sourceRepresentation.id === targetRepresentation.id) {
          errors.push({
            code: ValidationErrorCode.SELF_TRANSFORMATION,
            message: `Transforming relation '${relation.id}' (${relation.type}) connects fragments within the same representation '${sourceRepresentation.id}'.`,
            entityId: relation.id,
          });
        }
      }
    }
  }

  // Reuse fragment ownership to check each optimization relation against its states.
  errors.push(...validateOptimizationSteps(trace, representationByFragmentId));

  return {
    isValid: errors.length === 0,
    errors,
  };
}

/**
 * Validates a compilation trace and throws TraceValidationException on violations.
 */
export function validateCompilationTrace(trace: CompilationTrace): void {
  const result = checkCompilationTrace(trace);
  if (!result.isValid) {
    const errorSummary = result.errors
      .map((error) => `[${error.code}] ${error.message}`)
      .join("; ");
    throw new TraceValidationException(
      `CompilationTrace validation failed with ${result.errors.length} error(s): ${errorSummary}`,
      result.errors,
    );
  }
}

/** Fragments share the same ID space as representations and relations. */
function indexFragments(
  representation: Representation,
  traceIds: Set<string>,
  representationByFragmentId: Map<FragmentId, Representation>,
  errors: ValidationError[],
): void {
  for (const fragment of representation.fragments) {
    if (traceIds.has(fragment.id)) {
      errors.push({
        code: ValidationErrorCode.DUPLICATE_FRAGMENT_ID,
        message: `Fragment ID '${fragment.id}' in '${representation.id}' is already in use.`,
        entityId: fragment.id,
        representationId: representation.id,
      });
    }
    traceIds.add(fragment.id);

    // Keep the first owner for relation checks even when another entity shares the ID.
    if (!representationByFragmentId.has(fragment.id)) {
      representationByFragmentId.set(fragment.id, representation);
    }
  }
}

interface ContainmentParent {
  readonly parentId: FragmentId;
  readonly relationId: string;
}

type ContainmentParents = ReadonlyMap<FragmentId, ContainmentParent>;

/** Checks local positions and the inclusive boundaries of each direct containment edge. */
function validateTextContent(
  textContent: TextContent,
  representationId: RepresentationId,
  fragmentIdSet: ReadonlySet<FragmentId>,
  parentByChild: ContainmentParents,
  errors: ValidationError[],
): void {
  const rangesByFragment = indexTextRanges(textContent, representationId, fragmentIdSet, errors);
  const lineMappedFragments = validateLineMappings(
    textContent,
    representationId,
    fragmentIdSet,
    errors,
  );

  for (const fragmentId of fragmentIdSet) {
    const childRanges = rangesByFragment.get(fragmentId);
    // A one-based line number is sufficient for a fragment without character ranges.
    if (!childRanges && !lineMappedFragments.has(fragmentId)) {
      errors.push({
        code: ValidationErrorCode.MISSING_TEXT_MAPPING,
        message: `Fragment '${fragmentId}' has neither text ranges nor a line number.`,
        entityId: fragmentId,
        representationId,
      });
    }

    const parent = parentByChild.get(fragmentId);
    const parentRanges = parent && rangesByFragment.get(parent.parentId);
    // Only character ranges on both sides allow a containment comparison.
    if (childRanges && parentRanges && !containsAllRanges(parentRanges, childRanges)) {
      errors.push({
        code: ValidationErrorCode.CHILD_RANGE_OUTSIDE_PARENT,
        message: `A text range of '${fragmentId}' lies outside its parent '${parent.parentId}'.`,
        entityId: fragmentId,
        representationId,
      });
    }
  }
}

/** A child range must fit inside one parent range, including both endpoints. */
function containsAllRanges(
  parentRanges: readonly TextRange[],
  childRanges: readonly TextRange[],
): boolean {
  return childRanges.every((child) =>
    parentRanges.some(
      (parent) => parent.startOffset <= child.startOffset && child.endOffset <= parent.endOffset,
    ),
  );
}

function indexTextRanges(
  textContent: TextContent,
  representationId: RepresentationId,
  fragmentIdSet: ReadonlySet<FragmentId>,
  errors: ValidationError[],
): ReadonlyMap<FragmentId, readonly TextRange[]> {
  const textLength = textContent.text.length;
  const rangesByFragment = new Map<FragmentId, readonly TextRange[]>();

  for (const mapping of textContent.fragmentTextMappings) {
    // Rejects text mappings for fragments not declared in this representation.
    if (!fragmentIdSet.has(mapping.fragmentId)) {
      errors.push({
        code: ValidationErrorCode.FRAGMENT_NOT_IN_REPRESENTATION,
        message: `Text mapping references fragment '${mapping.fragmentId}' not declared in representation '${representationId}'.`,
        entityId: mapping.fragmentId,
        representationId,
      });
    }

    // Disjoint ranges belong to a single mapping for the fragment.
    if (rangesByFragment.has(mapping.fragmentId)) {
      errors.push({
        code: ValidationErrorCode.DUPLICATE_TEXT_MAPPING,
        message: `Fragment '${mapping.fragmentId}' has multiple text mappings.`,
        entityId: mapping.fragmentId,
        representationId,
      });
    } else {
      rangesByFragment.set(mapping.fragmentId, mapping.ranges);
    }
    // An explicit text mapping always identifies at least one character range.
    if (mapping.ranges.length === 0) {
      errors.push({
        code: ValidationErrorCode.EMPTY_TEXT_RANGES,
        message: `Text mapping for '${mapping.fragmentId}' has no ranges.`,
        entityId: mapping.fragmentId,
        representationId,
      });
    }

    validateRangeBounds(mapping, textLength, representationId, errors);
  }

  return rangesByFragment;
}

function validateRangeBounds(
  mapping: FragmentTextMapping,
  textLength: number,
  representationId: RepresentationId,
  errors: ValidationError[],
): void {
  for (const range of mapping.ranges) {
    const isNegative = range.startOffset < 0 || range.endOffset < 0;
    const isInverted = range.startOffset > range.endOffset;
    const isOutOfBounds = range.endOffset >= textLength;

    // Both offsets must identify characters in the text, including the end offset.
    if (isNegative || isInverted || isOutOfBounds) {
      errors.push({
        code: ValidationErrorCode.INVALID_TEXT_RANGE,
        message: `Invalid text range [${range.startOffset}, ${range.endOffset}] for fragment '${mapping.fragmentId}' in '${representationId}' (text length: ${textLength}).`,
        entityId: mapping.fragmentId,
        representationId,
      });
    }
  }
}

function validateLineMappings(
  textContent: TextContent,
  representationId: RepresentationId,
  fragmentIdSet: ReadonlySet<FragmentId>,
  errors: ValidationError[],
): ReadonlySet<FragmentId> {
  const lineCount = textContent.text.split(/\r\n|\r|\n/).length;
  const mappedLineFragmentIds = new Set<FragmentId>();
  for (const lineMapping of textContent.lineNumberMappings) {
    if (!fragmentIdSet.has(lineMapping.fragmentId)) {
      errors.push({
        code: ValidationErrorCode.FRAGMENT_NOT_IN_REPRESENTATION,
        message: `Line mapping references fragment '${lineMapping.fragmentId}' not declared in representation '${representationId}'.`,
        entityId: lineMapping.fragmentId,
        representationId,
      });
    }
    if (
      !Number.isInteger(lineMapping.lineNumber) ||
      lineMapping.lineNumber < 1 ||
      lineMapping.lineNumber > lineCount ||
      mappedLineFragmentIds.has(lineMapping.fragmentId)
    ) {
      errors.push({
        code: ValidationErrorCode.INVALID_LINE_NUMBER_MAPPING,
        message: `Invalid line mapping for fragment '${lineMapping.fragmentId}' in '${representationId}'.`,
        entityId: lineMapping.fragmentId,
        representationId,
      });
    }
    mappedLineFragmentIds.add(lineMapping.fragmentId);
  }
  return mappedLineFragmentIds;
}

/** Each declared fragment occurs once, with the same direct parent in the tree and relations. */
function validateTreeContent(
  treeContent: TreeContent,
  representationId: RepresentationId,
  fragmentIdSet: ReadonlySet<FragmentId>,
  parentByChild: ContainmentParents,
  errors: ValidationError[],
): void {
  const visitedOnCurrentBranch = new Set<FragmentId>();
  const visitedFragments = new Set<FragmentId>();

  visitNode(treeContent.root, undefined);
  for (const fragmentId of fragmentIdSet) {
    // A declared tree fragment must be reachable from the root.
    if (!visitedFragments.has(fragmentId)) {
      errors.push({
        code: ValidationErrorCode.MISSING_TREE_NODE,
        message: `Fragment '${fragmentId}' has no node in tree '${representationId}'.`,
        entityId: fragmentId,
        representationId,
      });
    }
  }

  function visitNode(node: TreeNode, treeParentId: FragmentId | undefined): void {
    const fragmentId = node.fragmentId;
    // Repeating an ancestor creates a cycle. Other repeats reuse a node across branches.
    if (visitedFragments.has(fragmentId)) {
      const isCycle = visitedOnCurrentBranch.has(fragmentId);
      errors.push({
        code: isCycle
          ? ValidationErrorCode.CYCLIC_TREE_NODE_HIERARCHY
          : ValidationErrorCode.DUPLICATE_TREE_NODE,
        message: isCycle
          ? `Cycle detected at tree node '${fragmentId}'.`
          : `Repeated tree node '${fragmentId}'.`,
        entityId: fragmentId,
        representationId,
      });
      return;
    }

    // Every node must be declared locally. Only the root can lack a CONTAINS parent.
    if (!fragmentIdSet.has(fragmentId)) {
      errors.push({
        code: ValidationErrorCode.TREE_NODE_NOT_IN_FRAGMENTS,
        message: `Tree node '${fragmentId}' is not declared in representation '${representationId}' fragments.`,
        entityId: fragmentId,
        representationId,
      });
    } else if (parentByChild.get(fragmentId)?.parentId !== treeParentId) {
      errors.push({
        code: ValidationErrorCode.TREE_CONTAINMENT_MISMATCH,
        message: `Tree and CONTAINS disagree on the parent of '${fragmentId}'.`,
        entityId: fragmentId,
        representationId,
      });
    }

    visitedFragments.add(fragmentId);
    visitedOnCurrentBranch.add(fragmentId);
    for (const child of node.children) {
      visitNode(child, fragmentId);
    }
    visitedOnCurrentBranch.delete(fragmentId);
  }
}

function validateContainmentHierarchy(
  trace: CompilationTrace,
  errors: ValidationError[],
): ContainmentParents {
  const parentByChild = new Map<FragmentId, ContainmentParent>();
  const childrenByParent = new Map<FragmentId, Set<FragmentId>>();
  const allContainmentNodes = new Set<FragmentId>();

  for (const relation of trace.relations) {
    // Only process valid CONTAINS relations for the structural hierarchy check.
    if (relation.type !== RelationType.CONTAINS || relation.sources.size !== 1) {
      continue;
    }

    const parentId = [...relation.sources][0];
    allContainmentNodes.add(parentId);

    const children = childrenByParent.get(parentId) ?? new Set<FragmentId>();
    childrenByParent.set(parentId, children);

    for (const childId of relation.targets) {
      allContainmentNodes.add(childId);
      children.add(childId);

      const existingParent = parentByChild.get(childId);
      // Enforces the single-parent tree invariant because a fragment cannot have multiple containment parents.
      if (existingParent) {
        errors.push({
          code: ValidationErrorCode.MULTIPLE_CONTAINS_PARENTS,
          message: `Fragment '${childId}' has multiple CONTAINS parents: '${existingParent.parentId}' (via '${existingParent.relationId}') and '${parentId}' (via '${relation.id}').`,
          entityId: childId,
        });
      } else {
        parentByChild.set(childId, { parentId, relationId: relation.id });
      }
    }
  }

  const nodeVisitState = new Map<FragmentId, DfsVisitState>();

  for (const nodeId of allContainmentNodes) {
    // Initiates cycle detection for every unvisited node in the containment forest.
    if ((nodeVisitState.get(nodeId) ?? DfsVisitState.Unvisited) === DfsVisitState.Unvisited) {
      detectContainmentCycle(nodeId, childrenByParent, nodeVisitState, errors);
    }
  }
  return parentByChild;
}

/**
 * Detects directed cycles in the CONTAINS hierarchy using a three-color depth-first search (DFS).
 *
 * Traversal lifecycle:
 * - Unvisited: The node has not been encountered yet.
 * - Visiting: The node is currently on the active recursion call stack. Re-encountering
 *   a node in this state indicates a back-edge in the directed graph, confirming a cycle.
 * - Visited: The node and all its descendants are already fully checked.
 *   Reaching this state means we can skip the node immediately because it was already verified as cycle-free.
 */
function detectContainmentCycle(
  activeNodeId: FragmentId,
  childrenByParent: ReadonlyMap<FragmentId, ReadonlySet<FragmentId>>,
  nodeVisitState: Map<FragmentId, DfsVisitState>,
  errors: ValidationError[],
): boolean {
  const currentState = nodeVisitState.get(activeNodeId) ?? DfsVisitState.Unvisited;

  // Detects backward edges in the depth-first search, indicating a cyclic containment hierarchy.
  if (currentState === DfsVisitState.Visiting) {
    errors.push({
      code: ValidationErrorCode.CYCLIC_CONTAINMENT_HIERARCHY,
      message: `Cycle detected in CONTAINS hierarchy involving fragment '${activeNodeId}'.`,
      entityId: activeNodeId,
    });
    return true;
  }

  // Skips branches whose subtrees have already been verified as acyclic.
  if (currentState === DfsVisitState.Visited) {
    return false;
  }

  nodeVisitState.set(activeNodeId, DfsVisitState.Visiting);

  const children = childrenByParent.get(activeNodeId);
  if (children) {
    for (const childId of children) {
      detectContainmentCycle(childId, childrenByParent, nodeVisitState, errors);
    }
  }

  nodeVisitState.set(activeNodeId, DfsVisitState.Visited);
  return false;
}
