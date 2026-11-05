import { describe, expect, it } from "vitest";
import { getNextSelectedFragmentId } from "../../../src/application/services/FragmentSelectionService";
import type { FragmentId } from "../../../src/domain/model/fragment/FragmentId";
import { RelationType } from "../../../src/domain/model/relation/RelationType";
import type { Relation } from "../../../src/domain/model/relation/Relation";
import { buildGraphIndices } from "../../../src/domain/services/GraphIndexBuilder";
import type { GraphIndices } from "../../../src/domain/services/GraphIndices";
import { GraphTestData } from "../../domain/fixtures/GraphTestData";

// V_LET contains V_TARGET and V_VALUE. V_TARGET contains individual VM instructions.
const parentByFragmentId: ReadonlyMap<FragmentId, FragmentId> = new Map([
  ["V_ARRAY_BASE", "V_TARGET"],
  ["V_INDEX", "V_TARGET"],
  ["V_ADDRESS_ADD", "V_TARGET"],
  ["V_SAVE_VALUE", "V_TARGET"],
  ["V_SET_POINTER", "V_TARGET"],
  ["V_RESTORE_VALUE", "V_TARGET"],
  ["V_WRITE_ELEMENT", "V_TARGET"],
  ["V_TARGET", "V_LET"],
  ["V_VALUE", "V_LET"],
  ["A_TARGET", "A_LET"],
]);

describe("getNextSelectedFragmentId", () => {
  it("follows multiple transformations until a source has a parent", () => {
    // Arrange
    const baseIndices: GraphIndices = buildGraphIndices(GraphTestData.createBaseTrace());
    const firstTransformation: Relation = {
      id: "R_FIRST",
      type: RelationType.MAPS_TO,
      sources: new Set<FragmentId>(["J_OP"]),
      targets: new Set<FragmentId>(["INTERMEDIATE"]),
    };
    const secondTransformation: Relation = {
      id: "R_SECOND",
      type: RelationType.OPTIMIZED_TO,
      sources: new Set<FragmentId>(["INTERMEDIATE"]),
      targets: new Set<FragmentId>(["A_EXPR"]),
    };
    const graphIndices: GraphIndices = {
      ...baseIndices,
      incomingRelations: new Map([
        ["A_EXPR", [secondTransformation]],
        ["INTERMEDIATE", [firstTransformation]],
      ]),
    };

    // Act
    const selectionFromRoot = getNextSelectedFragmentId(
      "A_EXPR",
      "A_EXPR",
      graphIndices.parentByFragmentId,
      undefined,
      graphIndices,
    );

    // Assert
    expect(selectionFromRoot).toBe("J_EXPR");
  });

  it("keeps the selection when different transformation paths lead to different parents", () => {
    // Arrange
    const baseIndices: GraphIndices = buildGraphIndices(GraphTestData.createBaseTrace());
    const directTransformation: Relation = {
      id: "R_DIRECT",
      type: RelationType.MAPS_TO,
      sources: new Set<FragmentId>(["J_OP", "INTERMEDIATE"]),
      targets: new Set<FragmentId>(["A_EXPR"]),
    };
    const earlierTransformation: Relation = {
      id: "R_EARLIER",
      type: RelationType.MAPS_TO,
      sources: new Set<FragmentId>(["OTHER_SOURCE"]),
      targets: new Set<FragmentId>(["INTERMEDIATE"]),
    };
    const graphIndices: GraphIndices = {
      ...baseIndices,
      parentByFragmentId: new Map([
        ...baseIndices.parentByFragmentId,
        ["OTHER_SOURCE", "OTHER_PARENT"],
      ]),
      incomingRelations: new Map([
        ["A_EXPR", [directTransformation]],
        ["INTERMEDIATE", [earlierTransformation]],
      ]),
    };

    // Act
    const selectionFromRoot = getNextSelectedFragmentId(
      "A_EXPR",
      "A_EXPR",
      graphIndices.parentByFragmentId,
      undefined,
      graphIndices,
    );

    // Assert
    expect(selectionFromRoot).toBe("A_EXPR");
  });

  it.each([RelationType.MAPS_TO, RelationType.OPTIMIZED_TO])(
    "expands an AST root through its directly related JACK parent for %s",
    (relationType: RelationType) => {
      // Arrange
      const baseIndices: GraphIndices = buildGraphIndices(GraphTestData.createBaseTrace());
      const transformation: Relation = {
        id: "R_SOURCE",
        type: relationType,
        sources: new Set<FragmentId>(["J_OP"]),
        targets: new Set<FragmentId>(["A_EXPR"]),
      };
      const graphIndices: GraphIndices = {
        ...baseIndices,
        incomingRelations: new Map([["A_EXPR", [transformation]]]),
      };

      // Act
      const selectionFromRoot = getNextSelectedFragmentId(
        "A_EXPR",
        "A_EXPR",
        graphIndices.parentByFragmentId,
        undefined,
        graphIndices,
      );
      const selectionFromRelatedSource = getNextSelectedFragmentId(
        "J_OP",
        "A_EXPR",
        graphIndices.parentByFragmentId,
        new Set<FragmentId>(["A_EXPR", "J_OP"]),
        graphIndices,
      );

      // Assert
      expect(selectionFromRoot).toBe("J_EXPR");
      expect(selectionFromRelatedSource).toBe("J_EXPR");
    },
  );

  it("selects the AST expression when its JACK source fragments belong to different parents", () => {
    // Arrange
    const baseIndices: GraphIndices = buildGraphIndices(GraphTestData.createBaseTrace());
    const transformation: Relation = {
      id: "R_AMBIGUOUS",
      type: RelationType.MAPS_TO,
      sources: new Set<FragmentId>(["J_OP", "OTHER_SOURCE"]),
      targets: new Set<FragmentId>(["A_EXPR"]),
    };
    const graphIndices: GraphIndices = {
      ...baseIndices,
      parentByFragmentId: new Map([
        ...baseIndices.parentByFragmentId,
        ["OTHER_SOURCE", "OTHER_PARENT"],
      ]),
      incomingRelations: new Map([["A_EXPR", [transformation]]]),
    };

    // Act
    const selectionFromRoot = getNextSelectedFragmentId(
      "A_EXPR",
      "A_EXPR",
      graphIndices.parentByFragmentId,
      undefined,
      graphIndices,
    );
    const selectionFromRelatedSource = getNextSelectedFragmentId(
      "J_OP",
      "A_EXPR",
      graphIndices.parentByFragmentId,
      new Set<FragmentId>(["A_EXPR", "J_OP", "OTHER_SOURCE"]),
      graphIndices,
    );

    // Assert
    expect(selectionFromRoot).toBe("A_EXPR");
    expect(selectionFromRelatedSource).toBe("A_EXPR");
  });

  it("does not expand through the parent of a related target", () => {
    // Arrange
    const baseIndices: GraphIndices = buildGraphIndices(GraphTestData.createBaseTrace());
    const graphIndices: GraphIndices = {
      ...baseIndices,
      parentByFragmentId: new Map(
        [...baseIndices.parentByFragmentId].filter(([fragmentId]) => fragmentId !== "J_OP"),
      ),
    };

    // Act
    const selectionFromRoot = getNextSelectedFragmentId(
      "A_OP",
      "J_OP",
      graphIndices.parentByFragmentId,
      new Set<FragmentId>(["J_OP", "A_OP"]),
      graphIndices,
    );

    // Assert
    expect(selectionFromRoot).toBe("J_OP");
  });

  it.each([
    {
      scenario: "selects a fragment without an existing selection",
      clicked: "V_INDEX",
      selected: null,
      expected: "V_INDEX",
    },
    {
      scenario: "expands a selected leaf",
      clicked: "V_INDEX",
      selected: "V_INDEX",
      expected: "V_TARGET",
    },
    {
      scenario: "expands the selected subtree when a different child is clicked",
      clicked: "V_ADDRESS_ADD",
      selected: "V_TARGET",
      expected: "V_LET",
    },
    {
      scenario: "expands the selected fragment itself",
      clicked: "V_TARGET",
      selected: "V_TARGET",
      expected: "V_LET",
    },
    {
      scenario: "selects a fragment outside the selected subtree",
      clicked: "V_VALUE",
      selected: "V_TARGET",
      expected: "V_VALUE",
    },
    {
      scenario: "selects a different leaf",
      clicked: "V_ARRAY_BASE",
      selected: "V_INDEX",
      expected: "V_ARRAY_BASE",
    },
    {
      scenario: "keeps the root when it has no parent",
      clicked: "V_WRITE_ELEMENT",
      selected: "V_LET",
      expected: "V_LET",
    },
    {
      scenario: "selects an unrelated representation fragment",
      clicked: "J_TARGET",
      selected: "V_TARGET",
      expected: "J_TARGET",
    },
  ])("$scenario", ({ clicked, selected, expected }) => {
    // Arrange
    const parents = new Map(parentByFragmentId);

    // Act
    const selectedFragmentId = getNextSelectedFragmentId(clicked, selected, parents);

    // Assert
    expect(selectedFragmentId).toBe(expected);
  });

  it("expands from the current selection when a child of a cross-stage related fragment is clicked", () => {
    // Arrange
    const selectedRelatedFragmentIds: ReadonlySet<FragmentId> = new Set([
      "A_TARGET",
      "V_TARGET",
      "J_TARGET",
    ]);

    // Act
    const nextSelectedFragmentId: FragmentId = getNextSelectedFragmentId(
      "V_ARRAY_BASE",
      "A_TARGET",
      parentByFragmentId,
      selectedRelatedFragmentIds,
    );

    // Assert
    expect(nextSelectedFragmentId).toBe("A_LET");
  });

  it("starts a new selection when an unrelated cross-stage fragment is clicked", () => {
    // Arrange
    const selectedRelatedFragmentIds: ReadonlySet<FragmentId> = new Set([
      "A_TARGET",
      "V_TARGET",
      "J_TARGET",
    ]);

    // Act
    const nextSelectedFragmentId: FragmentId = getNextSelectedFragmentId(
      "V_VALUE",
      "A_TARGET",
      parentByFragmentId,
      selectedRelatedFragmentIds,
    );

    // Assert
    expect(nextSelectedFragmentId).toBe("V_VALUE");
  });

  it("starts a new selection when a sibling leaf is clicked whose parent is only contextual (not in direct relations)", () => {
    // Arrange
    const selectedDirectFragmentIds: ReadonlySet<FragmentId> = new Set([
      "V_ARRAY_BASE",
      "H_ARRAY_BASE",
      "B_ARRAY_BASE",
    ]);

    // Act
    const nextSelectedFragmentId: FragmentId = getNextSelectedFragmentId(
      "V_INDEX",
      "V_ARRAY_BASE",
      parentByFragmentId,
      selectedDirectFragmentIds,
    );

    // Assert
    expect(nextSelectedFragmentId).toBe("V_INDEX");
  });
});
