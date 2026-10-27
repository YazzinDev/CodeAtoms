import { beforeAll, describe, expect, it } from "vitest";
import type { CompilationTrace } from "../../src/domain/model/compilation/CompilationTrace";
import type { FragmentId } from "../../src/domain/model/fragment/FragmentId";
import type { RelationId } from "../../src/domain/model/relation/RelationId";
import type { TraversalResult } from "../../src/domain/model/navigation/TraversalResult";
import { buildGraphIndices } from "../../src/domain/services/GraphIndexBuilder";
import type { GraphIndices } from "../../src/domain/services/GraphIndices";
import { traverseForward, traverseBackward } from "../../src/domain/services/GraphTraversal";
import { GraphTestData } from "./fixtures/GraphTestData";

describe("GraphTraversal", () => {
  let pipelineIndices: GraphIndices;
  let manyToManyIndices: GraphIndices;
  let convergingIndices: GraphIndices;
  let eliminationIndices: GraphIndices;
  let contextualIndices: GraphIndices;
  let backwardContextIndices: GraphIndices;
  let mixedReachabilityIndices: GraphIndices;
  let contextFirstIndices: GraphIndices;

  beforeAll(() => {
    const pipelineTrace: CompilationTrace = GraphTestData.createPipelineTrace();
    pipelineIndices = buildGraphIndices(pipelineTrace);

    const manyToManyTrace: CompilationTrace = GraphTestData.createManyToManyTrace();
    manyToManyIndices = buildGraphIndices(manyToManyTrace);

    const convergingTrace: CompilationTrace = GraphTestData.createConvergingTrace();
    convergingIndices = buildGraphIndices(convergingTrace);

    const eliminationTrace: CompilationTrace = GraphTestData.createEliminationTrace();
    eliminationIndices = buildGraphIndices(eliminationTrace);

    const contextualTrace: CompilationTrace = GraphTestData.createContextualTrace();
    contextualIndices = buildGraphIndices(contextualTrace);

    const backwardContextTrace: CompilationTrace = GraphTestData.createBackwardContextTrace();
    backwardContextIndices = buildGraphIndices(backwardContextTrace);

    const mixedReachabilityTrace: CompilationTrace = GraphTestData.createMixedReachabilityTrace();
    mixedReachabilityIndices = buildGraphIndices(mixedReachabilityTrace);

    const contextFirstTrace: CompilationTrace = GraphTestData.createContextFirstTrace();
    contextFirstIndices = buildGraphIndices(contextFirstTrace);
  });

  it("traverses forward through multiple compiler stages", () => {
    const traversalResult: TraversalResult = traverseForward("J_OP", pipelineIndices);

    expect(traversalResult.fragments).toEqual(new Set<FragmentId>(["J_OP", "A_OP", "V_ADD"]));

    expect(traversalResult.relations).toEqual(new Set<RelationId>(["R_J_OP_A_OP", "R_A_OP_V_ADD"]));

    expect(traversalResult.contextualFragments.size).toBe(0);
  });

  it("traverses backward through multiple compiler stages", () => {
    const traversalResult: TraversalResult = traverseBackward("V_ADD", pipelineIndices);

    expect(traversalResult.fragments).toEqual(new Set<FragmentId>(["V_ADD", "A_OP", "J_OP"]));

    expect(traversalResult.relations).toEqual(new Set<RelationId>(["R_A_OP_V_ADD", "R_J_OP_A_OP"]));
  });

  it("does not follow structural CONTAINS relations", () => {
    const traversalResult: TraversalResult = traverseForward("J_EXPR", pipelineIndices);

    expect(traversalResult.fragments).toEqual(new Set<FragmentId>(["J_EXPR", "A_EXPR", "V_EXPR"]));

    expect(traversalResult.relations).toEqual(new Set<RelationId>(["R_EXPR", "R_A_EXPR_V_EXPR"]));
  });

  it("does not follow incoming relations during forward traversal", () => {
    const traversalResult: TraversalResult = traverseForward("A_OP", pipelineIndices);

    expect(traversalResult.fragments).toEqual(new Set<FragmentId>(["A_OP", "V_ADD"]));

    expect(traversalResult.relations).toEqual(new Set<RelationId>(["R_A_OP_V_ADD"]));
  });

  it("does not follow outgoing relations during backward traversal", () => {
    const traversalResult: TraversalResult = traverseBackward("A_OP", pipelineIndices);

    expect(traversalResult.fragments).toEqual(new Set<FragmentId>(["A_OP", "J_OP"]));

    expect(traversalResult.relations).toEqual(new Set<RelationId>(["R_J_OP_A_OP"]));
  });

  it("keeps independent operand transformations separate", () => {
    const traversalResult: TraversalResult = traverseForward("J_LEFT", pipelineIndices);

    expect(traversalResult.fragments).toEqual(new Set<FragmentId>(["J_LEFT", "A_LEFT", "V_PUSH2"]));

    expect(traversalResult.relations).toEqual(
      new Set<RelationId>(["R_J_LEFT_A_LEFT", "R_A_LEFT_V_PUSH2"]),
    );
  });

  it("traverses all targets of an atomic n:m transformation", () => {
    const traversalResult: TraversalResult = traverseForward("S1", manyToManyIndices);

    expect(traversalResult.fragments).toEqual(new Set<FragmentId>(["S1", "T1", "T2", "T3"]));

    expect(traversalResult.relations).toEqual(new Set<RelationId>(["R_ATOMIC_REWRITE"]));

    expect(traversalResult.fragments.has("S2")).toBe(false);
  });

  it("traverses all sources of an atomic n:m transformation backward", () => {
    const traversalResult: TraversalResult = traverseBackward("T1", manyToManyIndices);

    expect(traversalResult.fragments).toEqual(new Set<FragmentId>(["T1", "S1", "S2"]));

    expect(traversalResult.relations).toEqual(new Set<RelationId>(["R_ATOMIC_REWRITE"]));

    expect(traversalResult.fragments.has("T2")).toBe(false);
    expect(traversalResult.fragments.has("T3")).toBe(false);
  });

  it("does not traverse sideways within an n:m relation", () => {
    const forwardResult: TraversalResult = traverseForward("T1", manyToManyIndices);
    const backwardResult: TraversalResult = traverseBackward("S1", manyToManyIndices);

    expect(forwardResult.fragments).toEqual(new Set<FragmentId>(["T1"]));

    expect(backwardResult.fragments).toEqual(new Set<FragmentId>(["S1"]));

    expect(forwardResult.relations.size).toBe(0);
    expect(backwardResult.relations.size).toBe(0);
  });

  it("follows only the direct mapping of a preserved operand", () => {
    const traversalResult: TraversalResult = traverseForward("B_LEFT", convergingIndices);

    expect(traversalResult.fragments).toEqual(new Set<FragmentId>(["B_LEFT", "C_VALUE"]));

    expect(traversalResult.relations).toEqual(new Set<RelationId>(["R_PRESERVE"]));
  });

  it("traverses both relations converging on an optimized fragment", () => {
    const traversalResult: TraversalResult = traverseBackward("C_VALUE", convergingIndices);

    expect(traversalResult.fragments).toEqual(new Set<FragmentId>(["C_VALUE", "B_EXPR", "B_LEFT"]));

    expect(traversalResult.relations).toEqual(new Set<RelationId>(["R_SIMPLIFY", "R_PRESERVE"]));

    expect(traversalResult.fragments.has("B_RIGHT")).toBe(false);
    expect(traversalResult.fragments.has("B_OP")).toBe(false);
  });

  it("preserves elimination relations without nonexistent targets", () => {
    const traversalResult: TraversalResult = traverseForward("J_EXPR", eliminationIndices);

    expect(traversalResult.fragments).toEqual(new Set<FragmentId>(["J_EXPR", "A_EXPR"]));

    expect(traversalResult.relations).toEqual(new Set<RelationId>(["R_EXPR", "R_ELIM"]));

    expect(traversalResult.contextualFragments.size).toBe(0);
  });

  it("stops at fragments without outgoing transformations", () => {
    const traversalResult: TraversalResult = traverseForward("V_ADD", pipelineIndices);

    expect(traversalResult.fragments).toEqual(new Set<FragmentId>(["V_ADD"]));

    expect(traversalResult.relations.size).toBe(0);
  });

  it("keeps forward transformations contextual after a parent fallback", () => {
    const traversalResult: TraversalResult = traverseForward("B_RIGHT", contextualIndices);

    expect(traversalResult.fragments).toEqual(new Set<FragmentId>(["B_RIGHT"]));

    expect(traversalResult.contextualFragments).toEqual(
      new Set<FragmentId>(["B_EXPR", "C_VALUE", "V_PUSH5"]),
    );

    expect(traversalResult.relations).toEqual(new Set<RelationId>(["R_SIMPLIFY", "R_RESULT_VM"]));
  });

  it("keeps direct transformations separate from contextual transformations", () => {
    const traversalResult: TraversalResult = traverseForward("B_LEFT", contextualIndices);

    expect(traversalResult.fragments).toEqual(
      new Set<FragmentId>(["B_LEFT", "C_VALUE", "V_PUSH5"]),
    );

    expect(traversalResult.contextualFragments.size).toBe(0);

    expect(traversalResult.relations).toEqual(new Set<RelationId>(["R_PRESERVE", "R_RESULT_VM"]));
  });

  it("keeps backward transformations contextual after a parent fallback", () => {
    const traversalResult: TraversalResult = traverseBackward("H_DEC", backwardContextIndices);

    expect(traversalResult.fragments).toEqual(new Set<FragmentId>(["H_DEC"]));

    expect(traversalResult.contextualFragments).toEqual(
      new Set<FragmentId>(["H_ADD_BLOCK", "V_ADD"]),
    );

    expect(traversalResult.relations).toEqual(new Set<RelationId>(["R_VM_ADD_H_BLOCK"]));
  });

  it("finds an ancestors elimination through contextual fallback", () => {
    const traversalResult: TraversalResult = traverseForward("A_LEFT", eliminationIndices);

    expect(traversalResult.fragments).toEqual(new Set<FragmentId>(["A_LEFT"]));

    expect(traversalResult.contextualFragments).toEqual(new Set<FragmentId>(["A_EXPR"]));

    expect(traversalResult.relations).toEqual(new Set<RelationId>(["R_ELIM"]));
  });

  it("promotes contextual fragments when directly reached later", () => {
    const traversalResult: TraversalResult = traverseBackward("C_VALUE", contextFirstIndices);

    expect(traversalResult.fragments).toEqual(
      new Set<FragmentId>(["C_VALUE", "B_LEFT", "B_EXPR", "J_EXPR"]),
    );

    expect(traversalResult.contextualFragments.size).toBe(0);

    expect(traversalResult.relations).toEqual(
      new Set<RelationId>(["R_PRESERVE", "R_SIMPLIFY", "R_J_EXPR_B_EXPR"]),
    );
  });

  it("produces identical results regardless of relation order", () => {
    const directFirstResult: TraversalResult = traverseBackward(
      "C_VALUE",
      mixedReachabilityIndices,
    );

    const contextFirstResult: TraversalResult = traverseBackward("C_VALUE", contextFirstIndices);

    expect(contextFirstResult.fragments).toEqual(directFirstResult.fragments);

    expect(contextFirstResult.contextualFragments).toEqual(directFirstResult.contextualFragments);

    expect(contextFirstResult.relations).toEqual(directFirstResult.relations);
  });
});
