import { describe, expect, it } from "vitest";
import type { CompilationTrace } from "../../../src/domain/model/compilation/CompilationTrace";
import type { FragmentId } from "../../../src/domain/model/fragment/FragmentId";
import type { TraversalResult } from "../../../src/domain/model/navigation/TraversalResult";
import { buildGraphIndices } from "../../../src/domain/services/GraphIndexBuilder";
import { traverseRepresentationsBreadthFirst } from "../../../src/domain/services/GraphTraversal";
import { validateCompilationTrace } from "../../../src/domain/services/TraceValidator";
import { GraphTestData } from "../fixtures/GraphTestData";

import { AstFragmentType } from "../../../src/domain/model/fragment/AstFragmentType";
import type { Relation } from "../../../src/domain/model/relation/Relation";
import { RelationType } from "../../../src/domain/model/relation/RelationType";
import type { Representation } from "../../../src/domain/model/representation/Representation";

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
  });

  it("reaches both source and output representations from a middle representation", () => {
    // Arrange
    const pipelineIndices = buildGraphIndices(GraphTestData.createPipelineTrace());

    // Act
    const traversalResult = traverseRepresentationsBreadthFirst("A_OP", pipelineIndices);

    // Assert
    expect(traversalResult.fragments).toEqual(new Set(["A_OP", "J_OP", "V_ADD"]));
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
  });

  it("reaches both source fragments from an optimized fragment", () => {
    // Arrange
    const convergingIndices = buildGraphIndices(GraphTestData.createConvergingTrace());

    // Act
    const traversalResult: TraversalResult = traverseRepresentationsBreadthFirst(
      "C_VALUE",
      convergingIndices,
    );

    // Assert
    expect(traversalResult.fragments).toEqual(new Set<FragmentId>(["C_VALUE", "B_EXPR", "B_LEFT"]));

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
  });
});

/** Groups the route fragments in a tree without adding relations to the test graph. */
function createRepresentation(representationId: string, fragmentIds: FragmentId[]): Representation {
  const [rootFragmentId, ...childFragmentIds] = fragmentIds;
  return {
    id: representationId,
    displayName: "AST",
    sources: [`${representationId}.jack`],
    content: {
      root: {
        fragmentId: rootFragmentId,
        label: rootFragmentId,
        children: childFragmentIds.map((fragmentId) => ({
          fragmentId,
          label: fragmentId,
          children: [],
        })),
      },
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
function createCompetingRoutesTrace(
  branchAId = "BRANCH_A",
  branchBId = "BRANCH_B",
): CompilationTrace {
  return {
    optimizationSteps: [],
    representations: [
      createRepresentation("START", ["SELECTED"]),
      createRepresentation(branchBId, ["B"]),
      createRepresentation(branchAId, ["A"]),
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
  it("reaches both source files from a merged constant", () => {
    // Arrange
    const trace: CompilationTrace = {
      optimizationSteps: [],
      representations: [
        createRepresentation("A", ["a"]),
        createRepresentation("B", ["b"]),
        { ...createRepresentation("T", ["shared"]), sources: ["A.jack", "B.jack"] },
      ],
      relations: [createMappingRelation("MERGE", ["a", "b"], ["shared"])],
    };
    validateCompilationTrace(trace);

    // Act
    const selection = traverseRepresentationsBreadthFirst("shared", buildGraphIndices(trace));

    // Assert
    expect(selection.fragments).toEqual(new Set(["shared", "a", "b"]));
    expect(selection.contextualFragments.size).toBe(0);
  });

  it.each(["incoming", "outgoing"] as const)(
    "skips a parent with only a visited destination when looking for %s context",
    (direction) => {
      // Arrange
      const incomingMappings = [
        createMappingRelation("SELECTED_ASM", ["SELECTED"], ["ASM_VALUE"]),
        createMappingRelation("VM_ASM", ["LEAF"], ["ASM_VALUE"]),
        createMappingRelation("SOURCE_PARENT", ["OTHER_SOURCE"], ["PARENT"]),
        createMappingRelation("AST_GRANDPARENT", ["AST_VALUE"], ["GRANDPARENT"]),
      ];
      const mappings =
        direction === "incoming"
          ? incomingMappings
          : incomingMappings.map((relation) => ({
              ...relation,
              sources: relation.targets,
              targets: relation.sources,
            }));
      const trace: CompilationTrace = {
        optimizationSteps: [],
        representations: [
          createRepresentation("SOURCE", ["SELECTED", "OTHER_SOURCE"]),
          createRepresentation("ASM", ["ASM_VALUE"]),
          createRepresentation("VM", ["LEAF", "PARENT", "GRANDPARENT"]),
          createRepresentation("AST", ["AST_VALUE"]),
        ],
        relations: [
          ...mappings,
          {
            ...createMappingRelation("PARENT_LEAF", ["PARENT"], ["LEAF"]),
            type: RelationType.CONTAINS,
          },
          {
            ...createMappingRelation("GRANDPARENT_PARENT", ["GRANDPARENT"], ["PARENT"]),
            type: RelationType.CONTAINS,
          },
        ],
      };

      // Act
      const selection = traverseRepresentationsBreadthFirst("SELECTED", buildGraphIndices(trace));

      // Assert
      expect(selection.fragments).toEqual(new Set(["SELECTED", "ASM_VALUE", "LEAF"]));
      expect(selection.contextualFragments).toEqual(new Set(["GRANDPARENT", "AST_VALUE"]));
    },
  );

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

  it.each([
    { order: "the contextual match first", statementIds: ["REMOVED", "LET_X", "LET_Y"] },
    { order: "direct matches first", statementIds: ["LET_X", "LET_Y", "REMOVED"] },
  ])("prefers all direct matches in each destination with $order", ({ statementIds }) => {
    // Arrange
    const trace: CompilationTrace = {
      optimizationSteps: [],
      representations: [
        createRepresentation("START", ["IF"]),
        createRepresentation("BEFORE", ["BLOCK", "REMOVED", "LET_X", "LET_Y"]),
        createRepresentation("AFTER", ["NEW_BLOCK", "NEW_X", "NEW_Y"]),
        createRepresentation("OTHER", ["CONTEXT"]),
        createRepresentation("VM", ["RETURN"]),
      ],
      relations: [
        createMappingRelation("IF_STATEMENTS", ["IF"], statementIds),
        {
          ...createMappingRelation("BLOCK_CHILD", ["BLOCK"], ["REMOVED"]),
          type: RelationType.CONTAINS,
        },
        createMappingRelation("BLOCK_AFTER", ["BLOCK"], ["NEW_BLOCK"]),
        createMappingRelation("BLOCK_OTHER", ["BLOCK"], ["CONTEXT"]),
        createMappingRelation("X_AFTER", ["LET_X"], ["NEW_X"]),
        createMappingRelation("Y_AFTER", ["LET_Y"], ["NEW_Y"]),
        createMappingRelation("BLOCK_VM", ["NEW_BLOCK"], ["RETURN"]),
      ],
    };
    const indices = buildGraphIndices(trace);

    // Act
    const ifSelection = traverseRepresentationsBreadthFirst("IF", indices);
    const removedStatementSelection = traverseRepresentationsBreadthFirst("REMOVED", indices);

    // Assert
    expect(ifSelection.fragments).toEqual(
      new Set(["IF", "REMOVED", "LET_X", "LET_Y", "NEW_X", "NEW_Y"]),
    );
    expect(ifSelection.contextualFragments).toEqual(new Set(["BLOCK", "CONTEXT"]));
    expect(removedStatementSelection.contextualFragments).toEqual(
      new Set(["BLOCK", "NEW_BLOCK", "CONTEXT", "RETURN"]),
    );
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

  it.each([
    { branchAId: "LEFT", branchBId: "RIGHT", expectedTarget: "FROM_A" },
    { branchAId: "RIGHT", branchBId: "LEFT", expectedTarget: "FROM_B" },
  ])(
    "breaks ties between equally short routes by representation ID, reaching $expectedTarget",
    ({ branchAId, branchBId, expectedTarget }) => {
      // Arrange
      const trace = createCompetingRoutesTrace(branchAId, branchBId);
      validateCompilationTrace(trace);

      // Act
      const selection = traverseRepresentationsBreadthFirst("SELECTED", buildGraphIndices(trace));

      // Assert
      expect(selection.fragments).toEqual(new Set(["SELECTED", "A", "B", expectedTarget]));
      expect(selection.contextualFragments.size).toBe(0);
    },
  );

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

  it.each([
    { start: "SOURCE_VALUE", destinationContext: "ASM_BLOCK" },
    { start: "ASM_VALUE", destinationContext: "SOURCE_BLOCK" },
  ])(
    "prefers the direct route through AST and VM over a context shortcut from $start",
    ({ start, destinationContext }) => {
      // Arrange
      const trace: CompilationTrace = {
        optimizationSteps: [],
        representations: [
          createRepresentation("SOURCE", ["SOURCE_BLOCK", "SOURCE_VALUE"]),
          createRepresentation("AST", ["AST_VALUE"]),
          createRepresentation("VM", ["VM_VALUE"]),
          createRepresentation("ASM", ["ASM_BLOCK", "ASM_VALUE"]),
        ],
        relations: [
          {
            ...createMappingRelation("SOURCE_CHILD", ["SOURCE_BLOCK"], ["SOURCE_VALUE"]),
            type: RelationType.CONTAINS,
          },
          {
            ...createMappingRelation("ASM_CHILD", ["ASM_BLOCK"], ["ASM_VALUE"]),
            type: RelationType.CONTAINS,
          },
          createMappingRelation("BLOCK_SHORTCUT", ["SOURCE_BLOCK"], ["ASM_BLOCK"]),
          createMappingRelation("SOURCE_AST", ["SOURCE_VALUE"], ["AST_VALUE"]),
          createMappingRelation("AST_VM", ["AST_VALUE"], ["VM_VALUE"]),
          createMappingRelation("VM_ASM", ["VM_VALUE"], ["ASM_VALUE"]),
        ],
      };

      // Act
      const selection = traverseRepresentationsBreadthFirst(start, buildGraphIndices(trace));

      // Assert
      expect(selection.fragments).toEqual(
        new Set(["SOURCE_VALUE", "AST_VALUE", "VM_VALUE", "ASM_VALUE"]),
      );
      expect(selection.contextualFragments.has(destinationContext)).toBe(false);
    },
  );

  it("uses the shortest contextual route when context begins at different distances", () => {
    // Arrange
    const trace: CompilationTrace = {
      optimizationSteps: [],
      representations: [
        createRepresentation("SOURCE", ["VALUE", "SOURCE_PARENT"]),
        createRepresentation("AST", ["AST_VALUE"]),
        createRepresentation("VM", ["VM_VALUE", "VM_PARENT"]),
        createRepresentation("CONTEXT", ["CONTEXT_VALUE"]),
        createRepresentation("ASM", ["NEAR", "FAR"]),
      ],
      relations: [
        {
          ...createMappingRelation("SOURCE_CHILD", ["SOURCE_PARENT"], ["VALUE"]),
          type: RelationType.CONTAINS,
        },
        {
          ...createMappingRelation("VM_CHILD", ["VM_PARENT"], ["VM_VALUE"]),
          type: RelationType.CONTAINS,
        },
        createMappingRelation("SOURCE_AST", ["VALUE"], ["AST_VALUE"]),
        createMappingRelation("AST_VM", ["AST_VALUE"], ["VM_VALUE"]),
        createMappingRelation("VM_ASM", ["VM_PARENT"], ["FAR"]),
        createMappingRelation("SOURCE_CONTEXT", ["SOURCE_PARENT"], ["CONTEXT_VALUE"]),
        createMappingRelation("CONTEXT_ASM", ["CONTEXT_VALUE"], ["NEAR"]),
      ],
    };

    // Act
    const selection = traverseRepresentationsBreadthFirst("VALUE", buildGraphIndices(trace));

    // Assert
    expect(selection.contextualFragments).toEqual(
      new Set(["SOURCE_PARENT", "VM_PARENT", "CONTEXT_VALUE", "NEAR"]),
    );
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
    expect(traversal).toEqual({ fragments: new Set(), contextualFragments: new Set() });
  });
});

describe("Traversal through nested fragments", () => {
  const nestedRepresentation: Representation = {
    ...createRepresentation("S", ["outer", "middle", "inner", "sibling"]),
    content: {
      root: {
        fragmentId: "outer",
        label: "outer",
        children: [
          {
            fragmentId: "middle",
            label: "middle",
            children: [{ fragmentId: "inner", label: "inner", children: [] }],
          },
          { fragmentId: "sibling", label: "sibling", children: [] },
        ],
      },
    },
  };
  const representations = [
    nestedRepresentation,
    createRepresentation("X", ["x", "x2", "x3", "farX"]),
    createRepresentation("Y", ["y"]),
    createRepresentation("Z", ["z", "farZ"]),
  ];
  const containment: Relation[] = [
    {
      ...createMappingRelation("OUTER_CHILD", ["outer"], ["middle", "sibling"]),
      type: RelationType.CONTAINS,
    },
    {
      ...createMappingRelation("MIDDLE_CHILD", ["middle"], ["inner"]),
      type: RelationType.CONTAINS,
    },
  ];

  it.each(["outgoing", "incoming"])(
    "keeps all %s targets of the nearest ancestor per destination",
    (direction) => {
      // Arrange
      const mappings = [
        createMappingRelation("INNER_Z", ["inner"], ["z"]),
        createMappingRelation("MIDDLE_X", ["middle"], ["x", "x2"]),
        createMappingRelation("MIDDLE_X3", ["middle"], ["x3"]),
        createMappingRelation("OUTER_XYZ", ["outer"], ["farX", "y", "farZ"]),
      ];
      const trace: CompilationTrace = {
        optimizationSteps: [],
        representations,
        relations: [
          ...containment,
          ...mappings.map((relation) =>
            direction === "outgoing"
              ? relation
              : {
                  ...relation,
                  sources: relation.targets,
                  targets: relation.sources,
                },
          ),
        ],
      };
      validateCompilationTrace(trace);

      // Act
      const selection = traverseRepresentationsBreadthFirst("inner", buildGraphIndices(trace));

      // Assert
      expect(selection.fragments).toEqual(new Set(["inner", "z"]));
      expect(selection.contextualFragments).toEqual(
        new Set(["middle", "x", "x2", "x3", "outer", "y"]),
      );
    },
  );

  it("keeps the first output per destination on each branch, including sibling outputs", () => {
    // Arrange
    const trace: CompilationTrace = {
      optimizationSteps: [],
      representations,
      relations: [
        ...containment,
        createMappingRelation("OUTER_Z", ["outer"], ["z"]),
        createMappingRelation("MIDDLE_X", ["middle"], ["x"]),
        createMappingRelation("SIBLING_X", ["sibling"], ["x2"]),
        createMappingRelation("INNER_XYZ", ["inner"], ["farX", "y", "farZ"]),
      ],
    };
    validateCompilationTrace(trace);

    // Act
    const selection = traverseRepresentationsBreadthFirst("outer", buildGraphIndices(trace));

    // Assert
    expect(selection.fragments).toEqual(
      new Set(["outer", "z", "middle", "x", "inner", "y", "sibling", "x2"]),
    );
    expect(selection.contextualFragments.size).toBe(0);
  });

  it("uses the nearest input and output ancestors independently for the same representation", () => {
    const trace: CompilationTrace = {
      optimizationSteps: [],
      representations,
      relations: [
        ...containment,
        createMappingRelation("MIDDLE_X", ["middle"], ["x"]),
        createMappingRelation("X2_OUTER", ["x2"], ["outer"]),
      ],
    };
    validateCompilationTrace(trace);

    const selection = traverseRepresentationsBreadthFirst("inner", buildGraphIndices(trace));

    expect(selection.fragments).toEqual(new Set(["inner"]));
    expect(selection.contextualFragments).toEqual(new Set(["middle", "outer", "x", "x2"]));
  });

  it("uses parent context only for destinations missing from the children's output", () => {
    const trace: CompilationTrace = {
      optimizationSteps: [],
      representations,
      relations: [
        ...containment,
        createMappingRelation("INNER_X", ["inner"], ["x"]),
        createMappingRelation("OUTER_XY", ["outer"], ["farX", "y"]),
      ],
    };
    validateCompilationTrace(trace);

    const selection = traverseRepresentationsBreadthFirst("middle", buildGraphIndices(trace));

    expect(selection.fragments).toEqual(new Set(["middle", "inner", "x"]));
    expect(selection.contextualFragments).toEqual(new Set(["outer", "y"]));
  });

  it("prefers a longer direct path over a queued parent mapping", () => {
    // Arrange
    const trace: CompilationTrace = {
      optimizationSteps: [],
      representations: [...representations, createRepresentation("T", ["direct", "context"])],
      relations: [
        ...containment,
        createMappingRelation("INNER_X", ["inner"], ["x"]),
        createMappingRelation("X_DIRECT", ["x"], ["direct"]),
        createMappingRelation("MIDDLE_CONTEXT", ["middle"], ["context"]),
      ],
    };
    validateCompilationTrace(trace);

    // Act
    const selection = traverseRepresentationsBreadthFirst("inner", buildGraphIndices(trace));

    // Assert
    expect(selection.fragments).toEqual(new Set(["inner", "x", "direct"]));
    expect(selection.contextualFragments).toEqual(new Set(["middle"]));
  });
});
