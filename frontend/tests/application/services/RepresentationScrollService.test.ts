import { describe, expect, it } from "vitest";
import { projectTreeRows } from "../../../src/application/services/TreeRowProjectionService";
import type { FragmentId } from "../../../src/domain/model/fragment/FragmentId";
import type { FragmentTextMapping } from "../../../src/domain/model/representation/content/FragmentTextMapping";
import {
  calculateTextScrollTarget,
  calculateTreeScrollTarget,
  TREE_INDENTATION_GUIDE_WIDTH_PX,
  TREE_INDENTATION_SPACER_WIDTH_PX,
  type TextViewportMetrics,
  type TreeContainerMetrics,
} from "../../../src/application/services/RepresentationScrollService";

function createMockTextViewport(options: {
  readonly clientHeight: number;
  readonly scrollHeight: number;
  readonly defaultLineHeight?: number;
  readonly docLength?: number;
  readonly lineBlocksByOffset?: Record<number, { top: number; bottom: number; height: number }>;
}): TextViewportMetrics {
  const lineBlocks = options.lineBlocksByOffset ?? {};
  const lineHeight = options.defaultLineHeight ?? 20;
  return {
    clientHeight: options.clientHeight,
    scrollHeight: options.scrollHeight,
    defaultLineHeight: lineHeight,
    docLength: options.docLength ?? 500,
    resolveLineLayoutAtOffset: (offset: number) => {
      const match = lineBlocks[offset] ?? {
        top: offset * lineHeight,
        bottom: (offset + 1) * lineHeight,
        height: lineHeight,
      };
      return match;
    },
  };
}

const mockTextMappings: readonly FragmentTextMapping[] = [
  {
    fragmentId: "F_DIRECT_1",
    ranges: [{ startOffset: 10, endOffset: 20 }],
  },
  {
    fragmentId: "F_DIRECT_2",
    ranges: [{ startOffset: 30, endOffset: 40 }],
  },
  {
    fragmentId: "F_CONTEXT_1",
    ranges: [{ startOffset: 50, endOffset: 80 }],
  },
];

function createMockTreeContainer(options: {
  readonly clientHeight: number;
  readonly scrollHeight: number;
  readonly clientWidth?: number;
  readonly scrollWidth?: number;
}): TreeContainerMetrics {
  return {
    clientHeight: options.clientHeight,
    scrollHeight: options.scrollHeight,
    clientWidth: options.clientWidth ?? 350,
    scrollWidth: options.scrollWidth ?? 800,
  };
}

const mockProjectedTreeRows = projectTreeRows([
  {
    fragmentId: "T_ROOT",
    label: "Class Main",
    children: [
      {
        fragmentId: "T_SUBROUTINE",
        label: "Function main",
        children: [
          {
            fragmentId: "T_STATEMENT_1",
            label: "let a = 1;",
            children: [{ fragmentId: "T_EXPRESSION_1", label: "1", children: [] }],
          },
          { fragmentId: "T_STATEMENT_2", label: "let b = 2;", children: [] },
        ],
      },
    ],
  },
]);

describe("RepresentationScrollService - Text", () => {
  it("returns null when no matching fragments exist", () => {
    // Arrange
    const viewport = createMockTextViewport({ clientHeight: 300, scrollHeight: 1000 });

    // Act
    const target = calculateTextScrollTarget(
      mockTextMappings,
      new Set(["F_OTHER"]),
      new Set(),
      viewport,
    );

    // Assert
    expect(target).toBeNull();
  });

  it("returns null when viewport height is zero", () => {
    // Arrange
    const viewport = createMockTextViewport({ clientHeight: 0, scrollHeight: 1000 });

    // Act
    const target = calculateTextScrollTarget(
      mockTextMappings,
      new Set(["F_DIRECT_1"]),
      new Set(),
      viewport,
    );

    // Assert
    expect(target).toBeNull();
  });

  it("centers span when span height fits within viewport", () => {
    // Arrange
    const viewport = createMockTextViewport({
      clientHeight: 400,
      scrollHeight: 2000,
      lineBlocksByOffset: {
        10: { top: 200, bottom: 220, height: 20 },
        40: { top: 280, bottom: 300, height: 20 },
      },
    });

    // Act
    const target = calculateTextScrollTarget(
      mockTextMappings,
      new Set<FragmentId>(["F_DIRECT_1", "F_DIRECT_2"]),
      new Set<FragmentId>(),
      viewport,
    );

    // Assert
    expect(target).not.toBeNull();
    expect(target?.targetScrollTop).toBe(50);
  });

  it("aligns first fragment at top with two lines padding when span exceeds viewport", () => {
    // Arrange
    const viewport = createMockTextViewport({
      clientHeight: 300,
      scrollHeight: 2500,
      defaultLineHeight: 20,
      lineBlocksByOffset: {
        10: { top: 500, bottom: 520, height: 20 },
        40: { top: 1180, bottom: 1200, height: 20 },
      },
    });

    // Act
    const target = calculateTextScrollTarget(
      mockTextMappings,
      new Set<FragmentId>(["F_DIRECT_1", "F_DIRECT_2"]),
      new Set<FragmentId>(),
      viewport,
    );

    // Assert
    expect(target).not.toBeNull();
    expect(target?.targetScrollTop).toBe(460);
  });

  it("prioritizes direct fragments over contextual fragments", () => {
    // Arrange
    const viewport = createMockTextViewport({
      clientHeight: 400,
      scrollHeight: 2000,
      lineBlocksByOffset: {
        10: { top: 100, bottom: 120, height: 20 },
        20: { top: 180, bottom: 200, height: 20 },
        50: { top: 800, bottom: 820, height: 20 },
        80: { top: 900, bottom: 920, height: 20 },
      },
    });

    // Act
    const target = calculateTextScrollTarget(
      mockTextMappings,
      new Set<FragmentId>(["F_DIRECT_1"]),
      new Set<FragmentId>(["F_CONTEXT_1"]),
      viewport,
    );

    // Assert
    expect(target).not.toBeNull();
    expect(target?.targetScrollTop).toBe(0);
  });

  it("falls back to contextual fragments when direct fragments have no match", () => {
    // Arrange
    const viewport = createMockTextViewport({
      clientHeight: 300,
      scrollHeight: 2000,
      lineBlocksByOffset: {
        50: { top: 600, bottom: 620, height: 20 },
        80: { top: 700, bottom: 720, height: 20 },
      },
    });

    // Act
    const target = calculateTextScrollTarget(
      mockTextMappings,
      new Set<FragmentId>(),
      new Set<FragmentId>(["F_CONTEXT_1"]),
      viewport,
    );

    // Assert
    expect(target).not.toBeNull();
    expect(target?.targetScrollTop).toBe(510);
  });
});

describe("RepresentationScrollService - Tree", () => {
  it("returns null when no tree fragments match the selection", () => {
    // Arrange
    const container = createMockTreeContainer({ clientHeight: 200, scrollHeight: 500 });

    // Act
    const target = calculateTreeScrollTarget(
      mockProjectedTreeRows,
      new Set(["T_UNKNOWN"]),
      new Set(),
      container,
    );

    // Assert
    expect(target).toBeNull();
  });

  it("returns null when scroll container height is zero", () => {
    // Arrange
    const container = createMockTreeContainer({ clientHeight: 0, scrollHeight: 500 });

    // Act
    const target = calculateTreeScrollTarget(
      mockProjectedTreeRows,
      new Set(["T_STATEMENT_1"]),
      new Set(),
      container,
    );

    // Assert
    expect(target).toBeNull();
  });

  it("centers matching row when row span fits within the viewport", () => {
    // Arrange
    const container = createMockTreeContainer({ clientHeight: 200, scrollHeight: 1000 });

    // Act
    const target = calculateTreeScrollTarget(
      mockProjectedTreeRows,
      new Set<FragmentId>(["T_STATEMENT_1"]),
      new Set<FragmentId>(),
      container,
    );

    // Assert
    expect(target).not.toBeNull();
    expect(target?.targetScrollTop).toBe(0);
  });

  it("aligns first row with two rows padding when row span exceeds viewport", () => {
    // Arrange
    const container = createMockTreeContainer({ clientHeight: 60, scrollHeight: 1000 });

    // Act
    const target = calculateTreeScrollTarget(
      mockProjectedTreeRows,
      new Set<FragmentId>(["T_ROOT", "T_STATEMENT_2"]),
      new Set<FragmentId>(),
      container,
    );

    // Assert
    expect(target).not.toBeNull();
    expect(target?.targetScrollTop).toBe(0);
  });

  it("calculates horizontal scroll position to expose nested nodes with parent indentation padding", () => {
    // Arrange
    const container = createMockTreeContainer({
      clientHeight: 300,
      scrollHeight: 1000,
      clientWidth: 200,
      scrollWidth: 600,
    });

    // Act
    const target = calculateTreeScrollTarget(
      mockProjectedTreeRows,
      new Set<FragmentId>(["T_EXPRESSION_1"]),
      new Set<FragmentId>(),
      container,
    );

    // Assert
    expect(target).not.toBeNull();
    const selectedRowIndent =
      TREE_INDENTATION_SPACER_WIDTH_PX + 3 * TREE_INDENTATION_GUIDE_WIDTH_PX;
    expect(selectedRowIndent - target!.targetScrollLeft).toBe(TREE_INDENTATION_GUIDE_WIDTH_PX);
    expect(target!.targetScrollLeft).toBeGreaterThan(0);
    expect(target!.targetScrollLeft).toBeLessThanOrEqual(
      container.scrollWidth - container.clientWidth,
    );
  });

  it("keeps horizontal scroll at zero for root and depth-one nodes", () => {
    // Arrange
    const container = createMockTreeContainer({
      clientHeight: 300,
      scrollHeight: 1000,
      clientWidth: 200,
      scrollWidth: 600,
    });

    // Act
    const target = calculateTreeScrollTarget(
      mockProjectedTreeRows,
      new Set<FragmentId>(["T_SUBROUTINE"]),
      new Set<FragmentId>(),
      container,
    );

    // Assert
    expect(target).not.toBeNull();
    expect(target?.targetScrollLeft).toBe(0);
  });

  it("falls back to contextual tree nodes when direct selection has no match", () => {
    // Arrange
    const container = createMockTreeContainer({
      clientHeight: 300,
      scrollHeight: 1000,
    });

    // Act
    const target = calculateTreeScrollTarget(
      mockProjectedTreeRows,
      new Set<FragmentId>(["T_NON_EXISTENT"]),
      new Set<FragmentId>(["T_STATEMENT_1"]),
      container,
    );

    // Assert
    expect(target).toMatchObject({ targetScrollTop: 0 });
  });
});
