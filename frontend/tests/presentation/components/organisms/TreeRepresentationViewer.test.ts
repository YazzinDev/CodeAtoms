// @vitest-environment jsdom
import { useState, createElement, type ComponentProps } from "react";
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { REMOVED } from "../../../../src/presentation/model/OptimizationChangeHighlight";
import { TreeRepresentationViewer } from "../../../../src/presentation/components/organisms/TreeRepresentationViewer";
import { TREE_ROW_HEIGHT_PX } from "../../../../src/application/services/RepresentationScrollService";
import { AstFragmentType } from "../../../../src/domain/model/fragment/AstFragmentType";
import { renderStatic } from "../../support/renderStatic";
import * as treeLayout from "../../../../src/presentation/hooks/useTreeHighlightLayout";

type TreeProps = ComponentProps<typeof TreeRepresentationViewer>;

function KeyboardTree(props: TreeProps) {
  const [target, setTarget] = useState<TreeProps["keyboardPreviewFragmentId"]>(null);
  return createElement(TreeRepresentationViewer, {
    ...props,
    keyboardPreviewFragmentId: target,
    onFragmentKeyboardPreview: (id) => {
      setTarget(id);
      props.onFragmentKeyboardPreview(id);
    },
  });
}

function treeProps(overrides: Partial<TreeProps> = {}): TreeProps {
  return {
    parentByFragmentId: new Map([
      ["child", "parent"],
      ["sibling", "parent"],
    ]),
    content: {
      root: {
        fragmentId: "parent",
        label: "Parent",
        children: [
          { fragmentId: "child", label: "Child", children: [] },
          { fragmentId: "sibling", label: "Sibling", children: [] },
        ],
      },
    },
    selectedRelatedFragments: {
      directFragmentIds: new Set(),
      contextualFragmentIds: new Set(),
    },
    previewDirectFragmentIds: new Set(),
    previewContextualFragmentIds: new Set(),
    keyboardPreviewFragmentId: null,
    onFragmentKeyboardPreview: vi.fn(),
    ...overrides,
  };
}

function treeRows(container: HTMLElement): HTMLElement[] {
  return [...container.querySelectorAll<HTMLElement>(".representation-tree__row")];
}

function treeRow(container: HTMLElement, label: string): HTMLElement {
  const row = treeRows(container).find(
    (candidate) => candidate.querySelector(".representation-tree__label")?.textContent === label,
  );
  if (!row) {
    throw new Error(`Expected a tree row labeled ${label}`);
  }
  return row;
}

/** Reads decorative overlay geometry in rows so font and row sizing remain configurable. */
function expectHighlightRows(
  container: HTMLElement,
  kind: string,
  expectedRows: { startRow: number; rowCount: number }[],
) {
  const regions = [
    ...container.querySelectorAll<HTMLElement>(
      `.tree-highlight-layer--${kind} .tree-highlight-layer__region`,
    ),
  ];
  expect(
    regions.map((region) => ({
      startRow: Number.parseFloat(region.style.top) / TREE_ROW_HEIGHT_PX,
      rowCount: Number.parseFloat(region.style.height) / TREE_ROW_HEIGHT_PX,
    })),
  ).toEqual(expectedRows);
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("Tree representation", () => {
  it("marks only directly selected rows for the darker other-file text", () => {
    const props = treeProps({
      sourceFileFragments: new Set(),
      previewDirectFragmentIds: new Set(["parent"]),
      selectedRelatedFragments: {
        directFragmentIds: new Set(["child"]),
        contextualFragmentIds: new Set(["parent"]),
      },
    });
    const view = renderStatic(createElement(TreeRepresentationViewer, props));
    const selectedRows = treeRows(view.container).filter((row) =>
      row.matches("[data-other-source-file].fragment-direct-text"),
    );
    expect(selectedRows).toEqual([treeRow(view.container, "Child")]);
  });

  it("outlines the navigated subtree independently of the broader selection preview", () => {
    vi.spyOn(treeLayout, "useTreeHighlightLayout").mockReturnValue(() => ({ left: 20, right: 80 }));
    const props = treeProps({
      previewDirectFragmentIds: new Set(["parent"]),
      keyboardPreviewFragmentId: "child",
    });
    const view = renderStatic(createElement(TreeRepresentationViewer, props));

    expectHighlightRows(view.container, "navigation", [{ startRow: 1, rowCount: 1 }]);
    const outline = view.container.querySelector<HTMLElement>(".fragment-navigation-target")!;
    expect(outline.style.left).toBe("17px");
    expect(outline.style.width).toBe("66px");

    const mousePreview = renderStatic(
      createElement(TreeRepresentationViewer, { ...props, keyboardPreviewFragmentId: null }),
    );
    expect(mousePreview.container.querySelector(".fragment-navigation-target")).toBeNull();
    expectHighlightRows(mousePreview.container, "preview-direct", [{ startRow: 0, rowCount: 3 }]);
  });

  it("outlines the direct target while its enclosing subtree keeps the context style", () => {
    vi.spyOn(treeLayout, "useTreeHighlightLayout").mockReturnValue(() => ({ left: 20, right: 80 }));
    const view = renderStatic(
      createElement(
        TreeRepresentationViewer,
        treeProps({
          previewDirectFragmentIds: new Set(["child"]),
          previewContextualFragmentIds: new Set(["parent"]),
          keyboardPreviewFragmentId: "child",
        }),
      ),
    );

    expectHighlightRows(view.container, "navigation", [{ startRow: 1, rowCount: 1 }]);
    expectHighlightRows(view.container, "preview-contextual", [{ startRow: 0, rowCount: 3 }]);
    expect(view.container.querySelectorAll(".fragment-navigation-target")).toHaveLength(1);
  });

  it("displays the complete AST labels", () => {
    const labels = [
      { id: "method", label: "Method UPPER.RUN", type: AstFragmentType.SUBROUTINE_NODE },
      { id: "local", label: "Local int VALUE", type: AstFragmentType.VAR_DEC_NODE },
      { id: "operator", label: "Operator Less than", type: AstFragmentType.OPERATOR_NODE },
      { id: "keyword", label: "Keyword True", type: AstFragmentType.KEYWORD_CONSTANT_NODE },
      { id: "string", label: 'String "LOCAL METHOD"', type: AstFragmentType.STRING_CONSTANT_NODE },
    ];
    const view = renderStatic(
      createElement(
        TreeRepresentationViewer,
        treeProps({
          content: {
            root: {
              fragmentId: "root",
              label: "Root",
              children: labels.map(({ id, label }) => ({ fragmentId: id, label, children: [] })),
            },
          },
          fragmentById: new Map(labels.map(({ id, type }) => [id, { id, type }])),
        }),
      ),
    );
    expect(
      treeRows(view.container).map(
        (row) => row.querySelector(".representation-tree__label")?.textContent,
      ),
    ).toEqual([
      "Root",
      "Method UPPER.RUN",
      "Local int VALUE",
      "Operator Less than",
      "Keyword True",
      'String "LOCAL METHOD"',
    ]);
  });

  it("merges the parent and selected descendants into one context box", () => {
    // Arrange
    const props = treeProps({
      selectedRelatedFragments: {
        directFragmentIds: new Set(),
        contextualFragmentIds: new Set(["parent", "child", "sibling"]),
      },
    });

    // Act
    const view = renderStatic(createElement(TreeRepresentationViewer, props));

    // Assert
    expectHighlightRows(view.container, "contextual", [{ startRow: 0, rowCount: 3 }]);
    expect(treeRows(view.container)).toHaveLength(3);
  });

  it("keeps full context and optimization boxes around a selected child", () => {
    // Arrange
    const props = treeProps({
      selectedRelatedFragments: {
        directFragmentIds: new Set(["child"]),
        contextualFragmentIds: new Set(["parent"]),
      },
      optimizationChangeHighlight: {
        changedFragmentIds: new Set(["parent", "child"]),
        ...REMOVED,
      },
    });

    // Act
    const view = renderStatic(createElement(TreeRepresentationViewer, props));

    // Assert
    expectHighlightRows(view.container, "optimization-change", [{ startRow: 0, rowCount: 3 }]);
    expectHighlightRows(view.container, "contextual", [{ startRow: 0, rowCount: 3 }]);
    expectHighlightRows(view.container, "direct", [{ startRow: 1, rowCount: 1 }]);
  });

  it("retains context while previewing a child", () => {
    // Arrange
    const props = treeProps({
      selectedRelatedFragments: {
        directFragmentIds: new Set(),
        contextualFragmentIds: new Set(["parent"]),
      },
      previewDirectFragmentIds: new Set(["child"]),
    });

    // Act
    const view = renderStatic(createElement(TreeRepresentationViewer, props));

    // Assert
    expectHighlightRows(view.container, "contextual", [{ startRow: 0, rowCount: 3 }]);
    expectHighlightRows(view.container, "preview-direct", [{ startRow: 1, rowCount: 1 }]);
  });

  it("retains a parent preview around a selected child", () => {
    // Arrange
    const props = treeProps({
      selectedRelatedFragments: {
        directFragmentIds: new Set(["child"]),
        contextualFragmentIds: new Set(),
      },
      previewContextualFragmentIds: new Set(["parent"]),
      previewDirectFragmentIds: new Set(["parent", "child"]),
    });

    // Act
    const view = renderStatic(createElement(TreeRepresentationViewer, props));

    // Assert
    expectHighlightRows(view.container, "preview-contextual", [{ startRow: 0, rowCount: 3 }]);
    expectHighlightRows(view.container, "preview-direct", [{ startRow: 0, rowCount: 3 }]);
    expectHighlightRows(view.container, "direct", [{ startRow: 1, rowCount: 1 }]);
  });

  it("announces the focused fragment and its relationship without repeating the viewer name", () => {
    const view = render(
      createElement(
        KeyboardTree,
        treeProps({
          title: "AST",
          selectedRelatedFragments: {
            directFragmentIds: new Set(["child"]),
            contextualFragmentIds: new Set(["parent"]),
          },
          previewContextualFragmentIds: new Set(["parent"]),
        }),
      ),
    );
    const tree = view.getByRole("application", { name: "AST" });
    const announcement = view.container.querySelector('[aria-live="polite"]')!;
    act(() => tree.focus());
    expect(announcement.textContent).toBe("");
    fireEvent.keyDown(tree, { key: "ArrowDown" });
    expect(announcement.textContent).toBe("Child. Direct match.");
    fireEvent.keyDown(tree, { key: "ArrowUp" });
    expect(announcement.textContent).toBe("Parent. Related context.");
    fireEvent.keyDown(tree, { key: "ArrowDown" });
    fireEvent.keyDown(tree, { key: "ArrowDown" });
    expect(announcement.textContent).toBe("Sibling. Related context.");
    expect(document.activeElement).toBe(tree);
    expect(tree.getAttribute("aria-label")).toBe("AST");
    expect(view.queryByRole("group")).toBeNull();
  });

  it("announces a child as a direct match when its parent is directly highlighted", () => {
    const view = render(
      createElement(
        KeyboardTree,
        treeProps({
          selectedRelatedFragments: {
            directFragmentIds: new Set(["parent"]),
            contextualFragmentIds: new Set(),
          },
        }),
      ),
    );
    fireEvent.keyDown(document.body, { key: "Tab" });
    act(() => view.getByRole("application").focus());
    fireEvent.keyUp(view.getByRole("application"), { key: "Tab" });

    expect(view.container.querySelector('[aria-live="polite"]')?.textContent).toBe(
      "Child. Direct match.",
    );
  });

  it("covers the full subtree while only a window of its rows is rendered", () => {
    // Arrange
    const childCount = 100;
    const props = treeProps({
      content: {
        root: {
          fragmentId: "parent",
          label: "Parent",
          children: Array.from({ length: childCount }, (_, childIndex) => ({
            fragmentId: `child-${childIndex}`,
            label: `Child ${childIndex}`,
            children: [],
          })),
        },
      },
      selectedRelatedFragments: {
        directFragmentIds: new Set(),
        contextualFragmentIds: new Set(["parent"]),
      },
    });

    // Act
    const view = renderStatic(createElement(TreeRepresentationViewer, props));

    // Assert
    expectHighlightRows(view.container, "contextual", [{ startRow: 0, rowCount: childCount + 1 }]);
    const rows = treeRows(view.container);
    expect(rows.length).toBeLessThan(childCount + 1);
  });

  it("renders visible labels in depth-first order", () => {
    // Arrange
    const props = treeProps();

    // Act
    const view = renderStatic(createElement(TreeRepresentationViewer, props));

    // Assert
    const rows = treeRows(view.container);
    expect(
      rows.map((row) => row.querySelector(".representation-tree__label")?.textContent),
    ).toEqual(["Parent", "Child", "Sibling"]);
    expectHighlightRows(view.container, "direct", []);
    expectHighlightRows(view.container, "contextual", []);
  });

  it("reports the clicked fragment once", () => {
    // Arrange
    vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(300);
    vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockReturnValue(500);
    const onFragmentClick = vi.fn();
    const view = render(createElement(TreeRepresentationViewer, treeProps({ onFragmentClick })));

    // Act
    fireEvent.click(treeRow(view.container, "Child"));

    // Assert
    expect(onFragmentClick).toHaveBeenCalledExactlyOnceWith("child");
  });

  it("displays and selects a Pascal assignment using its visible label", () => {
    // Arrange
    vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(300);
    vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockReturnValue(500);
    const onFragmentClick = vi.fn();
    const props = treeProps({
      onFragmentClick,
      fragmentById: new Map([["child", { id: "child", type: "PASCAL_ASSIGNMENT" }]]),
    });
    const view = render(createElement(TreeRepresentationViewer, props));

    // Act
    const childRow = treeRow(view.container, "Child");
    fireEvent.click(childRow);

    // Assert
    expect(childRow.querySelector('[title="Terminal / Literal"]')).not.toBeNull();
    expect(onFragmentClick).toHaveBeenCalledExactlyOnceWith("child");
  });

  it("reports entering and leaving a fragment as hover changes", () => {
    // Arrange
    vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(300);
    vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockReturnValue(500);
    const onFragmentHover = vi.fn();
    const view = render(createElement(TreeRepresentationViewer, treeProps({ onFragmentHover })));
    const childRow = treeRow(view.container, "Child");

    // Act
    fireEvent.mouseEnter(childRow);
    fireEvent.mouseLeave(childRow);

    // Assert
    expect(onFragmentHover.mock.calls).toEqual([["child"], [null]]);
  });

  it("enters at marked rows and keeps the last row among equally marked matches", () => {
    vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(300);
    const onFragmentClick = vi.fn();
    const props = treeProps({
      selectedRelatedFragments: {
        directFragmentIds: new Set(["sibling", "child"]),
        contextualFragmentIds: new Set(["parent"]),
      },
      onFragmentClick,
    });
    const view = render(createElement(KeyboardTree, props));
    const tree = view.getByRole("application");
    const enterTreeByTab = (shiftKey = false) => {
      fireEvent.keyDown(document.body, { key: "Tab", shiftKey });
      act(() => tree.focus());
      fireEvent.keyUp(tree, { key: "Tab", shiftKey });
      return tree.querySelector(".representation-tree__row--focused")?.id;
    };
    expect(enterTreeByTab()).toBe(treeRow(view.container, "Child").id);
    expect(props.onFragmentKeyboardPreview).toHaveBeenLastCalledWith("child");

    fireEvent.keyDown(tree, { key: "ArrowDown" });
    expect(props.onFragmentKeyboardPreview).toHaveBeenLastCalledWith("sibling");
    act(() => tree.blur());
    expect(props.onFragmentKeyboardPreview).toHaveBeenLastCalledWith(null);
    expect(enterTreeByTab(true)).toBe(treeRow(view.container, "Sibling").id);
    expect(props.onFragmentKeyboardPreview).toHaveBeenLastCalledWith("sibling");

    act(() => tree.blur());
    view.rerender(
      createElement(KeyboardTree, {
        ...props,
        selectedRelatedFragments: {
          ...props.selectedRelatedFragments,
          directFragmentIds: new Set(["other-view"]),
        },
      }),
    );
    expect(enterTreeByTab(true)).toBe(treeRow(view.container, "Child").id);
    expect(props.onFragmentKeyboardPreview).toHaveBeenLastCalledWith("child");
    const announcement = view.container.querySelector('[aria-live="polite"]')!;
    expect(announcement.textContent).toBe("Child. Related context.");
    fireEvent.keyDown(tree, { key: "ArrowDown" });
    expect(announcement.textContent).toBe("Sibling. Related context.");
    expect(onFragmentClick).not.toHaveBeenCalled();
  });

  it("moves focus vertically and selects only on Space", () => {
    vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(300);
    vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockReturnValue(500);
    const onFragmentClick = vi.fn();
    const view = render(createElement(KeyboardTree, treeProps({ onFragmentClick })));
    const tree = view.getByRole("application");
    tree.focus();
    fireEvent.keyDown(tree, { key: "ArrowDown" });
    fireEvent.keyDown(tree, { key: "ArrowDown" });
    expect(onFragmentClick).not.toHaveBeenCalled();
    expect(view.container.querySelector('[aria-live="polite"]')?.textContent).toBe(
      "Child. No match.",
    );
    const spaceKey = new KeyboardEvent("keydown", { key: " ", bubbles: true, cancelable: true });

    fireEvent(tree, spaceKey);

    expect(onFragmentClick).toHaveBeenCalledExactlyOnceWith("child");
    expect(spaceKey.defaultPrevented).toBe(true);
    expect(view.container.querySelector('[aria-live="polite"]')?.textContent).toBe("");
  });

  it("scrolls the focused tree horizontally without selecting a node", () => {
    const onFragmentClick = vi.fn();
    const view = render(createElement(TreeRepresentationViewer, treeProps({ onFragmentClick })));
    const tree = view.getByRole("application");
    tree.focus();
    fireEvent.keyDown(tree, { key: "PageDown", altKey: true });
    expect(tree.scrollLeft).toBeGreaterThan(0);
    expect(onFragmentClick).not.toHaveBeenCalled();
    fireEvent.keyUp(tree, { key: "PageDown" });
  });
});
