import { describe, expect, it } from "vitest";
import { projectTreeRows } from "../../../src/application/services/TreeRowProjectionService";
import {
  collectTreeHighlightRowRanges,
  indexTreeSubtreeRowRanges,
} from "../../../src/presentation/model/TreeHighlightRowRanges";
import { deepTree } from "../../fixtures/tree/largeTrees";

describe("Highlight ranges for large trees", () => {
  it("highlights the full deep subtree once when ancestor and leaf are selected", () => {
    // Arrange
    const rows = projectTreeRows([deepTree(10000)]);
    const subtreeRanges = indexTreeSubtreeRowRanges(rows);
    const selectedFragments = new Set(["node_0", "node_10000"]);

    // Act
    const highlights = collectTreeHighlightRowRanges(subtreeRanges, selectedFragments);

    // Assert
    expect(highlights).toEqual([{ startRowIndex: 0, endRowIndex: 10001 }]);
  });
});
