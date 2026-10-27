import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { FragmentId } from "../../src/domain/model/fragment/FragmentId";
import { TreeRepresentationViewer } from "../../src/presentation/components/organisms/TreeRepresentationViewer";

const treeContentFixture = {
  roots: [
    {
      fragmentId: "parent",
      label: "Parent",
      children: [
        { fragmentId: "child", label: "Child", children: [] },
        { fragmentId: "sibling", label: "Sibling", children: [] },
      ],
    },
  ],
};

describe("TreeRepresentationViewer previews", () => {
  it("combines direct preview with inherited contextual selection", () => {
    const markup = renderToStaticMarkup(
      createElement(TreeRepresentationViewer, {
        content: treeContentFixture,
        selectedDirectFragmentIds: new Set<FragmentId>(),
        selectedContextualFragmentIds: new Set(["parent"]),
        previewDirectFragmentIds: new Set(["child"]),
        previewContextualFragmentIds: new Set<FragmentId>(),
      }),
    );
    expect(markup).toContain('representation-tree__label--contextual">Parent</span>');
    expect(markup).toContain(
      'representation-tree__label--preview representation-tree__label--contextual">Child</span>',
    );
    expect(markup).toContain('representation-tree__label--contextual">Sibling</span>');
  });

  it("inherits a parent preview while preserving a confirmed child selection", () => {
    const markup = renderToStaticMarkup(
      createElement(TreeRepresentationViewer, {
        content: treeContentFixture,
        selectedDirectFragmentIds: new Set(["child"]),
        selectedContextualFragmentIds: new Set<FragmentId>(),
        previewDirectFragmentIds: new Set(["parent"]),
        previewContextualFragmentIds: new Set<FragmentId>(),
      }),
    );
    expect(markup).toContain('representation-tree__label--preview">Parent</span>');
    expect(markup).toContain('representation-tree__label--highlighted">Child</span>');
    expect(markup).toContain('representation-tree__label--preview">Sibling</span>');
  });

  it("inherits contextual previews while allowing directly related children to use a background", () => {
    const markup = renderToStaticMarkup(
      createElement(TreeRepresentationViewer, {
        content: treeContentFixture,
        selectedDirectFragmentIds: new Set<FragmentId>(),
        selectedContextualFragmentIds: new Set<FragmentId>(),
        previewDirectFragmentIds: new Set(["child"]),
        previewContextualFragmentIds: new Set(["parent"]),
      }),
    );
    expect(markup).toContain('representation-tree__label--preview-contextual">Parent</span>');
    expect(markup).toContain('representation-tree__label--preview">Child</span>');
    expect(markup).toContain('representation-tree__label--preview-contextual">Sibling</span>');
  });

  it("renders indentation guide elements corresponding to nesting depth", () => {
    const markup = renderToStaticMarkup(
      createElement(TreeRepresentationViewer, {
        content: treeContentFixture,
        selectedDirectFragmentIds: new Set(),
        selectedContextualFragmentIds: new Set(),
        previewDirectFragmentIds: new Set(),
        previewContextualFragmentIds: new Set(),
      }),
    );
    expect(markup).toContain("representation-tree__indent-spacer");
    expect(markup).toContain("representation-tree__indent-guide");
  });

  it("renders all hierarchical tree nodes in flattened order with node icons", () => {
    const markup = renderToStaticMarkup(
      createElement(TreeRepresentationViewer, {
        content: treeContentFixture,
        selectedDirectFragmentIds: new Set(),
        selectedContextualFragmentIds: new Set(),
        previewDirectFragmentIds: new Set(),
        previewContextualFragmentIds: new Set(),
      }),
    );
    expect(markup).toContain("Parent</span>");
    expect(markup).toContain("Child</span>");
    expect(markup).toContain("Sibling</span>");
    expect(markup).toContain("representation-tree__icon");
  });
});
