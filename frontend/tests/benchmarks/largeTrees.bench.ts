import { describe, it } from "vitest";
import { projectTreeRows } from "../../src/application/services/TreeRowProjectionService";
import {
  collectTreeHighlightRowRanges,
  indexTreeSubtreeRowRanges,
} from "../../src/presentation/model/TreeHighlightRowRanges";
import { deepTree, wideTree } from "../fixtures/tree/largeTrees";

const wideRoot = wideTree(1000, 9);
const largeRoot = wideTree(10000, 9);
const deepRoot = deepTree(10000);
const deepRanges = indexTreeSubtreeRowRanges(projectTreeRows(deepRoot));
const selectedRoot = new Set(["node_0"]);

describe("Tree projection and highlighting", () => {
  it("10,001 wide nodes", async ({ bench }) => {
    await bench("project rows", () => {
      projectTreeRows(wideRoot);
    }).run();
  });
  it("100,001 wide nodes", async ({ bench }) => {
    await bench("project rows", () => {
      projectTreeRows(largeRoot);
    }).run();
  });
  it("10,000-deep chain", async ({ bench }) => {
    await bench("project rows", () => {
      projectTreeRows(deepRoot);
    }).run({
      iterations: 3,
      time: 0,
      warmupIterations: 1,
      warmupTime: 0,
    });
  });
  it("10,000-deep root highlight", async ({ bench }) => {
    // Resolve the module export outside the timed callback.
    const resolveHighlight = collectTreeHighlightRowRanges;
    await bench("resolve highlight", () => {
      resolveHighlight(deepRanges, selectedRoot);
    }).run();
  });
});
