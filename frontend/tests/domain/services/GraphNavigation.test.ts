import { beforeAll, describe, expect, it } from "vitest";
import type { CompilationTrace } from "../../../src/domain/model/compilation/CompilationTrace";
import type { FragmentId } from "../../../src/domain/model/fragment/FragmentId";
import type { Relation } from "../../../src/domain/model/relation/Relation";
import { buildGraphIndices } from "../../../src/domain/services/GraphIndexBuilder";
import type { GraphIndices } from "../../../src/domain/services/GraphIndices";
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
  let baseIndices: GraphIndices;
  let manyToManyIndices: GraphIndices;
  let convergingIndices: GraphIndices;
  let eliminationIndices: GraphIndices;

  beforeAll(() => {
    const baseTrace: CompilationTrace = GraphTestData.createBaseTrace();
    baseIndices = buildGraphIndices(baseTrace);

    const manyToManyTrace: CompilationTrace = GraphTestData.createManyToManyTrace();
    manyToManyIndices = buildGraphIndices(manyToManyTrace);

    const convergingTrace: CompilationTrace = GraphTestData.createConvergingTrace();
    convergingIndices = buildGraphIndices(convergingTrace);

    const eliminationTrace: CompilationTrace = GraphTestData.createEliminationTrace();
    eliminationIndices = buildGraphIndices(eliminationTrace);
  });

  it("finds incoming and outgoing relations of a fragment", () => {
    const relations: readonly Relation[] = findFragmentRelations("A_EXPR", baseIndices);

    expect(relations).toHaveLength(2);
    expect(relations.some((relation) => relation.id === "R_EXPR")).toBe(true);
    expect(relations.some((relation) => relation.id === "R_A_CONTAINS")).toBe(true);
  });

  it("returns an empty array when no relations exist", () => {
    const relations: readonly Relation[] = findFragmentRelations("UNKNOWN", baseIndices);

    expect(relations).toHaveLength(0);
  });

  it("finds only transformation relations", () => {
    const relations: readonly Relation[] = findTransformingRelations("J_EXPR", baseIndices);

    expect(relations).toHaveLength(1);
    expect(relations.some((relation) => relation.id === "R_EXPR")).toBe(true);
    expect(relations.some((relation) => relation.id === "R_J_CONTAINS")).toBe(false);
  });

  it("returns no transformation relations for structural-only fragments", () => {
    const relations: readonly Relation[] = findTransformingRelations("J_OP", baseIndices);

    expect(relations).toHaveLength(0);
  });

  it("ignores relations without targets during transformation lookup", () => {
    const relations: readonly Relation[] = findTransformingRelations("A_EXPR", eliminationIndices);

    expect(relations).toHaveLength(1);
    expect(relations.some((relation) => relation.id === "R_EXPR")).toBe(true);
    expect(relations.some((relation) => relation.id === "R_ELIM")).toBe(false);
  });

  it("finds all participants of an atomic n:m transformation", () => {
    const sourceIds: readonly FragmentId[] = ["S1", "S2"];
    const targetIds: readonly FragmentId[] = ["T1", "T2", "T3"];

    for (const sourceId of sourceIds) {
      const relations: readonly Relation[] = findTransformingRelations(sourceId, manyToManyIndices);

      expect(relations).toHaveLength(1);
      expect(relations.some((relation) => relation.id === "R_ATOMIC_REWRITE")).toBe(true);
    }

    for (const targetId of targetIds) {
      const relations: readonly Relation[] = findTransformingRelations(targetId, manyToManyIndices);

      expect(relations).toHaveLength(1);
      expect(relations.some((relation) => relation.id === "R_ATOMIC_REWRITE")).toBe(true);
    }
  });

  it("finds both relations converging on an optimized fragment", () => {
    const incomingRelations: readonly Relation[] = findIncomingTransformingRelations(
      "C_VALUE",
      convergingIndices,
    );

    expect(incomingRelations).toHaveLength(2);
    expect(incomingRelations.some((relation) => relation.id === "R_SIMPLIFY")).toBe(true);
    expect(incomingRelations.some((relation) => relation.id === "R_PRESERVE")).toBe(true);
  });

  it("finds the direct parent of a fragment", () => {
    const jackParentId: FragmentId | undefined = findParentFragmentId("J_OP", baseIndices);
    const astParentId: FragmentId | undefined = findParentFragmentId("A_OP", baseIndices);

    expect(jackParentId).toBe("J_EXPR");
    expect(astParentId).toBe("A_EXPR");
  });

  it("returns undefined for root fragments", () => {
    const jackParentId: FragmentId | undefined = findParentFragmentId("J_EXPR", baseIndices);
    const astParentId: FragmentId | undefined = findParentFragmentId("A_EXPR", baseIndices);

    expect(jackParentId).toBeUndefined();
    expect(astParentId).toBeUndefined();
  });

  it("finds all direct children of a fragment", () => {
    const jackChildren: readonly FragmentId[] = findChildFragmentIds("J_EXPR", baseIndices);
    const astChildren: readonly FragmentId[] = findChildFragmentIds("A_EXPR", baseIndices);

    expect(jackChildren).toHaveLength(3);
    expect(jackChildren.includes("J_LEFT")).toBe(true);
    expect(jackChildren.includes("J_OP")).toBe(true);
    expect(jackChildren.includes("J_RIGHT")).toBe(true);

    expect(astChildren).toHaveLength(3);
    expect(astChildren.includes("A_LEFT")).toBe(true);
    expect(astChildren.includes("A_OP")).toBe(true);
    expect(astChildren.includes("A_RIGHT")).toBe(true);
  });

  it("returns an empty array for leaf fragments", () => {
    const jackChildren: readonly FragmentId[] = findChildFragmentIds("J_OP", baseIndices);
    const astChildren: readonly FragmentId[] = findChildFragmentIds("A_OP", baseIndices);

    expect(jackChildren).toHaveLength(0);
    expect(astChildren).toHaveLength(0);
  });

  it("finds only outgoing transformation relations", () => {
    const outgoingRelations: readonly Relation[] = findOutgoingTransformingRelations(
      "J_EXPR",
      baseIndices,
    );

    expect(outgoingRelations).toHaveLength(1);
    expect(outgoingRelations.some((relation) => relation.id === "R_EXPR")).toBe(true);
  });

  it("finds only incoming transformation relations", () => {
    const incomingRelations: readonly Relation[] = findIncomingTransformingRelations(
      "A_EXPR",
      baseIndices,
    );

    expect(incomingRelations).toHaveLength(1);
    expect(incomingRelations.some((relation) => relation.id === "R_EXPR")).toBe(true);
  });

  it("does not include relations from the opposite direction", () => {
    const outgoingRelations: readonly Relation[] = findOutgoingTransformingRelations(
      "A_EXPR",
      baseIndices,
    );

    const incomingRelations: readonly Relation[] = findIncomingTransformingRelations(
      "J_EXPR",
      baseIndices,
    );

    expect(outgoingRelations).toHaveLength(0);
    expect(incomingRelations).toHaveLength(0);
  });

  it("finds directed n:m transformation relations", () => {
    const outgoingRelations: readonly Relation[] = findOutgoingTransformingRelations(
      "S1",
      manyToManyIndices,
    );

    const incomingRelations: readonly Relation[] = findIncomingTransformingRelations(
      "T1",
      manyToManyIndices,
    );

    expect(outgoingRelations).toHaveLength(1);
    expect(outgoingRelations.some((relation) => relation.id === "R_ATOMIC_REWRITE")).toBe(true);

    expect(incomingRelations).toHaveLength(1);
    expect(incomingRelations.some((relation) => relation.id === "R_ATOMIC_REWRITE")).toBe(true);
  });
});
