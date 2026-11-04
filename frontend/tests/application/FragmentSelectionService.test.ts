import { describe, expect, it } from "vitest";
import { getNextSelectedFragmentId } from "../../src/application/services/FragmentSelectionService";
import type { FragmentId } from "../../src/domain/model/fragment/FragmentId";
import { RelationType } from "../../src/domain/model/relation/RelationType";
import type { Relation } from "../../src/domain/model/relation/Relation";
import { buildGraphIndices } from "../../src/domain/services/GraphIndexBuilder";
import type { GraphIndices } from "../../src/domain/services/GraphIndices";
import { GraphTestData } from "../domain/fixtures/GraphTestData";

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

    expect(
      getNextSelectedFragmentId(
        "A_EXPR",
        "A_EXPR",
        graphIndices.parentByFragmentId,
        undefined,
        graphIndices,
      ),
    ).toBe("J_EXPR");
  });

  it("keeps the selection when different transformation paths lead to different parents", () => {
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

    expect(
      getNextSelectedFragmentId(
        "A_EXPR",
        "A_EXPR",
        graphIndices.parentByFragmentId,
        undefined,
        graphIndices,
      ),
    ).toBe("A_EXPR");
  });

  it.each([RelationType.MAPS_TO, RelationType.OPTIMIZED_TO])(
    "expands an AST root through its directly related JACK parent for %s",
    (relationType: RelationType) => {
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

      expect(
        getNextSelectedFragmentId(
          "A_EXPR",
          "A_EXPR",
          graphIndices.parentByFragmentId,
          undefined,
          graphIndices,
        ),
      ).toBe("J_EXPR");
      expect(
        getNextSelectedFragmentId(
          "J_OP",
          "A_EXPR",
          graphIndices.parentByFragmentId,
          new Set<FragmentId>(["A_EXPR", "J_OP"]),
          graphIndices,
        ),
      ).toBe("J_EXPR");
    },
  );

  it("keeps the root selected when direct sources have different parents", () => {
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

    expect(
      getNextSelectedFragmentId(
        "A_EXPR",
        "A_EXPR",
        graphIndices.parentByFragmentId,
        undefined,
        graphIndices,
      ),
    ).toBe("A_EXPR");
    expect(
      getNextSelectedFragmentId(
        "J_OP",
        "A_EXPR",
        graphIndices.parentByFragmentId,
        new Set<FragmentId>(["A_EXPR", "J_OP", "OTHER_SOURCE"]),
        graphIndices,
      ),
    ).toBe("A_EXPR");
  });

  it("does not expand through the parent of a related target", () => {
    const baseIndices: GraphIndices = buildGraphIndices(GraphTestData.createBaseTrace());
    const graphIndices: GraphIndices = {
      ...baseIndices,
      parentByFragmentId: new Map(
        [...baseIndices.parentByFragmentId].filter(([fragmentId]) => fragmentId !== "J_OP"),
      ),
    };

    expect(
      getNextSelectedFragmentId(
        "A_OP",
        "J_OP",
        graphIndices.parentByFragmentId,
        new Set<FragmentId>(["J_OP", "A_OP"]),
        graphIndices,
      ),
    ).toBe("J_OP");
  });

  it("selects the clicked fragment when there is no selection", () => {
    const selectedFragmentId: FragmentId = getNextSelectedFragmentId(
      "V_INDEX",
      null,
      parentByFragmentId,
    );

    expect(selectedFragmentId).toBe("V_INDEX");
  });

  it("expands from the current selection even when a different child is clicked", () => {
    let selectedFragmentId: FragmentId | null = null;

    selectedFragmentId = getNextSelectedFragmentId(
      "V_INDEX",
      selectedFragmentId,
      parentByFragmentId,
    );
    expect(selectedFragmentId).toBe("V_INDEX");

    selectedFragmentId = getNextSelectedFragmentId(
      "V_INDEX",
      selectedFragmentId,
      parentByFragmentId,
    );
    expect(selectedFragmentId).toBe("V_TARGET");

    // The click changed from V_INDEX to V_ADDRESS_ADD, but stays inside V_TARGET.
    selectedFragmentId = getNextSelectedFragmentId(
      "V_ADDRESS_ADD",
      selectedFragmentId,
      parentByFragmentId,
    );
    expect(selectedFragmentId).toBe("V_LET");
  });

  it("expands when the selected fragment itself is clicked", () => {
    const selectedFragmentId: FragmentId = getNextSelectedFragmentId(
      "V_TARGET",
      "V_TARGET",
      parentByFragmentId,
    );

    expect(selectedFragmentId).toBe("V_LET");
  });

  it("starts a new selection when a fragment outside the selected subtree is clicked", () => {
    const selectedFragmentId: FragmentId = getNextSelectedFragmentId(
      "V_VALUE",
      "V_TARGET",
      parentByFragmentId,
    );

    expect(selectedFragmentId).toBe("V_VALUE");
  });

  it("starts a new selection when another leaf is clicked", () => {
    const selectedFragmentId: FragmentId = getNextSelectedFragmentId(
      "V_ARRAY_BASE",
      "V_INDEX",
      parentByFragmentId,
    );

    expect(selectedFragmentId).toBe("V_ARRAY_BASE");
  });

  it("keeps the root selection when there is no higher parent", () => {
    const selectedFragmentId: FragmentId = getNextSelectedFragmentId(
      "V_WRITE_ELEMENT",
      "V_LET",
      parentByFragmentId,
    );

    expect(selectedFragmentId).toBe("V_LET");
  });

  it("does not incorrectly expand across different representation trees without relations", () => {
    const selectedFragmentId: FragmentId = getNextSelectedFragmentId(
      "J_TARGET",
      "V_TARGET",
      parentByFragmentId,
    );

    expect(selectedFragmentId).toBe("J_TARGET");
  });

  it("expands from the current selection when a child of a cross-stage related fragment is clicked", () => {
    const selectedRelatedFragmentIds: ReadonlySet<FragmentId> = new Set([
      "A_TARGET",
      "V_TARGET",
      "J_TARGET",
    ]);

    const nextSelectedFragmentId: FragmentId = getNextSelectedFragmentId(
      "V_ARRAY_BASE",
      "A_TARGET",
      parentByFragmentId,
      selectedRelatedFragmentIds,
    );

    expect(nextSelectedFragmentId).toBe("A_LET");
  });

  it("starts a new selection when an unrelated cross-stage fragment is clicked", () => {
    const selectedRelatedFragmentIds: ReadonlySet<FragmentId> = new Set([
      "A_TARGET",
      "V_TARGET",
      "J_TARGET",
    ]);

    const nextSelectedFragmentId: FragmentId = getNextSelectedFragmentId(
      "V_VALUE",
      "A_TARGET",
      parentByFragmentId,
      selectedRelatedFragmentIds,
    );

    expect(nextSelectedFragmentId).toBe("V_VALUE");
  });

  it("starts a new selection when a sibling leaf is clicked whose parent is only contextual (not in direct relations)", () => {
    // When V_ARRAY_BASE is selected, its direct relations only include itself and lower machine stages, NOT V_TARGET.
    const selectedDirectFragmentIds: ReadonlySet<FragmentId> = new Set([
      "V_ARRAY_BASE",
      "H_ARRAY_BASE",
      "B_ARRAY_BASE",
    ]);

    const nextSelectedFragmentId: FragmentId = getNextSelectedFragmentId(
      "V_INDEX",
      "V_ARRAY_BASE",
      parentByFragmentId,
      selectedDirectFragmentIds,
    );

    expect(nextSelectedFragmentId).toBe("V_INDEX");
  });
});
