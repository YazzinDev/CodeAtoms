// @vitest-environment jsdom
import { createElement, type ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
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

function renderTree(
  highlightProps: Partial<ComponentProps<typeof TreeRepresentationViewer>> = {},
): HTMLElement {
  const container = document.createElement("div");
  container.innerHTML = renderToStaticMarkup(
    createElement(TreeRepresentationViewer, {
      content: treeContentFixture,
      onFragmentClick: () => {},
      onFragmentHover: () => {},
      selectedDirectFragmentIds: new Set<string>(),
      selectedContextualFragmentIds: new Set<string>(),
      previewDirectFragmentIds: new Set<string>(),
      previewContextualFragmentIds: new Set<string>(),
      ...highlightProps,
    }),
  );
  return container;
}

function findTreeHighlightRegions(container: HTMLElement, highlightKind: string): HTMLElement[] {
  return [
    ...container.querySelectorAll<HTMLElement>(
      `.tree-highlight-layer--${highlightKind} .tree-highlight-layer__region`,
    ),
  ];
}

describe("TreeRepresentationViewer highlights", () => {
  it("draws one context box around a parent and all its selected descendants", () => {
    const container = renderTree({
      selectedContextualFragmentIds: new Set(["parent", "child", "sibling"]),
    });
    const contextualHighlightRegions = findTreeHighlightRegions(container, "contextual");
    expect(contextualHighlightRegions).toHaveLength(1);
    expect(contextualHighlightRegions[0].style.top).toBe("0px");
    expect(contextualHighlightRegions[0].style.height).toBe("72px");
    expect(contextualHighlightRegions[0].parentElement?.getAttribute("aria-hidden")).toBe("true");
  });

  it("keeps a complete context box around a directly selected child", () => {
    const container = renderTree({
      selectedContextualFragmentIds: new Set(["parent"]),
      selectedDirectFragmentIds: new Set(["child"]),
      optimizationChangeHighlight: {
        changedFragmentIds: new Set(["parent", "child"]),
        className: "optimization-change--before",
      },
    });
    const optimizationChangeRegions = findTreeHighlightRegions(container, "optimization-change");
    expect(optimizationChangeRegions).toHaveLength(1);
    expect(optimizationChangeRegions[0].classList.contains("optimization-change--before")).toBe(
      true,
    );
    expect(optimizationChangeRegions[0].style.height).toBe("72px");
    expect(findTreeHighlightRegions(container, "contextual")[0].style.height).toBe("72px");
    expect(findTreeHighlightRegions(container, "direct")[0].style.top).toBe("24px");
    expect(findTreeHighlightRegions(container, "direct")[0].style.height).toBe("24px");
  });

  it("retains context while previewing a child and retains a parent preview around selection", () => {
    const contextContainer = renderTree({
      selectedContextualFragmentIds: new Set(["parent"]),
      previewDirectFragmentIds: new Set(["child"]),
    });
    expect(findTreeHighlightRegions(contextContainer, "contextual")[0].style.height).toBe("72px");
    expect(findTreeHighlightRegions(contextContainer, "preview-direct")[0].style.top).toBe("24px");
    const previewContainer = renderTree({
      selectedDirectFragmentIds: new Set(["child"]),
      previewContextualFragmentIds: new Set(["parent"]),
      previewDirectFragmentIds: new Set(["parent", "child"]),
    });
    expect(findTreeHighlightRegions(previewContainer, "preview-contextual")[0].style.height).toBe(
      "72px",
    );
    expect(findTreeHighlightRegions(previewContainer, "preview-direct")).toHaveLength(1);
    expect(findTreeHighlightRegions(previewContainer, "preview-direct")[0].style.height).toBe(
      "72px",
    );
    expect(findTreeHighlightRegions(previewContainer, "direct")[0].style.height).toBe("24px");
  });

  it("keeps the subtree's full box height when only its first rows are rendered", () => {
    const container = renderTree({
      content: {
        roots: [
          {
            fragmentId: "parent",
            label: "Parent",
            children: Array.from({ length: 100 }, (_, childIndex) => ({
              fragmentId: `child-${childIndex}`,
              label: `Child ${childIndex}`,
              children: [],
            })),
          },
        ],
      },
      selectedContextualFragmentIds: new Set(["parent"]),
    });
    expect(findTreeHighlightRegions(container, "contextual")[0].style.height).toBe("2424px");
    expect(container.querySelectorAll('[role="treeitem"]').length).toBeLessThan(101);
  });

  it("renders flattened nodes with indentation guides and icons", () => {
    const container = renderTree();
    expect(
      [...container.querySelectorAll(".representation-tree__label")].map(
        (label) => label.textContent,
      ),
    ).toEqual(["Parent", "Child", "Sibling"]);
    expect(container.querySelectorAll(".representation-tree__icon")).toHaveLength(3);
    expect(container.querySelector(".representation-tree__indent-spacer")).not.toBeNull();
    expect(container.querySelector(".representation-tree__indent-guide")).not.toBeNull();
    expect(container.querySelectorAll(".tree-highlight-layer__region")).toHaveLength(0);
  });
});
