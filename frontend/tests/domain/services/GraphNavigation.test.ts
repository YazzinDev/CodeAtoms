import { describe, expect, it } from "vitest";
import type { FragmentId } from "../../../src/domain/model/fragment/FragmentId";
import type { Relation } from "../../../src/domain/model/relation/Relation";
import { buildGraphIndices } from "../../../src/domain/services/GraphIndexBuilder";
import {
  findFragmentRelations,
  findTransformingRelations,
  findOutgoingTransformingRelations,
  findIncomingTransformingRelations,
  findParentFragmentId,
  findChildFragmentIds,
} from "../../../src/domain/services/GraphNavigation";
import { GraphTestData } from "../fixtures/GraphTestData";

describe("GraphNavigation", () => {
  it("finds incoming and outgoing relations of a fragment", () => {
    // Arrange
    const baseIndices = buildGraphIndices(GraphTestData.createBaseTrace());

    // Act
    const relations: readonly Relation[] = findFragmentRelations("A_EXPR", baseIndices);

    // Assert
    expect(relations).toHaveLength(2);
    expect(relations.map((relation) => relation.id)).toContain("R_EXPR");
    expect(relations.map((relation) => relation.id)).toContain("R_A_CONTAINS");
  });

  it("returns an empty array when no relations exist", () => {
    // Arrange
    const baseIndices = buildGraphIndices(GraphTestData.createBaseTrace());

    // Act
    const relations: readonly Relation[] = findFragmentRelations("UNKNOWN", baseIndices);

    // Assert
    expect(relations).toHaveLength(0);
  });

  it("finds only transformation relations", () => {
    // Arrange
    const baseIndices = buildGraphIndices(GraphTestData.createBaseTrace());

    // Act
    const relations: readonly Relation[] = findTransformingRelations("J_EXPR", baseIndices);

    // Assert
    expect(relations).toHaveLength(1);
    expect(relations.map((relation) => relation.id)).toContain("R_EXPR");
    expect(relations.map((relation) => relation.id)).not.toContain("R_J_CONTAINS");
  });

  it("returns no transformation relations for structural-only fragments", () => {
    // Arrange
    const baseIndices = buildGraphIndices(GraphTestData.createBaseTrace());

    // Act
    const relations: readonly Relation[] = findTransformingRelations("J_OP", baseIndices);

    // Assert
    expect(relations).toHaveLength(0);
  });

  it("ignores relations without targets during transformation lookup", () => {
    // Arrange
    const eliminationIndices = buildGraphIndices(GraphTestData.createEliminationTrace());

    // Act
    const relations: readonly Relation[] = findTransformingRelations("A_EXPR", eliminationIndices);

    // Assert
    expect(relations).toHaveLength(1);
    expect(relations.map((relation) => relation.id)).toContain("R_EXPR");
    expect(relations.map((relation) => relation.id)).not.toContain("R_ELIM");
  });

  it.each(["S1", "S2", "T1", "T2", "T3"])(
    "finds the atomic n:m transformation for %s",
    (fragmentId) => {
      // Arrange
      const manyToManyIndices = buildGraphIndices(GraphTestData.createManyToManyTrace());

      // Act
      const relations = findTransformingRelations(fragmentId, manyToManyIndices);

      // Assert
      expect(relations.map((relation) => relation.id)).toEqual(["R_ATOMIC_REWRITE"]);
    },
  );

  it("finds both relations converging on an optimized fragment", () => {
    // Arrange
    const convergingIndices = buildGraphIndices(GraphTestData.createConvergingTrace());

    // Act
    const incomingRelations: readonly Relation[] = findIncomingTransformingRelations(
      "C_VALUE",
      convergingIndices,
    );

    // Assert
    expect(incomingRelations).toHaveLength(2);
    expect(incomingRelations.map((relation) => relation.id)).toContain("R_SIMPLIFY");
    expect(incomingRelations.map((relation) => relation.id)).toContain("R_PRESERVE");
  });

  it("finds the direct parent of a fragment", () => {
    // Arrange
    const baseIndices = buildGraphIndices(GraphTestData.createBaseTrace());

    // Act
    const jackParentId: FragmentId | undefined = findParentFragmentId("J_OP", baseIndices);
    const astParentId: FragmentId | undefined = findParentFragmentId("A_OP", baseIndices);

    // Assert
    expect(jackParentId).toBe("J_EXPR");
    expect(astParentId).toBe("A_EXPR");
  });

  it("returns undefined for root fragments", () => {
    // Arrange
    const baseIndices = buildGraphIndices(GraphTestData.createBaseTrace());

    // Act
    const jackParentId: FragmentId | undefined = findParentFragmentId("J_EXPR", baseIndices);
    const astParentId: FragmentId | undefined = findParentFragmentId("A_EXPR", baseIndices);

    // Assert
    expect(jackParentId).toBeUndefined();
    expect(astParentId).toBeUndefined();
  });

  it("finds all direct children of a fragment", () => {
    // Arrange
    const baseIndices = buildGraphIndices(GraphTestData.createBaseTrace());

    // Act
    const jackChildren: readonly FragmentId[] = findChildFragmentIds("J_EXPR", baseIndices);
    const astChildren: readonly FragmentId[] = findChildFragmentIds("A_EXPR", baseIndices);

    // Assert
    expect(jackChildren).toHaveLength(3);
    expect(jackChildren).toContain("J_LEFT");
    expect(jackChildren).toContain("J_OP");
    expect(jackChildren).toContain("J_RIGHT");

    expect(astChildren).toHaveLength(3);
    expect(astChildren).toContain("A_LEFT");
    expect(astChildren).toContain("A_OP");
    expect(astChildren).toContain("A_RIGHT");
  });

  it("returns an empty array for leaf fragments", () => {
    // Arrange
    const baseIndices = buildGraphIndices(GraphTestData.createBaseTrace());

    // Act
    const jackChildren: readonly FragmentId[] = findChildFragmentIds("J_OP", baseIndices);
    const astChildren: readonly FragmentId[] = findChildFragmentIds("A_OP", baseIndices);

    // Assert
    expect(jackChildren).toHaveLength(0);
    expect(astChildren).toHaveLength(0);
  });

  it("finds only outgoing transformation relations", () => {
    // Arrange
    const baseIndices = buildGraphIndices(GraphTestData.createBaseTrace());

    // Act
    const outgoingRelations: readonly Relation[] = findOutgoingTransformingRelations(
      "J_EXPR",
      baseIndices,
    );

    // Assert
    expect(outgoingRelations).toHaveLength(1);
    expect(outgoingRelations.map((relation) => relation.id)).toContain("R_EXPR");
  });

  it("finds only incoming transformation relations", () => {
    // Arrange
    const baseIndices = buildGraphIndices(GraphTestData.createBaseTrace());

    // Act
    const incomingRelations: readonly Relation[] = findIncomingTransformingRelations(
      "A_EXPR",
      baseIndices,
    );

    // Assert
    expect(incomingRelations).toHaveLength(1);
    expect(incomingRelations.map((relation) => relation.id)).toContain("R_EXPR");
  });

  it("does not include relations from the opposite direction", () => {
    // Arrange
    const baseIndices = buildGraphIndices(GraphTestData.createBaseTrace());

    // Act
    const outgoingRelations: readonly Relation[] = findOutgoingTransformingRelations(
      "A_EXPR",
      baseIndices,
    );

    const incomingRelations: readonly Relation[] = findIncomingTransformingRelations(
      "J_EXPR",
      baseIndices,
    );

    // Assert
    expect(outgoingRelations).toHaveLength(0);
    expect(incomingRelations).toHaveLength(0);
  });

  it("finds directed n:m transformation relations", () => {
    // Arrange
    const manyToManyIndices = buildGraphIndices(GraphTestData.createManyToManyTrace());

    // Act
    const outgoingRelations: readonly Relation[] = findOutgoingTransformingRelations(
      "S1",
      manyToManyIndices,
    );

    const incomingRelations: readonly Relation[] = findIncomingTransformingRelations(
      "T1",
      manyToManyIndices,
    );

    // Assert
    expect(outgoingRelations).toHaveLength(1);
    expect(outgoingRelations.map((relation) => relation.id)).toContain("R_ATOMIC_REWRITE");

    expect(incomingRelations).toHaveLength(1);
    expect(incomingRelations.map((relation) => relation.id)).toContain("R_ATOMIC_REWRITE");
  });
});
