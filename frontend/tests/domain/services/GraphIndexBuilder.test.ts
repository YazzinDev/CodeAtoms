import { describe, expect, it } from "vitest";
import { JackFragmentType } from "../../../src/domain/model/fragment/JackFragmentType";
import { AstFragmentType } from "../../../src/domain/model/fragment/AstFragmentType";
import { JackStage } from "../../../src/domain/model/representation/JackStage";
import { buildGraphIndices } from "../../../src/domain/services/GraphIndexBuilder";
import { GraphTestData } from "../fixtures/GraphTestData";

describe("Graph indexes", () => {
  it("indexes fragment categories and owning representations by ID", () => {
    // Arrange
    const trace = GraphTestData.createBaseTrace();

    // Act
    const indices = buildGraphIndices(trace);

    // Assert
    expect(indices.fragmentById.get("J_OP")).toMatchObject({ type: JackFragmentType.OPERATOR });
    expect(indices.fragmentById.get("A_OP")).toMatchObject({ type: AstFragmentType.OPERATOR_NODE });
    expect(indices.representationByFragmentId.get("J_OP")).toMatchObject({
      sources: [],
      stage: JackStage.JACK,
    });
    expect(indices.representationByFragmentId.get("A_OP")).toMatchObject({
      sources: [],
      stage: JackStage.AST,
    });
    expect(indices.representationByFragmentId.get("J_OP")).toBe(trace.representations[0]);
  });

  it.each([
    {
      direction: "outgoingRelations" as const,
      fragment: "J_EXPR",
      relations: ["R_J_CONTAINS", "R_EXPR"],
    },
    { direction: "incomingRelations" as const, fragment: "A_EXPR", relations: ["R_EXPR"] },
    { direction: "incomingRelations" as const, fragment: "J_OP", relations: ["R_J_CONTAINS"] },
    { direction: "incomingRelations" as const, fragment: "J_EXPR", relations: [] },
    { direction: "outgoingRelations" as const, fragment: "A_OP", relations: [] },
  ])(
    "indexes $direction of $fragment without mixing directions",
    ({ direction, fragment, relations }) => {
      // Arrange
      const trace = GraphTestData.createBaseTrace();

      // Act
      const indices = buildGraphIndices(trace);

      // Assert
      const relationIds = (indices[direction].get(fragment) ?? []).map((relation) => relation.id);
      expect(new Set(relationIds)).toEqual(new Set(relations));
      expect(relationIds).toHaveLength(relations.length);
    },
  );

  it.each([
    { direction: "outgoingRelations" as const, fragment: "S1", relations: ["R_ATOMIC_REWRITE"] },
    { direction: "outgoingRelations" as const, fragment: "S2", relations: ["R_ATOMIC_REWRITE"] },
    {
      direction: "incomingRelations" as const,
      fragment: "T1",
      relations: ["R_ATOMIC_REWRITE", "R_T_CONTAINS"],
    },
    {
      direction: "incomingRelations" as const,
      fragment: "T2",
      relations: ["R_ATOMIC_REWRITE", "R_T_CONTAINS"],
    },
    {
      direction: "incomingRelations" as const,
      fragment: "T3",
      relations: ["R_ATOMIC_REWRITE", "R_T_CONTAINS"],
    },
  ])("indexes every n:m participant at $fragment", ({ direction, fragment, relations }) => {
    // Arrange
    const trace = GraphTestData.createManyToManyTrace();

    // Act
    const indices = buildGraphIndices(trace);

    // Assert
    const relationIds = (indices[direction].get(fragment) ?? []).map((relation) => relation.id);
    expect(new Set(relationIds)).toEqual(new Set(relations));
    expect(relationIds).toHaveLength(relations.length);
  });

  it("indexes removal at its source without inventing a target", () => {
    // Arrange
    const trace = GraphTestData.createEliminationTrace();

    // Act
    const indices = buildGraphIndices(trace);

    // Assert
    expect(indices.outgoingRelations.get("A_EXPR")?.map((relation) => relation.id)).toEqual(
      expect.arrayContaining(["R_A_CONTAINS", "R_ELIM"]),
    );
    const incomingIds = [...indices.incomingRelations.values()]
      .flat()
      .map((relation) => relation.id);
    expect(incomingIds).not.toContain("R_ELIM");
  });

  it("indexes direct containment while leaving roots and leaves unconnected", () => {
    // Arrange
    const trace = GraphTestData.createBaseTrace();

    // Act
    const indices = buildGraphIndices(trace);

    // Assert
    expect(indices.parentByFragmentId).toEqual(
      new Map([
        ["J_LEFT", "J_EXPR"],
        ["J_OP", "J_EXPR"],
        ["J_RIGHT", "J_EXPR"],
        ["A_LEFT", "A_EXPR"],
        ["A_OP", "A_EXPR"],
        ["A_RIGHT", "A_EXPR"],
      ]),
    );
    expect(indices.childrenByFragmentId).toEqual(
      new Map([
        ["J_EXPR", ["J_LEFT", "J_OP", "J_RIGHT"]],
        ["A_EXPR", ["A_LEFT", "A_OP", "A_RIGHT"]],
      ]),
    );
  });

  it("identifies AST fragments without including JACK fragments", () => {
    // Arrange
    const trace = GraphTestData.createBaseTrace();

    // Act
    const indices = buildGraphIndices(trace);

    // Assert
    expect(indices.astFragmentIds).toEqual(new Set(["A_EXPR", "A_LEFT", "A_OP", "A_RIGHT"]));
  });
});
