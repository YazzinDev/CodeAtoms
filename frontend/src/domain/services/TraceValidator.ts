import type { CompilationTrace } from "../model/compilation/CompilationTrace";
import type { FragmentId } from "../model/fragment/FragmentId";
import { RelationType } from "../model/relation/RelationType";
import type { Representation } from "../model/representation/Representation";
import type { RepresentationId } from "../model/representation/RepresentationId";
import type { TextContent } from "../model/representation/content/TextContent";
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
  INVALID_LINE_NUMBER_MAPPING: "INVALID_LINE_NUMBER_MAPPING",
  TREE_NODE_NOT_IN_FRAGMENTS: "TREE_NODE_NOT_IN_FRAGMENTS",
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
  const representationById = new Map<RepresentationId, Representation>();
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
    if (representationById.has(representation.id)) {
      errors.push({
        code: ValidationErrorCode.DUPLICATE_REPRESENTATION_ID,
        message: `Duplicate representation ID '${representation.id}'.`,
        entityId: representation.id,
      });
    } else {
      representationById.set(representation.id, representation);
    }
  }

  const representationByFragmentId = new Map<FragmentId, Representation>();
  for (const representation of trace.representations) {
    for (const fragment of representation.fragments) {
      // Enforces global uniqueness of fragment identifiers across all representations.
      if (representationByFragmentId.has(fragment.id)) {
        errors.push({
          code: ValidationErrorCode.DUPLICATE_FRAGMENT_ID,
          message: `Duplicate fragment ID '${fragment.id}' declared in representation '${representation.id}'.`,
          entityId: fragment.id,
          representationId: representation.id,
        });
      } else {
        representationByFragmentId.set(fragment.id, representation);
      }
    }
  }

  const relationIds = new Set<string>();
  for (const relation of trace.relations) {
    // Enforces unique identifiers for every relation in the trace.
    if (relationIds.has(relation.id)) {
      errors.push({
        code: ValidationErrorCode.DUPLICATE_RELATION_ID,
        message: `Duplicate relation ID '${relation.id}'.`,
        entityId: relation.id,
      });
    } else {
      relationIds.add(relation.id);
    }
  }

  // Representation scope and content integrity
  for (const representation of trace.representations) {
    const fragmentIdSet = new Set(representation.fragments.map((fragment) => fragment.id));

    // Dispatches content-specific validation for text documents vs. hierarchical syntax trees.
    if ("text" in representation.content) {
      validateTextContent(representation.content, representation, fragmentIdSet, errors);
    } else if ("roots" in representation.content) {
      validateTreeContent(representation.content, representation, fragmentIdSet, errors);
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

  // Containment forest hierarchy validation (single-parent and acyclicity)
  validateContainmentHierarchy(trace, errors);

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

function validateTextContent(
  textContent: TextContent,
  representation: Representation,
  fragmentIdSet: ReadonlySet<FragmentId>,
  errors: ValidationError[],
): void {
  const textLength = textContent.text.length;

  for (const mapping of textContent.fragmentTextMappings) {
    // Rejects text mappings for fragments not declared in this representation.
    if (!fragmentIdSet.has(mapping.fragmentId)) {
      errors.push({
        code: ValidationErrorCode.FRAGMENT_NOT_IN_REPRESENTATION,
        message: `Text mapping references fragment '${mapping.fragmentId}' not declared in representation '${representation.id}'.`,
        entityId: mapping.fragmentId,
        representationId: representation.id,
      });
    }

    for (const range of mapping.ranges) {
      const isNegative = range.startOffset < 0 || range.endOffset < 0;
      const isInverted = range.startOffset > range.endOffset;
      const isOutOfBounds = range.endOffset >= textLength;

      // Rejects text ranges with negative offsets, inverted bounds, or end offsets exceeding the document length.
      if (isNegative || isInverted || isOutOfBounds) {
        errors.push({
          code: ValidationErrorCode.INVALID_TEXT_RANGE,
          message: `Invalid text range [${range.startOffset}, ${range.endOffset}] for fragment '${mapping.fragmentId}' in '${representation.id}' (text length: ${textLength}).`,
          entityId: mapping.fragmentId,
          representationId: representation.id,
        });
      }
    }
  }

  const lineCount = textContent.text.split(/\r\n|\r|\n/).length;
  const mappedLineFragmentIds = new Set<FragmentId>();
  for (const lineMapping of textContent.lineNumberMappings) {
    if (!fragmentIdSet.has(lineMapping.fragmentId)) {
      errors.push({
        code: ValidationErrorCode.FRAGMENT_NOT_IN_REPRESENTATION,
        message: `Line mapping references fragment '${lineMapping.fragmentId}' not declared in representation '${representation.id}'.`,
        entityId: lineMapping.fragmentId,
        representationId: representation.id,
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
        message: `Invalid line mapping for fragment '${lineMapping.fragmentId}' in '${representation.id}'.`,
        entityId: lineMapping.fragmentId,
        representationId: representation.id,
      });
    }
    mappedLineFragmentIds.add(lineMapping.fragmentId);
  }
}

function validateTreeContent(
  treeContent: TreeContent,
  representation: Representation,
  fragmentIdSet: ReadonlySet<FragmentId>,
  errors: ValidationError[],
): void {
  const visitedOnCurrentBranch = new Set<FragmentId>();

  for (const root of treeContent.roots) {
    validateTreeNodeBranch(root, representation, fragmentIdSet, visitedOnCurrentBranch, errors);
  }
}

/**
 * Validates a single branch of the syntax tree, ensuring declared membership and acyclicity.
 */
function validateTreeNodeBranch(
  node: TreeNode,
  representation: Representation,
  fragmentIdSet: ReadonlySet<FragmentId>,
  visitedOnCurrentBranch: Set<FragmentId>,
  errors: ValidationError[],
): void {
  // Ensures all nodes in the syntax tree are declared in the representation fragment list.
  if (!fragmentIdSet.has(node.fragmentId)) {
    errors.push({
      code: ValidationErrorCode.TREE_NODE_NOT_IN_FRAGMENTS,
      message: `Tree node '${node.fragmentId}' is not declared in representation '${representation.id}' fragments.`,
      entityId: node.fragmentId,
      representationId: representation.id,
    });
  }

  // Detects cyclic references on the current syntax tree branch.
  if (visitedOnCurrentBranch.has(node.fragmentId)) {
    errors.push({
      code: ValidationErrorCode.CYCLIC_TREE_NODE_HIERARCHY,
      message: `Cycle detected in tree node hierarchy at fragment '${node.fragmentId}' in representation '${representation.id}'.`,
      entityId: node.fragmentId,
      representationId: representation.id,
    });
    return;
  }

  visitedOnCurrentBranch.add(node.fragmentId);
  for (const child of node.children) {
    validateTreeNodeBranch(child, representation, fragmentIdSet, visitedOnCurrentBranch, errors);
  }
  visitedOnCurrentBranch.delete(node.fragmentId);
}

function validateContainmentHierarchy(trace: CompilationTrace, errors: ValidationError[]): void {
  const parentByChild = new Map<FragmentId, { parentId: FragmentId; relationId: string }>();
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
