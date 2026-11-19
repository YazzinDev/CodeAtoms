// @vitest-environment jsdom
import { createElement, type ComponentProps } from "react";
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { TreeRepresentationViewer } from "../../../../src/presentation/components/organisms/TreeRepresentationViewer";
import { TREE_ROW_HEIGHT_PX } from "../../../../src/application/services/RepresentationScrollService";
import { AstFragmentType } from "../../../../src/domain/model/fragment/AstFragmentType";
import { renderStatic } from "../../support/renderStatic";

type TreeProps = ComponentProps<typeof TreeRepresentationViewer>;

function treeProps(overrides: Partial<TreeProps> = {}): TreeProps {
  return {
    content: {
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
    },
    selectedDirectFragmentIds: new Set(),
    selectedContextualFragmentIds: new Set(),
    previewDirectFragmentIds: new Set(),
    previewContextualFragmentIds: new Set(),
    onFragmentKeyboardPreview: vi.fn(),
    ...overrides,
  };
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
  it("displays AST labels and exposes them to screen readers", () => {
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
            roots: labels.map(({ id, label }) => ({ fragmentId: id, label, children: [] })),
          },
          fragmentById: new Map(labels.map(({ id, type }) => [id, { id, type }])),
        }),
      ),
    );
    expect(view.getAllByRole("option").map((row) => row.getAttribute("aria-label"))).toEqual([
      "Method UPPER.RUN, depth 1",
      "Local int VALUE, depth 1",
      "Operator Less than, depth 1",
      "Keyword True, depth 1",
      'String "LOCAL METHOD", depth 1',
    ]);
  });

  it("merges the parent and selected descendants into one context box", () => {
    // Arrange
    const props = treeProps({
      selectedContextualFragmentIds: new Set(["parent", "child", "sibling"]),
    });

    // Act
    const view = renderStatic(createElement(TreeRepresentationViewer, props));

    // Assert
    expectHighlightRows(view.container, "contextual", [{ startRow: 0, rowCount: 3 }]);
    expect(view.getAllByRole("option")).toHaveLength(3);
  });

  it("keeps full context and optimization boxes around a selected child", () => {
    // Arrange
    const props = treeProps({
      selectedContextualFragmentIds: new Set(["parent"]),
      selectedDirectFragmentIds: new Set(["child"]),
      optimizationChangeHighlight: {
        changedFragmentIds: new Set(["parent", "child"]),
        className: "optimization-change--before",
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
      selectedContextualFragmentIds: new Set(["parent"]),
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
      selectedDirectFragmentIds: new Set(["child"]),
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

  it("exposes selected and preview relationship types on affected options", () => {
    const view = renderStatic(
      createElement(
        TreeRepresentationViewer,
        treeProps({
          selectedDirectFragmentIds: new Set(["child"]),
          selectedContextualFragmentIds: new Set(["parent"]),
          previewContextualFragmentIds: new Set(["parent"]),
        }),
      ),
    );
    const parent = view.getByRole("option", { name: "Parent, depth 1" });
    const child = view.getByRole("option", { name: "Child, depth 2" });
    expect(parent.querySelector(".ui-accessible-text")?.id).toBe(
      parent.getAttribute("aria-describedby"),
    );
    expect(parent.querySelector(".ui-accessible-text")?.textContent).toBe(
      "Contextual relation. Contextual relation preview",
    );
    expect(child.querySelector(".ui-accessible-text")?.textContent).toBe("Direct transformation");
  });

  it("covers the full subtree while only a window of its rows is rendered", () => {
    // Arrange
    const childCount = 100;
    const props = treeProps({
      content: {
        roots: [
          {
            fragmentId: "parent",
            label: "Parent",
            children: Array.from({ length: childCount }, (_, childIndex) => ({
              fragmentId: `child-${childIndex}`,
              label: `Child ${childIndex}`,
              children: [],
            })),
          },
        ],
      },
      selectedContextualFragmentIds: new Set(["parent"]),
    });

    // Act
    const view = renderStatic(createElement(TreeRepresentationViewer, props));

    // Assert
    expectHighlightRows(view.container, "contextual", [{ startRow: 0, rowCount: childCount + 1 }]);
    const rows = view.getAllByRole("option");
    expect(rows.length).toBeLessThan(childCount + 1);
    expect(rows.map((row) => row.getAttribute("aria-posinset"))).toEqual(
      rows.map((_, rowIndex) => String(rowIndex + 1)),
    );
    expect(rows.every((row) => row.getAttribute("aria-setsize") === String(childCount + 1))).toBe(
      true,
    );
  });

  it("exposes labels and nesting levels in depth-first order", () => {
    // Arrange
    const props = treeProps();

    // Act
    const view = renderStatic(createElement(TreeRepresentationViewer, props));

    // Assert
    const rows = view.getAllByRole("option");
    expect(rows.map((row) => row.textContent)).toEqual(["Parent", "Child", "Sibling"]);
    expect(rows.map((row) => row.getAttribute("aria-label"))).toEqual([
      "Parent, depth 1",
      "Child, depth 2",
      "Sibling, depth 2",
    ]);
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
    fireEvent.click(view.getByRole("option", { name: "Child, depth 2" }));

    // Assert
    expect(onFragmentClick).toHaveBeenCalledExactlyOnceWith("child");
  });

  it("displays and selects a fragment with a producer-defined type", () => {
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
    const childRow = view.getByRole("option", { name: "Child, depth 2" });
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
    const childRow = view.getByRole("option", { name: "Child, depth 2" });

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
      selectedDirectFragmentIds: new Set(["sibling", "child"]),
      selectedContextualFragmentIds: new Set(["parent"]),
      onFragmentClick,
    });
    const view = render(createElement(TreeRepresentationViewer, props));
    const tree = view.getByRole("listbox");
    const enterTreeByTab = (shiftKey = false) => {
      fireEvent.keyDown(document.body, { key: "Tab", shiftKey });
      act(() => tree.focus());
      fireEvent.keyUp(tree, { key: "Tab", shiftKey });
      return tree.getAttribute("aria-activedescendant");
    };
    expect(enterTreeByTab()).toBe(view.getByRole("option", { name: "Child, depth 2" }).id);
    expect(props.onFragmentKeyboardPreview).toHaveBeenLastCalledWith("child");

    fireEvent.keyDown(tree, { key: "ArrowDown" });
    expect(props.onFragmentKeyboardPreview).toHaveBeenLastCalledWith("sibling");
    act(() => tree.blur());
    expect(props.onFragmentKeyboardPreview).toHaveBeenLastCalledWith(null);
    expect(enterTreeByTab(true)).toBe(view.getByRole("option", { name: "Sibling, depth 2" }).id);
    expect(props.onFragmentKeyboardPreview).toHaveBeenLastCalledWith("sibling");

    act(() => tree.blur());
    view.rerender(
      createElement(TreeRepresentationViewer, {
        ...props,
        selectedDirectFragmentIds: new Set(["other-view"]),
      }),
    );
    expect(enterTreeByTab(true)).toBe(view.getByRole("option", { name: "Child, depth 2" }).id);
    expect(props.onFragmentKeyboardPreview).toHaveBeenLastCalledWith("child");
    expect(onFragmentClick).not.toHaveBeenCalled();
  });

  it("moves focus vertically and selects only on Space", () => {
    vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(300);
    vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockReturnValue(500);
    const onFragmentClick = vi.fn();
    const view = render(createElement(TreeRepresentationViewer, treeProps({ onFragmentClick })));
    const tree = view.getByRole("listbox");
    tree.focus();
    fireEvent.keyDown(tree, { key: "ArrowDown" });
    expect(onFragmentClick).not.toHaveBeenCalled();
    expect(tree.getAttribute("aria-activedescendant")).toBe(
      view.getByRole("option", { name: "Child, depth 2" }).id,
    );
    fireEvent.keyDown(tree, { key: " " });
    expect(onFragmentClick).toHaveBeenCalledExactlyOnceWith("child");
  });

  it("prevents Space from scrolling an empty tree", () => {
    const view = render(
      createElement(TreeRepresentationViewer, treeProps({ content: { roots: [] } })),
    );
    const spaceKey = new KeyboardEvent("keydown", { key: " ", bubbles: true, cancelable: true });

    fireEvent(view.getByRole("listbox"), spaceKey);

    expect(spaceKey.defaultPrevented).toBe(true);
  });

  it("scrolls the focused tree horizontally without selecting a node", () => {
    const onFragmentClick = vi.fn();
    const view = render(createElement(TreeRepresentationViewer, treeProps({ onFragmentClick })));
    const tree = view.getByRole("listbox");
    tree.focus();
    fireEvent.keyDown(tree, { key: "PageDown", altKey: true });
    expect(tree.scrollLeft).toBeGreaterThan(0);
    expect(onFragmentClick).not.toHaveBeenCalled();
    fireEvent.keyUp(tree, { key: "PageDown" });
  });
});
