import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { FragmentId } from "../../src/domain/model/fragment/FragmentId.ts";
import type { Representation } from "../../src/domain/model/representation/Representation.ts";
import { RepresentationPanel } from "../../src/presentation/components/organisms/representation-panel/RepresentationPanel.tsx";

import { Stage } from "../../src/domain/model/representation/Stage";
import { FragmentType } from "../../src/domain/model/fragment/FragmentType";

const mockTextRepresentation: Representation = {
  id: "rep-text",
  stage: Stage.JACK,
  sequenceNumber: 1,
  fragments: [
    {
      id: "frag-1",
      type: FragmentType.LET_STATEMENT,
    },
  ],
  content: {
    text: "let x = 5;",
    fragmentMappings: [
      {
        fragmentId: "frag-1",
        ranges: [
          {
            startOffset: 0,
            endOffset: 10,
          },
        ],
      },
    ],
  },
};

const mockTreeRepresentation: Representation = {
  id: "rep-tree",
  stage: Stage.AST,
  sequenceNumber: 2,
  fragments: [
    {
      id: "frag-tree-root",
      type: FragmentType.CLASS_NODE,
    },
  ],
  content: {
    roots: [
      {
        fragmentId: "frag-tree-root",
        label: "Class Main",
        children: [],
      },
    ],
  },
};

describe("RepresentationPanel", () => {
  it("renders the stage title", () => {
    const markup = renderToStaticMarkup(
      createElement(RepresentationPanel, {
        representation: mockTextRepresentation,
        selectedDirectFragmentIds: new Set<FragmentId>(),
        selectedContextualFragmentIds: new Set<FragmentId>(),
        previewDirectFragmentIds: new Set<FragmentId>(),
        previewContextualFragmentIds: new Set<FragmentId>(),
        onFragmentClick: () => {},
        onFragmentHover: () => {},
      }),
    );

    expect(markup).toContain("<h2>JACK</h2>");
  });

  it("renders close button when onClose handler is provided", () => {
    const markup = renderToStaticMarkup(
      createElement(RepresentationPanel, {
        representation: mockTextRepresentation,
        selectedDirectFragmentIds: new Set<FragmentId>(),
        selectedContextualFragmentIds: new Set<FragmentId>(),
        previewDirectFragmentIds: new Set<FragmentId>(),
        previewContextualFragmentIds: new Set<FragmentId>(),
        onHideRepresentation: () => {},
        onFragmentClick: () => {},
        onFragmentHover: () => {},
      }),
    );

    expect(markup).toContain('type="button"');
    expect(markup).toContain('aria-label="Hide JACK panel"');
  });

  it("omits close button when onClose handler is not provided", () => {
    const markup = renderToStaticMarkup(
      createElement(RepresentationPanel, {
        representation: mockTextRepresentation,
        selectedDirectFragmentIds: new Set<FragmentId>(),
        selectedContextualFragmentIds: new Set<FragmentId>(),
        previewDirectFragmentIds: new Set<FragmentId>(),
        previewContextualFragmentIds: new Set<FragmentId>(),
        onFragmentClick: () => {},
        onFragmentHover: () => {},
      }),
    );

    expect(markup).not.toContain('aria-label="Hide JACK panel"');
  });

  it("renders tree representation viewer for hierarchical tree content", () => {
    const markup = renderToStaticMarkup(
      createElement(RepresentationPanel, {
        representation: mockTreeRepresentation,
        selectedDirectFragmentIds: new Set<FragmentId>(),
        selectedContextualFragmentIds: new Set<FragmentId>(),
        previewDirectFragmentIds: new Set<FragmentId>(),
        previewContextualFragmentIds: new Set<FragmentId>(),
        onFragmentClick: () => {},
        onFragmentHover: () => {},
      }),
    );

    expect(markup).toContain("representation-tree-viewport");
    expect(markup).toContain("Class Main");
  });
});
