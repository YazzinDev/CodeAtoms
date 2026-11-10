import { describe, expect, it } from "vitest";
import type { CompilationTrace } from "../../../src/domain/model/compilation/CompilationTrace";
import type { FragmentId } from "../../../src/domain/model/fragment/FragmentId";
import type { RelationId } from "../../../src/domain/model/relation/RelationId";
import type { TraversalResult } from "../../../src/domain/model/navigation/TraversalResult";
import { buildGraphIndices } from "../../../src/domain/services/GraphIndexBuilder";
import { traverseRepresentationsBreadthFirst } from "../../../src/domain/services/GraphTraversal";
import { GraphTestData } from "../fixtures/GraphTestData";

import { AstFragmentType } from "../../../src/domain/model/fragment/AstFragmentType";
import type { Relation } from "../../../src/domain/model/relation/Relation";
import { RelationType } from "../../../src/domain/model/relation/RelationType";
import type { Representation } from "../../../src/domain/model/representation/Representation";
import { JackStage } from "../../../src/domain/model/representation/JackStage";

describe("GraphTraversal BFS fragment matches", () => {
  it("reaches later representations from a source fragment", () => {
    // Arrange
    const pipelineIndices = buildGraphIndices(GraphTestData.createPipelineTrace());

    // Act
    const traversalResult: TraversalResult = traverseRepresentationsBreadthFirst(
      "J_OP",
      pipelineIndices,
    );

    // Assert
    expect(traversalResult.fragments).toEqual(new Set<FragmentId>(["J_OP", "A_OP", "V_ADD"]));

    expect(traversalResult.relations).toEqual(new Set<RelationId>(["R_J_OP_A_OP", "R_A_OP_V_ADD"]));

    expect(traversalResult.contextualFragments.size).toBe(0);
  });

  it("reaches source representations from a VM fragment", () => {
    // Arrange
    const pipelineIndices = buildGraphIndices(GraphTestData.createPipelineTrace());

    // Act
    const traversalResult: TraversalResult = traverseRepresentationsBreadthFirst(
      "V_ADD",
      pipelineIndices,
    );

    // Assert
    expect(traversalResult.fragments).toEqual(new Set<FragmentId>(["V_ADD", "A_OP", "J_OP"]));

    expect(traversalResult.relations).toEqual(new Set<RelationId>(["R_A_OP_V_ADD", "R_J_OP_A_OP"]));
  });

  it("keeps a mapped expression separate from its contained operands", () => {
    // Arrange
    const pipelineIndices = buildGraphIndices(GraphTestData.createPipelineTrace());

    // Act
    const traversalResult: TraversalResult = traverseRepresentationsBreadthFirst(
      "J_EXPR",
      pipelineIndices,
    );

    // Assert
    expect(traversalResult.fragments).toEqual(new Set<FragmentId>(["J_EXPR", "A_EXPR", "V_EXPR"]));

    expect(traversalResult.relations).toEqual(new Set<RelationId>(["R_EXPR", "R_A_EXPR_V_EXPR"]));
  });

  it("reaches both source and output representations from a middle representation", () => {
    // Arrange
    const pipelineIndices = buildGraphIndices(GraphTestData.createPipelineTrace());

    // Act
    const traversalResult = traverseRepresentationsBreadthFirst("A_OP", pipelineIndices);

    // Assert
    expect(traversalResult.fragments).toEqual(new Set(["A_OP", "J_OP", "V_ADD"]));
    expect(traversalResult.relations).toEqual(new Set(["R_J_OP_A_OP", "R_A_OP_V_ADD"]));
    expect(traversalResult.contextualFragments.size).toBe(0);
  });

  it("keeps independent operand transformations separate", () => {
    // Arrange
    const pipelineIndices = buildGraphIndices(GraphTestData.createPipelineTrace());

    // Act
    const traversalResult: TraversalResult = traverseRepresentationsBreadthFirst(
      "J_LEFT",
      pipelineIndices,
    );

    // Assert
    expect(traversalResult.fragments).toEqual(new Set<FragmentId>(["J_LEFT", "A_LEFT", "V_PUSH2"]));

    expect(traversalResult.relations).toEqual(
      new Set<RelationId>(["R_J_LEFT_A_LEFT", "R_A_LEFT_V_PUSH2"]),
    );
  });

  it("traverses all targets of an atomic n:m transformation", () => {
    // Arrange
    const manyToManyIndices = buildGraphIndices(GraphTestData.createManyToManyTrace());

    // Act
    const traversalResult: TraversalResult = traverseRepresentationsBreadthFirst(
      "S1",
      manyToManyIndices,
    );

    // Assert
    expect(traversalResult.fragments).toEqual(new Set<FragmentId>(["S1", "T1", "T2", "T3"]));

    expect(traversalResult.relations).toEqual(new Set<RelationId>(["R_ATOMIC_REWRITE"]));

    expect(traversalResult.fragments).not.toContain("S2");
  });

  it("reaches all sources of an atomic n:m mapping from one target", () => {
    // Arrange
    const manyToManyIndices = buildGraphIndices(GraphTestData.createManyToManyTrace());

    // Act
    const traversalResult: TraversalResult = traverseRepresentationsBreadthFirst(
      "T1",
      manyToManyIndices,
    );

    // Assert
    expect(traversalResult.fragments).toEqual(new Set<FragmentId>(["T1", "S1", "S2"]));

    expect(traversalResult.relations).toEqual(new Set<RelationId>(["R_ATOMIC_REWRITE"]));

    expect(traversalResult.fragments).not.toContain("T2");
    expect(traversalResult.fragments).not.toContain("T3");
  });

  it("follows only the direct mapping of a preserved operand", () => {
    // Arrange
    const convergingIndices = buildGraphIndices(GraphTestData.createConvergingTrace());

    // Act
    const traversalResult: TraversalResult = traverseRepresentationsBreadthFirst(
      "B_LEFT",
      convergingIndices,
    );

    // Assert
    expect(traversalResult.fragments).toEqual(new Set<FragmentId>(["B_LEFT", "C_VALUE"]));

    expect(traversalResult.relations).toEqual(new Set<RelationId>(["R_PRESERVE"]));
  });

  it("traverses both relations converging on an optimized fragment", () => {
    // Arrange
    const convergingIndices = buildGraphIndices(GraphTestData.createConvergingTrace());

    // Act
    const traversalResult: TraversalResult = traverseRepresentationsBreadthFirst(
      "C_VALUE",
      convergingIndices,
    );

    // Assert
    expect(traversalResult.fragments).toEqual(new Set<FragmentId>(["C_VALUE", "B_EXPR", "B_LEFT"]));

    expect(traversalResult.relations).toEqual(new Set<RelationId>(["R_SIMPLIFY", "R_PRESERVE"]));

    expect(traversalResult.fragments).not.toContain("B_RIGHT");
    expect(traversalResult.fragments).not.toContain("B_OP");
  });

  it("does not follow elimination relations without targets", () => {
    // Arrange
    const eliminationIndices = buildGraphIndices(GraphTestData.createEliminationTrace());

    // Act
    const traversalResult: TraversalResult = traverseRepresentationsBreadthFirst(
      "J_EXPR",
      eliminationIndices,
    );

    // Assert
    expect(traversalResult.fragments).toEqual(new Set<FragmentId>(["J_EXPR", "A_EXPR"]));

    expect(traversalResult.relations).toEqual(new Set<RelationId>(["R_EXPR"]));

    expect(traversalResult.contextualFragments.size).toBe(0);
  });

  it("keeps output fragments contextual after using a mapped parent", () => {
    // Arrange
    const contextualIndices = buildGraphIndices(GraphTestData.createContextualTrace());

    // Act
    const traversalResult: TraversalResult = traverseRepresentationsBreadthFirst(
      "B_RIGHT",
      contextualIndices,
    );

    // Assert
    expect(traversalResult.fragments).toEqual(new Set<FragmentId>(["B_RIGHT"]));

    expect(traversalResult.contextualFragments).toEqual(
      new Set<FragmentId>(["B_EXPR", "C_VALUE", "V_PUSH5"]),
    );

    expect(traversalResult.relations).toEqual(new Set<RelationId>(["R_SIMPLIFY", "R_RESULT_VM"]));
  });

  it("keeps direct transformations separate from contextual transformations", () => {
    // Arrange
    const contextualIndices = buildGraphIndices(GraphTestData.createContextualTrace());

    // Act
    const traversalResult: TraversalResult = traverseRepresentationsBreadthFirst(
      "B_LEFT",
      contextualIndices,
    );

    // Assert
    expect(traversalResult.fragments).toEqual(
      new Set<FragmentId>(["B_LEFT", "C_VALUE", "V_PUSH5"]),
    );

    expect(traversalResult.contextualFragments.size).toBe(0);

    expect(traversalResult.relations).toEqual(new Set<RelationId>(["R_PRESERVE", "R_RESULT_VM"]));
  });

  it("keeps source fragments contextual after using a mapped parent", () => {
    // Arrange
    const backwardContextIndices = buildGraphIndices(GraphTestData.createBackwardContextTrace());

    // Act
    const traversalResult: TraversalResult = traverseRepresentationsBreadthFirst(
      "H_DEC",
      backwardContextIndices,
    );

    // Assert
    expect(traversalResult.fragments).toEqual(new Set<FragmentId>(["H_DEC"]));

    expect(traversalResult.contextualFragments).toEqual(
      new Set<FragmentId>(["H_ADD_BLOCK", "V_ADD"]),
    );

    expect(traversalResult.relations).toEqual(new Set<RelationId>(["R_VM_ADD_H_BLOCK"]));
  });

  it("finds an ancestor's original source as context", () => {
    // Arrange
    const eliminationIndices = buildGraphIndices(GraphTestData.createEliminationTrace());

    // Act
    const traversalResult: TraversalResult = traverseRepresentationsBreadthFirst(
      "A_LEFT",
      eliminationIndices,
    );

    // Assert
    expect(traversalResult.fragments).toEqual(new Set<FragmentId>(["A_LEFT"]));

    expect(traversalResult.contextualFragments).toEqual(new Set<FragmentId>(["A_EXPR", "J_EXPR"]));

    expect(traversalResult.relations).toEqual(new Set<RelationId>(["R_EXPR"]));
  });

  it("promotes contextual fragments when directly reached later", () => {
    // Arrange
    const contextFirstIndices = buildGraphIndices(GraphTestData.createContextFirstTrace());

    // Act
    const traversalResult: TraversalResult = traverseRepresentationsBreadthFirst(
      "C_VALUE",
      contextFirstIndices,
    );

    // Assert
    expect(traversalResult.fragments).toEqual(
      new Set<FragmentId>(["C_VALUE", "B_LEFT", "B_EXPR", "J_EXPR"]),
    );

    expect(traversalResult.contextualFragments.size).toBe(0);

    expect(traversalResult.relations).toEqual(
      new Set<RelationId>(["R_PRESERVE", "R_SIMPLIFY", "R_J_EXPR_B_EXPR"]),
    );
  });

  it("produces identical results regardless of relation order", () => {
    // Arrange
    const mixedReachabilityIndices = buildGraphIndices(
      GraphTestData.createMixedReachabilityTrace(),
    );
    const contextFirstIndices = buildGraphIndices(GraphTestData.createContextFirstTrace());

    // Act
    const directFirstResult: TraversalResult = traverseRepresentationsBreadthFirst(
      "C_VALUE",
      mixedReachabilityIndices,
    );

    const contextFirstResult: TraversalResult = traverseRepresentationsBreadthFirst(
      "C_VALUE",
      contextFirstIndices,
    );

    // Assert
    expect(contextFirstResult.fragments).toEqual(directFirstResult.fragments);

    expect(contextFirstResult.contextualFragments).toEqual(directFirstResult.contextualFragments);

    expect(contextFirstResult.relations).toEqual(directFirstResult.relations);
  });
});

/** Independent roots keep these route tests focused on representation boundaries rather than text rendering. */
function createRepresentation(representationId: string, fragmentIds: FragmentId[]): Representation {
  return {
    id: representationId,
    stage: JackStage.AST,
    sequenceNumber: 0,
    sourceFile: `${representationId}.jack`,
    content: {
      roots: fragmentIds.map((fragmentId) => ({ fragmentId, label: fragmentId, children: [] })),
    },
    fragments: fragmentIds.map((fragmentId) => ({
      id: fragmentId,
      type: AstFragmentType.INTEGER_CONSTANT_NODE,
    })),
  };
}

/** Explicit endpoints let each scenario specify its expected route independently of traversal code. */
function createMappingRelation(
  relationId: string,
  sourceIds: FragmentId[],
  targetIds: FragmentId[],
): Relation {
  return {
    id: relationId,
    type: RelationType.MAPS_TO,
    sources: new Set(sourceIds),
    targets: new Set(targetIds),
  };
}

/** Two equally short routes reach different fragments in the same final representation. */
function createCompetingRoutesTrace(): CompilationTrace {
  return {
    optimizationSteps: [],
    representations: [
      createRepresentation("START", ["SELECTED"]),
      createRepresentation("BRANCH_B", ["B"]),
      createRepresentation("BRANCH_A", ["A"]),
      createRepresentation("FINAL", ["FROM_A", "FROM_B"]),
    ],
    relations: [
      createMappingRelation("START_B", ["SELECTED"], ["B"]),
      createMappingRelation("START_A", ["SELECTED"], ["A"]),
      createMappingRelation("B_FINAL", ["B"], ["FROM_B"]),
      createMappingRelation("A_FINAL", ["A"], ["FROM_A"]),
    ],
  };
}

describe("representation breadth-first traversal", () => {
  it("switches direction at a branch and uses representation IDs even when stages are equal", () => {
    // Arrange
    const trace: CompilationTrace = {
      optimizationSteps: [],
      representations: [
        createRepresentation("SOURCE", ["SOURCE_VALUE"]),
        createRepresentation("AST", ["AST_VALUE"]),
        createRepresentation("AST_SECOND", ["JACK_VALUE"]),
        createRepresentation("VM", ["VM_VALUE"]),
        createRepresentation("UNCONNECTED", ["OTHER_VALUE"]),
      ],
      relations: [
        createMappingRelation("SOURCE_AST", ["SOURCE_VALUE"], ["AST_VALUE"]),
        createMappingRelation("AST_JACK", ["AST_VALUE"], ["JACK_VALUE"]),
        createMappingRelation("AST_VM", ["AST_VALUE"], ["VM_VALUE"]),
      ],
    };
    const graphIndices = buildGraphIndices(trace);

    // Act
    const jackMatches = traverseRepresentationsBreadthFirst("JACK_VALUE", graphIndices).fragments;
    const vmMatches = traverseRepresentationsBreadthFirst("VM_VALUE", graphIndices).fragments;

    // Assert
    expect(jackMatches).toEqual(new Set(["JACK_VALUE", "AST_VALUE", "SOURCE_VALUE", "VM_VALUE"]));
    expect(vmMatches).toEqual(new Set(["VM_VALUE", "AST_VALUE", "SOURCE_VALUE", "JACK_VALUE"]));
  });

  it("collects all n:m matches before expanding their representation without returning to sibling sources", () => {
    // Arrange
    const originalTrace = GraphTestData.createManyToManyTrace();
    const trace: CompilationTrace = {
      optimizationSteps: originalTrace.optimizationSteps,
      representations: [
        ...originalTrace.representations,
        createRepresentation("OUTPUT", ["U1", "U2", "U3"]),
      ],
      relations: [
        ...originalTrace.relations,
        createMappingRelation("T1_U1", ["T1"], ["U1"]),
        createMappingRelation("T2_U2", ["T2"], ["U2"]),
        createMappingRelation("T3_U3", ["T3"], ["U3"]),
      ],
    };

    // Act
    const sourceMatches = traverseRepresentationsBreadthFirst(
      "S1",
      buildGraphIndices(trace),
    ).fragments;
    const targetMatches = traverseRepresentationsBreadthFirst(
      "T1",
      buildGraphIndices(trace),
    ).fragments;

    // Assert
    expect(sourceMatches).toEqual(new Set(["S1", "T1", "T2", "T3", "U1", "U2", "U3"]));
    expect(targetMatches).toEqual(new Set(["T1", "S1", "S2", "U1"]));
  });

  it("finishes a cyclic representation graph without adding a sibling through a return path", () => {
    // Arrange
    const trace: CompilationTrace = {
      optimizationSteps: [],
      representations: [
        createRepresentation("SOURCE", ["SELECTED", "SIBLING"]),
        createRepresentation("MIDDLE", ["MAPPED"]),
        createRepresentation("FINAL", ["OUTPUT"]),
      ],
      relations: [
        createMappingRelation("FORWARD", ["SELECTED"], ["MAPPED"]),
        createMappingRelation("SHARED", ["SIBLING"], ["MAPPED"]),
        createMappingRelation("OUTPUT", ["MAPPED"], ["OUTPUT"]),
        createMappingRelation("RETURN", ["OUTPUT"], ["SELECTED"]),
      ],
    };

    // Act
    const traversedFragments = traverseRepresentationsBreadthFirst(
      "SELECTED",
      buildGraphIndices(trace),
    ).fragments;

    // Assert
    expect(traversedFragments).toEqual(new Set(["SELECTED", "MAPPED", "OUTPUT"]));
  });

  it("selects the same first route for equal distances regardless of relation and representation order", () => {
    // Arrange
    const trace = createCompetingRoutesTrace();
    const reorderedTrace = {
      optimizationSteps: [],
      representations: [...trace.representations].reverse(),
      relations: [...trace.relations].reverse(),
    };
    const expectedMatches = new Set(["SELECTED", "A", "B", "FROM_A"]);

    // Act
    const originalOrderMatches = traverseRepresentationsBreadthFirst(
      "SELECTED",
      buildGraphIndices(trace),
    ).fragments;
    const reversedOrderMatches = traverseRepresentationsBreadthFirst(
      "SELECTED",
      buildGraphIndices(reorderedTrace),
    ).fragments;

    // Assert
    expect(originalOrderMatches).toEqual(expectedMatches);
    expect(reversedOrderMatches).toEqual(expectedMatches);
  });

  it("uses the shorter route before a competing longer path can expand the same representation", () => {
    // Arrange
    const trace = createCompetingRoutesTrace();
    const shorterTrace = {
      ...trace,
      relations: [...trace.relations, createMappingRelation("SHORTCUT", ["SELECTED"], ["FROM_B"])],
    };

    // Act
    const traversedFragments = traverseRepresentationsBreadthFirst(
      "SELECTED",
      buildGraphIndices(shorterTrace),
    ).fragments;

    // Assert
    expect(traversedFragments).toEqual(new Set(["SELECTED", "A", "B", "FROM_B"]));
  });

  it("returns no matches for an unknown starting fragment", () => {
    // Arrange
    const graphIndices = buildGraphIndices(GraphTestData.createBaseTrace());

    // Act
    const traversal = traverseRepresentationsBreadthFirst("missing", graphIndices);

    // Assert
    expect(traversal.fragments).toEqual(new Set());
  });
});
