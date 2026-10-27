import { describe, expect, it } from "vitest";
import { resolveTreeNodeHighlight } from "../../src/presentation/components/organisms/TreeRepresentationViewer";

describe("TreeHighlightResolver", () => {
  it("combines direct preview with inherited contextual selection", () => {
    const parentResolution = resolveTreeNodeHighlight(
      "parent",
      [],
      new Set(),
      new Set(["parent"]),
      new Set(["child"]),
      new Set(),
    );
    expect(parentResolution.labelClassName).toBe(
      "representation-tree__label representation-tree__label--contextual",
    );

    const childResolution = resolveTreeNodeHighlight(
      "child",
      ["parent"],
      new Set(),
      new Set(["parent"]),
      new Set(["child"]),
      new Set(),
    );
    expect(childResolution.labelClassName).toBe(
      "representation-tree__label representation-tree__label--preview representation-tree__label--contextual",
    );

    const siblingResolution = resolveTreeNodeHighlight(
      "sibling",
      ["parent"],
      new Set(),
      new Set(["parent"]),
      new Set(["child"]),
      new Set(),
    );
    expect(siblingResolution.labelClassName).toBe(
      "representation-tree__label representation-tree__label--contextual",
    );
  });

  it("inherits parent preview while preserving confirmed child selection", () => {
    const parentResolution = resolveTreeNodeHighlight(
      "parent",
      [],
      new Set(["child"]),
      new Set(),
      new Set(["parent"]),
      new Set(),
    );
    expect(parentResolution.labelClassName).toBe(
      "representation-tree__label representation-tree__label--preview",
    );

    const childResolution = resolveTreeNodeHighlight(
      "child",
      ["parent"],
      new Set(["child"]),
      new Set(),
      new Set(["parent"]),
      new Set(),
    );
    expect(childResolution.labelClassName).toBe(
      "representation-tree__label representation-tree__label--highlighted",
    );

    const siblingResolution = resolveTreeNodeHighlight(
      "sibling",
      ["parent"],
      new Set(["child"]),
      new Set(),
      new Set(["parent"]),
      new Set(),
    );
    expect(siblingResolution.labelClassName).toBe(
      "representation-tree__label representation-tree__label--preview",
    );
  });

  it("inherits contextual previews while allowing directly related children to use a background", () => {
    const parentResolution = resolveTreeNodeHighlight(
      "parent",
      [],
      new Set(),
      new Set(),
      new Set(["child"]),
      new Set(["parent"]),
    );
    expect(parentResolution.labelClassName).toBe(
      "representation-tree__label representation-tree__label--preview-contextual",
    );

    const childResolution = resolveTreeNodeHighlight(
      "child",
      ["parent"],
      new Set(),
      new Set(),
      new Set(["child"]),
      new Set(["parent"]),
    );
    expect(childResolution.labelClassName).toBe(
      "representation-tree__label representation-tree__label--preview",
    );

    const siblingResolution = resolveTreeNodeHighlight(
      "sibling",
      ["parent"],
      new Set(),
      new Set(),
      new Set(["child"]),
      new Set(["parent"]),
    );
    expect(siblingResolution.labelClassName).toBe(
      "representation-tree__label representation-tree__label--preview-contextual",
    );
  });

  it("retains confirmed direct highlight when a node is also previewed without extra hover class", () => {
    const resolution = resolveTreeNodeHighlight(
      "selectedNode",
      [],
      new Set(["selectedNode"]),
      new Set(),
      new Set(["selectedNode"]),
      new Set(),
    );
    expect(resolution.labelClassName).toBe(
      "representation-tree__label representation-tree__label--highlighted",
    );
  });
});
