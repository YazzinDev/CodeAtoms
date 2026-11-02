import { beforeAll, describe, expect, it } from "vitest";
import type { CompilationTrace } from "../../../src/domain/model/compilation/CompilationTrace";
import type { Fragment } from "../../../src/domain/model/fragment/Fragment";
import type { FragmentId } from "../../../src/domain/model/fragment/FragmentId";
import { FragmentType } from "../../../src/domain/model/fragment/FragmentType";
import type { Relation } from "../../../src/domain/model/relation/Relation";
import type { Representation } from "../../../src/domain/model/representation/Representation";
import { Stage } from "../../../src/domain/model/representation/Stage";
import { buildGraphIndices } from "../../../src/domain/services/GraphIndexBuilder";
import type { GraphIndices } from "../../../src/domain/services/GraphIndices";
import { GraphTestData } from "../fixtures/GraphTestData";

describe("GraphIndexBuilder", () => {
  let baseTrace: CompilationTrace;
  let baseIndices: GraphIndices;
  let manyToManyIndices: GraphIndices;
  let eliminationIndices: GraphIndices;

  beforeAll(() => {
    baseTrace = GraphTestData.createBaseTrace();
    baseIndices = buildGraphIndices(baseTrace);

    const manyToManyTrace: CompilationTrace = GraphTestData.createManyToManyTrace();
    manyToManyIndices = buildGraphIndices(manyToManyTrace);

    const eliminationTrace: CompilationTrace = GraphTestData.createEliminationTrace();
    eliminationIndices = buildGraphIndices(eliminationTrace);
  });

  it("indexes fragments by their IDs", () => {
    const jackFragment: Fragment | undefined = baseIndices.fragmentById.get("J_OP");
    const astFragment: Fragment | undefined = baseIndices.fragmentById.get("A_OP");

    expect(jackFragment?.type).toBe(FragmentType.OPERATOR);
    expect(astFragment?.type).toBe(FragmentType.OPERATOR_NODE);
  });

  it("maps fragments to their owning representations", () => {
    const jackRepresentation: Representation | undefined =
      baseIndices.representationByFragmentId.get("J_OP");

    const astRepresentation: Representation | undefined =
      baseIndices.representationByFragmentId.get("A_OP");

    expect(jackRepresentation?.stage).toBe(Stage.JACK);
    expect(astRepresentation?.stage).toBe(Stage.AST);
    expect(jackRepresentation).toBe(baseTrace.representations[0]);
  });

  it("indexes outgoing relations by source fragments", () => {
    const outgoingRelations: readonly Relation[] | undefined =
      baseIndices.outgoingRelations.get("J_EXPR");

    expect(outgoingRelations).toHaveLength(2);
    expect(outgoingRelations?.some((relation) => relation.id === "R_J_CONTAINS")).toBe(true);
    expect(outgoingRelations?.some((relation) => relation.id === "R_EXPR")).toBe(true);
  });

  it("indexes incoming relations by target fragments", () => {
    const astIncomingRelations: readonly Relation[] | undefined =
      baseIndices.incomingRelations.get("A_EXPR");

    const jackIncomingRelations: readonly Relation[] | undefined =
      baseIndices.incomingRelations.get("J_OP");

    expect(astIncomingRelations).toHaveLength(1);
    expect(astIncomingRelations?.some((relation) => relation.id === "R_EXPR")).toBe(true);

    expect(jackIncomingRelations).toHaveLength(1);
    expect(jackIncomingRelations?.some((relation) => relation.id === "R_J_CONTAINS")).toBe(true);
  });

  it("indexes all sources and targets of an n:m relation", () => {
    const sourceIds: readonly FragmentId[] = ["S1", "S2"];
    const targetIds: readonly FragmentId[] = ["T1", "T2", "T3"];

    for (const sourceId of sourceIds) {
      const outgoingRelations: readonly Relation[] | undefined =
        manyToManyIndices.outgoingRelations.get(sourceId);

      expect(outgoingRelations).toHaveLength(1);
      expect(outgoingRelations?.some((relation) => relation.id === "R_ATOMIC_REWRITE")).toBe(true);
    }

    for (const targetId of targetIds) {
      const incomingRelations: readonly Relation[] | undefined =
        manyToManyIndices.incomingRelations.get(targetId);

      expect(incomingRelations).toHaveLength(2);
      expect(incomingRelations?.some((relation) => relation.id === "R_ATOMIC_REWRITE")).toBe(true);
      expect(incomingRelations?.some((relation) => relation.id === "R_T_CONTAINS")).toBe(true);
    }
  });

  it("does not mix incoming and outgoing relations", () => {
    const incomingRelations: ReadonlyMap<FragmentId, readonly Relation[]> =
      baseIndices.incomingRelations;

    const outgoingRelations: ReadonlyMap<FragmentId, readonly Relation[]> =
      baseIndices.outgoingRelations;

    expect(incomingRelations.has("J_EXPR")).toBe(false);
    expect(outgoingRelations.has("A_OP")).toBe(false);
  });

  it("indexes elimination relations without targets", () => {
    const outgoingRelations: readonly Relation[] | undefined =
      eliminationIndices.outgoingRelations.get("A_EXPR");

    const incomingRelations: readonly Relation[] = [
      ...eliminationIndices.incomingRelations.values(),
    ].flat();

    expect(outgoingRelations).toHaveLength(2);
    expect(outgoingRelations?.some((relation) => relation.id === "R_ELIM")).toBe(true);
    expect(incomingRelations.some((relation) => relation.id === "R_ELIM")).toBe(false);
  });

  it("indexes direct parents from CONTAINS relations", () => {
    const parentByFragmentId: ReadonlyMap<FragmentId, FragmentId> = baseIndices.parentByFragmentId;

    expect(parentByFragmentId.get("J_LEFT")).toBe("J_EXPR");
    expect(parentByFragmentId.get("J_OP")).toBe("J_EXPR");
    expect(parentByFragmentId.get("J_RIGHT")).toBe("J_EXPR");

    expect(parentByFragmentId.get("A_LEFT")).toBe("A_EXPR");
    expect(parentByFragmentId.get("A_OP")).toBe("A_EXPR");
    expect(parentByFragmentId.get("A_RIGHT")).toBe("A_EXPR");
  });

  it("indexes direct children from CONTAINS relations", () => {
    const jackChildren: readonly FragmentId[] | undefined =
      baseIndices.childrenByFragmentId.get("J_EXPR");

    const astChildren: readonly FragmentId[] | undefined =
      baseIndices.childrenByFragmentId.get("A_EXPR");

    expect(jackChildren).toHaveLength(3);
    expect(jackChildren?.includes("J_LEFT")).toBe(true);
    expect(jackChildren?.includes("J_OP")).toBe(true);
    expect(jackChildren?.includes("J_RIGHT")).toBe(true);

    expect(astChildren).toHaveLength(3);
    expect(astChildren?.includes("A_LEFT")).toBe(true);
    expect(astChildren?.includes("A_OP")).toBe(true);
    expect(astChildren?.includes("A_RIGHT")).toBe(true);
  });

  it("allows root fragments without parents and leaves without children", () => {
    const parentByFragmentId: ReadonlyMap<FragmentId, FragmentId> = baseIndices.parentByFragmentId;

    const childrenByFragmentId: ReadonlyMap<FragmentId, readonly FragmentId[]> =
      baseIndices.childrenByFragmentId;

    expect(parentByFragmentId.has("J_EXPR")).toBe(false);
    expect(parentByFragmentId.has("A_EXPR")).toBe(false);

    expect(childrenByFragmentId.has("J_OP")).toBe(false);
    expect(childrenByFragmentId.has("A_OP")).toBe(false);
  });

  it("does not index transformation relations as containment", () => {
    const jackChildren: readonly FragmentId[] | undefined =
      baseIndices.childrenByFragmentId.get("J_EXPR");

    const astParent: FragmentId | undefined = baseIndices.parentByFragmentId.get("A_EXPR");

    expect(jackChildren?.includes("A_EXPR")).toBe(false);
    expect(astParent).toBeUndefined();
  });

  it("indexes AST fragments from regular Stage.AST tree nodes", () => {
    expect(baseIndices.astFragmentIds.has("A_EXPR")).toBe(true);
    expect(baseIndices.astFragmentIds.has("A_LEFT")).toBe(true);
    expect(baseIndices.astFragmentIds.has("A_OP")).toBe(true);
    expect(baseIndices.astFragmentIds.has("A_RIGHT")).toBe(true);
    expect(baseIndices.astFragmentIds.has("J_EXPR")).toBe(false);
  });
});
