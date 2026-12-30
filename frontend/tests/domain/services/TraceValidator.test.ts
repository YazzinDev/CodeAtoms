import { describe, expect, it } from "vitest";
import type { CompilationTrace } from "../../../src/domain/model/compilation/CompilationTrace";
import type { Relation } from "../../../src/domain/model/relation/Relation";
import type { FragmentTextMapping } from "../../../src/domain/model/representation/content/FragmentTextMapping";
import type { TreeNode } from "../../../src/domain/model/representation/content/TreeNode";
import { AstFragmentType } from "../../../src/domain/model/fragment/AstFragmentType";
import { JackFragmentType } from "../../../src/domain/model/fragment/JackFragmentType";
import { RelationType } from "../../../src/domain/model/relation/RelationType";
import {
  checkCompilationTrace,
  TraceValidationException,
  validateCompilationTrace,
  ValidationErrorCode,
} from "../../../src/domain/services/TraceValidator";
import { deepTreeTrace } from "../../fixtures/tree/largeTrees";
import { demoTrace } from "../../fixtures/demo/demoTrace";
import { demoTraceFull } from "../../fixtures/demo/demoTraceFull";
import { createBaseTrace, createEliminationTrace } from "../fixtures/GraphTestData";

/** Keeps invalid relation scenarios explicit while supplying fresh endpoint sets. */
function relation(
  type: RelationType,
  sources: string[],
  targets: string[],
  relationId = "invalid-relation",
): Relation {
  return { id: relationId, type, sources: new Set(sources), targets: new Set(targets) };
}

/** Reports the complete validation result when a required diagnostic is absent. */
function expectValidationErrors(
  result: ReturnType<typeof checkCompilationTrace>,
  ...codes: ValidationErrorCode[]
) {
  expect(result).toMatchObject({
    isValid: false,
    errors: expect.arrayContaining(codes.map((code) => expect.objectContaining({ code }))),
  });
}

/** The two parent ranges leave the middle character outside the parent. */
function textTrace(childMappings: FragmentTextMapping[]): CompilationTrace {
  return {
    optimizationSteps: [],
    representations: [
      {
        id: "JACK",
        displayName: "Jack",
        sources: [],
        fragments: [
          { id: "parent", type: JackFragmentType.BINARY_EXPRESSION },
          { id: "child", type: JackFragmentType.INTEGER_CONSTANT },
        ],
        content: {
          text: "2+3",
          lineNumberMappings: [],
          fragmentTextMappings: [
            {
              fragmentId: "parent",
              ranges: [
                { startOffset: 0, endOffset: 0 },
                { startOffset: 2, endOffset: 2 },
              ],
            },
            ...childMappings,
          ],
        },
      },
    ],
    relations: [relation(RelationType.CONTAINS, ["parent"], ["child"], "contains")],
  };
}

describe("Trace validation", () => {
  it("checks a 10,000-deep tree and its containment edges without exhausting the call stack", () => {
    // Arrange
    const trace = deepTreeTrace(10_000);

    // Act
    const validation = checkCompilationTrace(trace);

    // Assert
    expect(validation).toEqual({ isValid: true, errors: [] });
  });

  it.each([
    { scenario: "assignment demo", trace: demoTrace },
    { scenario: "optimization demo", trace: demoTraceFull },
    { scenario: "unreachable code elimination", trace: createEliminationTrace() },
  ])("accepts the $scenario", ({ trace }) => {
    // Arrange
    const candidateTrace = structuredClone(trace);

    // Act
    const validation = checkCompilationTrace(candidateTrace);
    validateCompilationTrace(candidateTrace);

    // Assert
    expect(validation).toEqual({ isValid: true, errors: [] });
  });

  it("reports duplicate representation IDs", () => {
    // Arrange
    const trace = createBaseTrace();
    const duplicate = { ...trace.representations[1], id: trace.representations[0].id };
    const invalidTrace = { ...trace, representations: [trace.representations[0], duplicate] };

    // Act
    const validation = checkCompilationTrace(invalidTrace);

    // Assert
    expectValidationErrors(validation, ValidationErrorCode.DUPLICATE_REPRESENTATION_ID);
  });

  it("reports duplicate fragment IDs across representations", () => {
    // Arrange
    const trace = createBaseTrace();
    const duplicate = {
      ...trace.representations[1],
      fragments: trace.representations[0].fragments,
    };
    const invalidTrace = { ...trace, representations: [trace.representations[0], duplicate] };

    // Act
    const validation = checkCompilationTrace(invalidTrace);

    // Assert
    expectValidationErrors(validation, ValidationErrorCode.DUPLICATE_FRAGMENT_ID);
  });

  it("reports duplicate relation IDs", () => {
    // Arrange
    const trace = createBaseTrace();
    const invalidTrace = { ...trace, relations: [...trace.relations, { ...trace.relations[0] }] };

    // Act
    const validation = checkCompilationTrace(invalidTrace);

    // Assert
    expectValidationErrors(validation, ValidationErrorCode.DUPLICATE_RELATION_ID);
  });

  it.each(["J_LEFT", "REP_AST"])("rejects a relation reusing the ID %s", (id) => {
    const trace = createBaseTrace();
    const relations = trace.relations.map((entry) =>
      entry.id === "R_EXPR" ? { ...entry, id } : entry,
    );

    const validation = checkCompilationTrace({ ...trace, relations });

    expectValidationErrors(validation, ValidationErrorCode.DUPLICATE_RELATION_ID);
  });

  it("rejects a fragment reusing a representation ID", () => {
    const trace = createBaseTrace();
    const [jack, ast] = trace.representations;

    const validation = checkCompilationTrace({
      ...trace,
      representations: [{ ...jack, id: "A_LEFT" }, ast],
    });

    expectValidationErrors(validation, ValidationErrorCode.DUPLICATE_FRAGMENT_ID);
  });

  it.each([
    {
      rule: "single containment source",
      type: RelationType.CONTAINS,
      sources: ["J_EXPR", "J_LEFT"],
      targets: ["J_RIGHT"],
      code: ValidationErrorCode.INVALID_CONTAINS_SOURCE_COUNT,
    },
    {
      rule: "nonempty containment targets",
      type: RelationType.CONTAINS,
      sources: ["J_EXPR"],
      targets: [],
      code: ValidationErrorCode.INVALID_CONTAINS_TARGET_COUNT,
    },
    {
      rule: "containment within one representation",
      type: RelationType.CONTAINS,
      sources: ["J_EXPR"],
      targets: ["A_LEFT"],
      code: ValidationErrorCode.CROSS_REPRESENTATION_CONTAINS,
    },
    {
      rule: "nonempty transformation sources",
      type: RelationType.MAPS_TO,
      sources: [],
      targets: ["A_EXPR"],
      code: ValidationErrorCode.EMPTY_RELATION_SOURCES,
    },
    {
      rule: "nonempty mapping targets",
      type: RelationType.MAPS_TO,
      sources: ["J_EXPR"],
      targets: [],
      code: ValidationErrorCode.EMPTY_RELATION_TARGETS,
    },
    {
      rule: "transformation between representations",
      type: RelationType.MAPS_TO,
      sources: ["J_LEFT"],
      targets: ["J_RIGHT"],
      code: ValidationErrorCode.SELF_TRANSFORMATION,
    },
  ])("enforces $rule", ({ type, sources, targets, code }) => {
    // Arrange
    const invalidTrace = {
      ...createBaseTrace(),
      relations: [relation(type, sources, targets)],
    };

    // Act
    const validation = checkCompilationTrace(invalidTrace);

    // Assert
    expectValidationErrors(validation, code);
  });

  it("reports both unknown endpoints in one relation", () => {
    // Arrange
    const invalidTrace = {
      ...createBaseTrace(),
      relations: [relation(RelationType.MAPS_TO, ["missing-source"], ["missing-target"])],
    };

    // Act
    const validation = checkCompilationTrace(invalidTrace);

    // Assert
    expectValidationErrors(
      validation,
      ValidationErrorCode.UNKNOWN_RELATION_SOURCE,
      ValidationErrorCode.UNKNOWN_RELATION_TARGET,
    );
  });

  it("requires a single containment parent", () => {
    // Arrange
    const invalidTrace = {
      ...createBaseTrace(),
      relations: [
        relation(RelationType.CONTAINS, ["J_EXPR"], ["J_LEFT"], "first-parent"),
        relation(RelationType.CONTAINS, ["J_OP"], ["J_LEFT"], "second-parent"),
      ],
    };

    // Act
    const validation = checkCompilationTrace(invalidTrace);

    // Assert
    expectValidationErrors(validation, ValidationErrorCode.MULTIPLE_CONTAINS_PARENTS);
  });

  it("detects a containment cycle", () => {
    // Arrange
    const invalidTrace = {
      ...createBaseTrace(),
      relations: [
        relation(RelationType.CONTAINS, ["J_EXPR"], ["J_LEFT"], "forward"),
        relation(RelationType.CONTAINS, ["J_LEFT"], ["J_EXPR"], "backward"),
      ],
    };

    // Act
    const validation = checkCompilationTrace(invalidTrace);

    // Assert
    expectValidationErrors(validation, ValidationErrorCode.CYCLIC_CONTAINMENT_HIERARCHY);
  });

  it("rejects a child with one range in a gap between parent ranges", () => {
    const trace = textTrace([
      {
        fragmentId: "child",
        ranges: [
          { startOffset: 0, endOffset: 0 },
          { startOffset: 1, endOffset: 1 },
        ],
      },
    ]);

    const validation = checkCompilationTrace(trace);

    expectValidationErrors(validation, ValidationErrorCode.CHILD_RANGE_OUTSIDE_PARENT);
  });

  it("accepts child ranges covered by separate inclusive parent ranges", () => {
    const trace = textTrace([
      {
        fragmentId: "child",
        ranges: [
          { startOffset: 0, endOffset: 0 },
          { startOffset: 2, endOffset: 2 },
        ],
      },
    ]);

    const validation = checkCompilationTrace(trace);

    expect(validation).toEqual({ isValid: true, errors: [] });
  });

  it("rejects a fragment without a range or line number", () => {
    const trace = textTrace([]);

    const validation = checkCompilationTrace(trace);

    expectValidationErrors(validation, ValidationErrorCode.MISSING_TEXT_MAPPING);
  });

  it("accepts a child mapped only to a line number", () => {
    const trace = textTrace([]);
    const [jack] = trace.representations;
    const content = {
      ...jack.content,
      lineNumberMappings: [{ fragmentId: "child", lineNumber: 1 }],
    };

    const validation = checkCompilationTrace({ ...trace, representations: [{ ...jack, content }] });

    expect(validation).toEqual({ isValid: true, errors: [] });
  });

  it("rejects an empty range list", () => {
    const trace = textTrace([{ fragmentId: "child", ranges: [] }]);

    const validation = checkCompilationTrace(trace);

    expectValidationErrors(validation, ValidationErrorCode.EMPTY_TEXT_RANGES);
  });

  it("rejects separate text mappings for the same fragment", () => {
    const trace = textTrace([
      { fragmentId: "child", ranges: [{ startOffset: 0, endOffset: 0 }] },
      { fragmentId: "child", ranges: [{ startOffset: 2, endOffset: 2 }] },
    ]);

    const validation = checkCompilationTrace(trace);

    expectValidationErrors(validation, ValidationErrorCode.DUPLICATE_TEXT_MAPPING);
  });

  it.each([
    { scenario: "negative start", startOffset: -1, endOffset: 2 },
    { scenario: "inverted bounds", startOffset: 2, endOffset: 1 },
    { scenario: "end outside text", startOffset: 0, endOffset: 3 },
  ])("rejects a text range with $scenario", ({ startOffset, endOffset }) => {
    // Arrange
    const trace = createBaseTrace();
    const invalidTrace = {
      ...trace,
      representations: [
        {
          ...trace.representations[0],
          content: {
            text: "abc",
            lineNumberMappings: [],
            fragmentTextMappings: [{ fragmentId: "J_EXPR", ranges: [{ startOffset, endOffset }] }],
          },
        },
        trace.representations[1],
      ],
    };

    // Act
    const validation = checkCompilationTrace(invalidTrace);

    // Assert
    expectValidationErrors(validation, ValidationErrorCode.INVALID_TEXT_RANGE);
    expect(
      validation.errors.filter((error) => error.code === ValidationErrorCode.INVALID_TEXT_RANGE),
    ).toHaveLength(1);
  });

  it("rejects text mappings to undeclared fragments", () => {
    // Arrange
    const trace = createBaseTrace();
    const invalidTrace = {
      ...trace,
      representations: [
        {
          ...trace.representations[0],
          content: {
            text: "abc",
            lineNumberMappings: [],
            fragmentTextMappings: [
              { fragmentId: "missing", ranges: [{ startOffset: 0, endOffset: 2 }] },
            ],
          },
        },
        trace.representations[1],
      ],
    };

    // Act
    const validation = checkCompilationTrace(invalidTrace);

    // Assert
    expectValidationErrors(validation, ValidationErrorCode.FRAGMENT_NOT_IN_REPRESENTATION);
  });

  it("rejects a line mapping outside the document", () => {
    const trace = createBaseTrace();
    const invalidTrace = {
      ...trace,
      representations: [
        {
          ...trace.representations[0],
          content: {
            text: "first\nsecond",
            fragmentTextMappings: [],
            lineNumberMappings: [{ fragmentId: "J_EXPR", lineNumber: 3 }],
          },
        },
        trace.representations[1],
      ],
    };

    const validation = checkCompilationTrace(invalidTrace);

    expectValidationErrors(validation, ValidationErrorCode.INVALID_LINE_NUMBER_MAPPING);
  });

  it("rejects line mappings to undeclared fragments", () => {
    const trace = createBaseTrace();
    const invalidTrace = {
      ...trace,
      representations: [
        {
          ...trace.representations[0],
          content: {
            text: "first",
            fragmentTextMappings: [],
            lineNumberMappings: [{ fragmentId: "missing", lineNumber: 1 }],
          },
        },
        trace.representations[1],
      ],
    };

    const validation = checkCompilationTrace(invalidTrace);

    expectValidationErrors(validation, ValidationErrorCode.FRAGMENT_NOT_IN_REPRESENTATION);
  });

  it("rejects a missing CONTAINS edge for a direct tree child", () => {
    const trace = createBaseTrace();
    const relations = trace.relations.map((entry) =>
      entry.id === "R_A_CONTAINS" ? { ...entry, targets: new Set(["A_OP", "A_RIGHT"]) } : entry,
    );

    const validation = checkCompilationTrace({ ...trace, relations });

    expectValidationErrors(validation, ValidationErrorCode.TREE_CONTAINMENT_MISMATCH);
  });

  it("rejects a tree fragment without a node", () => {
    const trace = createBaseTrace();
    const [jack, ast] = trace.representations;
    const fragments = [
      ...ast.fragments,
      { id: "unused", type: AstFragmentType.INTEGER_CONSTANT_NODE },
    ];

    const validation = checkCompilationTrace({
      ...trace,
      representations: [jack, { ...ast, fragments }],
    });

    expectValidationErrors(validation, ValidationErrorCode.MISSING_TREE_NODE);
  });

  it("rejects a fragment repeated on separate tree branches", () => {
    const trace = createBaseTrace();
    const [jack, ast] = trace.representations;
    if (!("root" in ast.content)) {
      throw new Error("Expected AST content");
    }
    const root = ast.content.root;
    const repeated = { ...root.children[0] };
    const content = { root: { ...root, children: [...root.children, repeated] } };

    const validation = checkCompilationTrace({
      ...trace,
      representations: [jack, { ...ast, content }],
    });

    expectValidationErrors(validation, ValidationErrorCode.DUPLICATE_TREE_NODE);
  });

  it("rejects tree nodes not declared as fragments", () => {
    // Arrange
    const trace = createBaseTrace();
    const invalidTrace = {
      ...trace,
      representations: [
        trace.representations[0],
        {
          ...trace.representations[1],
          content: { root: { fragmentId: "missing", label: "Root", children: [] } },
        },
      ],
    };

    // Act
    const validation = checkCompilationTrace(invalidTrace);

    // Assert
    expectValidationErrors(validation, ValidationErrorCode.TREE_NODE_NOT_IN_FRAGMENTS);
  });

  it("detects a cycle in tree content", () => {
    // Arrange
    const child: TreeNode & { children: TreeNode[] } = {
      fragmentId: "child",
      label: "Child",
      children: [],
    };
    const parent: TreeNode = { fragmentId: "parent", label: "Parent", children: [child] };
    child.children.push(parent);
    const trace = createBaseTrace();
    const invalidTrace: CompilationTrace = {
      optimizationSteps: [],
      relations: [],
      representations: [
        {
          ...trace.representations[1],
          content: { root: parent },
          fragments: [
            { id: "parent", type: AstFragmentType.STATEMENT_BLOCK_NODE },
            { id: "child", type: AstFragmentType.STATEMENT_BLOCK_NODE },
          ],
        },
      ],
    };

    // Act
    const validation = checkCompilationTrace(invalidTrace);

    // Assert
    expectValidationErrors(validation, ValidationErrorCode.CYCLIC_TREE_NODE_HIERARCHY);
  });

  it("throws an exception carrying all validation diagnostics", () => {
    // Arrange
    const invalidTrace: CompilationTrace = {
      optimizationSteps: [],
      representations: [],
      relations: [relation(RelationType.MAPS_TO, [], [])],
    };

    // Act
    let validationFailure: unknown;
    try {
      validateCompilationTrace(invalidTrace);
    } catch (error) {
      validationFailure = error;
    }

    // Assert
    expect(validationFailure).toBeInstanceOf(TraceValidationException);
    expect(validationFailure).toEqual(
      expect.objectContaining({
        message: expect.stringContaining("CompilationTrace validation failed"),
        errors: expect.arrayContaining([
          expect.objectContaining({ code: ValidationErrorCode.EMPTY_RELATION_SOURCES }),
          expect.objectContaining({ code: ValidationErrorCode.EMPTY_RELATION_TARGETS }),
        ]),
      }),
    );
  });
});
