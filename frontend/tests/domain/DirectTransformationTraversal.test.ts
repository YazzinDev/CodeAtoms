import { describe, expect, it } from "vitest";
import { TraversalDirection } from "../../src/domain/model/navigation/TraversalDirection";
import { buildGraphIndices } from "../../src/domain/services/GraphIndexBuilder";
import { traverseDirectTransformations } from "../../src/domain/services/GraphTraversal";
import { GraphTestData } from "./fixtures/GraphTestData";

describe("direct transformation traversal", () => {
  const indices = buildGraphIndices(GraphTestData.createManyToManyTrace());

  it("reuses atomic forward reachability without contextual or sideways paths", () => {
    const result = traverseDirectTransformations("S1", TraversalDirection.FORWARD, indices);
    expect(result.fragments).toEqual(new Set(["S1", "T1", "T2", "T3"]));
    expect(result.relations).toEqual(new Set(["R_ATOMIC_REWRITE"]));
    expect(result.contextualFragments.size).toBe(0);
  });

  it("reuses atomic backward reachability without visiting sibling targets", () => {
    const result = traverseDirectTransformations("T1", TraversalDirection.BACKWARD, indices);
    expect(result.fragments).toEqual(new Set(["T1", "S1", "S2"]));
  });

  it("does not fall back to an unmapped child's parent", () => {
    const base = buildGraphIndices(GraphTestData.createBaseTrace());
    const result = traverseDirectTransformations("A_LEFT", TraversalDirection.BACKWARD, base);
    expect(result.fragments).toEqual(new Set(["A_LEFT"]));
    expect(result.relations.size).toBe(0);
  });

  it("returns no fragments for an unknown starting ID", () => {
    expect(
      traverseDirectTransformations("missing", TraversalDirection.FORWARD, indices).fragments.size,
    ).toBe(0);
  });
});
