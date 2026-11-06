// @vitest-environment jsdom
import { createElement, type ComponentProps } from "react";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Stage } from "../../../../../src/domain/model/representation/Stage";
import { FragmentType } from "../../../../../src/domain/model/fragment/FragmentType";
import type { Representation } from "../../../../../src/domain/model/representation/Representation";
import { RepresentationPanel } from "../../../../../src/presentation/components/organisms/representation-panel/RepresentationPanel";
import { renderStatic } from "../../../support/renderStatic";

function textRepresentation(): Representation {
  return {
    id: "source",
    stage: Stage.JACK,
    sequenceNumber: 0,
    fragments: [{ id: "assignment", type: FragmentType.LET_STATEMENT }],
    content: {
      text: "let x = 5;",
      fragmentMappings: [{ fragmentId: "assignment", ranges: [{ startOffset: 0, endOffset: 9 }] }],
    },
  };
}

function treeRepresentation(): Representation {
  return {
    id: "syntax-tree",
    stage: Stage.AST,
    sequenceNumber: 1,
    fragments: [{ id: "class-main", type: FragmentType.CLASS_NODE }],
    content: { roots: [{ fragmentId: "class-main", label: "Class Main", children: [] }] },
  };
}

function panelProps(
  representation = textRepresentation(),
): ComponentProps<typeof RepresentationPanel> {
  return {
    representation,
    fragmentById: new Map(representation.fragments.map((fragment) => [fragment.id, fragment])),
    selectedDirectFragmentIds: new Set(),
    selectedContextualFragmentIds: new Set(),
    previewDirectFragmentIds: new Set(),
    previewContextualFragmentIds: new Set(),
    onFragmentClick: vi.fn(),
    onFragmentHover: vi.fn(),
  };
}

afterEach(cleanup);

describe("Representation panel", () => {
  it("names the displayed stage in a heading", () => {
    // Arrange
    const props = panelProps();

    // Act
    const panel = renderStatic(createElement(RepresentationPanel, props));

    // Assert
    expect(panel.getByRole("heading", { name: "JACK", level: 2 })).toBeDefined();
  });

  it("requests hiding when its named hide control is clicked", () => {
    // Arrange
    const onHideRepresentation = vi.fn();
    const panel = render(
      createElement(RepresentationPanel, {
        ...panelProps(treeRepresentation()),
        onHideRepresentation,
      }),
    );

    // Act
    fireEvent.click(panel.getByRole("button", { name: "Hide AST panel" }));

    // Assert
    expect(onHideRepresentation).toHaveBeenCalledOnce();
  });

  it("offers no hide control when hiding is unavailable", () => {
    // Arrange
    const props = panelProps();

    // Act
    const panel = renderStatic(createElement(RepresentationPanel, props));

    // Assert
    expect(panel.queryByRole("button", { name: "Hide JACK panel" })).toBeNull();
  });

  it("renders hierarchical content as a tree with its class label", () => {
    // Arrange
    const props = panelProps(treeRepresentation());

    // Act
    const panel = renderStatic(createElement(RepresentationPanel, props));

    // Assert
    expect(panel.getByRole("tree")).toBeDefined();
    expect(panel.getByRole("treeitem").textContent).toContain("Class Main");
  });
});
