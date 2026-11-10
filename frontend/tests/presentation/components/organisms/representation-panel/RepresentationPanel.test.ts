// @vitest-environment jsdom
import { createElement, type ComponentProps } from "react";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { JackStage } from "../../../../../src/domain/model/representation/JackStage";
import { JackFragmentType } from "../../../../../src/domain/model/fragment/JackFragmentType";
import { AstFragmentType } from "../../../../../src/domain/model/fragment/AstFragmentType";
import type { Representation } from "../../../../../src/domain/model/representation/Representation";
import * as syntaxExtensions from "../../../../../src/presentation/codemirror/syntax/representationSyntaxExtension";
import { RepresentationPanel } from "../../../../../src/presentation/components/organisms/representation-panel/RepresentationPanel";
import { renderStatic } from "../../../support/renderStatic";

function textRepresentation(): Representation {
  return {
    sources: [],
    id: "source",
    stage: JackStage.JACK,
    sequenceNumber: 0,
    fragments: [{ id: "assignment", type: JackFragmentType.LET_STATEMENT }],
    content: {
      text: "let x = 5;",
      lineNumberMappings: [],
      fragmentTextMappings: [
        { fragmentId: "assignment", ranges: [{ startOffset: 0, endOffset: 9 }] },
      ],
    },
  };
}

function treeRepresentation(): Representation {
  return {
    sources: [],
    id: "syntax-tree",
    stage: JackStage.AST,
    sequenceNumber: 1,
    fragments: [{ id: "class-main", type: AstFragmentType.CLASS_NODE }],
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
    onFragmentKeyboardPreview: vi.fn(),
  };
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("Representation panel", () => {
  it("uses text syntax independently of the representation stage", () => {
    const representation: Representation = {
      ...textRepresentation(),
      stage: "CUSTOM_SOURCE",
      content: {
        text: "let x = 5;",
        syntax: "jack",
        lineNumberMappings: [],
        fragmentTextMappings: [],
      },
    };
    const syntaxSelection = vi.spyOn(syntaxExtensions, "representationSyntaxExtension");

    renderStatic(createElement(RepresentationPanel, panelProps(representation)));

    expect(syntaxSelection).toHaveBeenCalledWith("jack", "let x = 5;");
  });

  it("names the displayed stage in a heading", () => {
    // Arrange
    const props = panelProps();

    // Act
    const panel = renderStatic(createElement(RepresentationPanel, props));

    // Assert
    expect(panel.getByRole("heading", { name: "JACK", level: 2 })).toBeDefined();
  });

  it("renders an unfamiliar stage using its identifier", () => {
    const representation = { ...treeRepresentation(), stage: "PASCAL_PARSE_TREE" };
    const panel = renderStatic(createElement(RepresentationPanel, panelProps(representation)));

    expect(panel.getByRole("heading", { name: "PASCAL_PARSE_TREE" })).toBeDefined();
    expect(panel.getByRole("listbox", { name: "PASCAL_PARSE_TREE" })).toBeDefined();
  });

  it("requests hiding without clearing the selected fragment", () => {
    // Arrange
    const onHideRepresentation = vi.fn();
    const clearFragmentSelection = vi.fn();
    const panel = render(
      createElement(RepresentationPanel, {
        ...panelProps(treeRepresentation()),
        onHideRepresentation,
      }),
    );

    // Act
    document.addEventListener("click", clearFragmentSelection);
    fireEvent.click(panel.getByRole("button", { name: "Hide AST panel" }));
    document.removeEventListener("click", clearFragmentSelection);

    // Assert
    expect(onHideRepresentation).toHaveBeenCalledOnce();
    expect(clearFragmentSelection).not.toHaveBeenCalled();
  });

  it("moves focus to the adjacent representation when hiding a panel", () => {
    const ast = treeRepresentation();
    const optimizedAst = { ...treeRepresentation(), stage: JackStage.OPTIMIZED_AST };
    const view = render(
      createElement(
        "div",
        null,
        createElement(RepresentationPanel, { ...panelProps(ast), onHideRepresentation: vi.fn() }),
        createElement(RepresentationPanel, {
          ...panelProps(optimizedAst),
          onHideRepresentation: vi.fn(),
        }),
      ),
    );
    fireEvent.click(view.getByRole("button", { name: "Hide AST panel" }));
    expect(document.activeElement).toBe(view.getByRole("listbox", { name: "OPTIMIZED_AST" }));
    fireEvent.click(view.getByRole("button", { name: "Hide OPTIMIZED_AST panel" }));
    expect(document.activeElement).toBe(view.getByRole("listbox", { name: "AST" }));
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
    expect(panel.getByRole("listbox", { name: "AST" })).toBeDefined();
    expect(panel.getByRole("option").textContent).toContain("Class Main");
  });

  it("names the optimized AST separately", () => {
    const representation = { ...treeRepresentation(), stage: JackStage.OPTIMIZED_AST };
    const panel = renderStatic(createElement(RepresentationPanel, panelProps(representation)));
    expect(panel.getByRole("listbox", { name: "OPTIMIZED_AST" })).toBeDefined();
  });
});
