import { describe, it } from "vitest";
import { projectTreeRows } from "../src/application/services/TreeRowProjectionService";
import {
  collectTreeHighlightRowRanges,
  indexTreeSubtreeRowRanges,
} from "../src/presentation/model/TreeHighlightRowRanges";
import { deepTree, wideTree } from "../tests/fixtures/tree/largeTrees";

const wideRoots = wideTree(1000, 9);
const largeRoots = wideTree(10000, 9);
const deepRoot = deepTree(10000);
const deepRanges = indexTreeSubtreeRowRanges(projectTreeRows([deepRoot]));
const selectedRoot = new Set(["node_0"]);

describe("Tree projection and highlighting", () => {
  it("10,000 wide nodes", async ({ bench }) => {
    await bench("project rows", () => {
      projectTreeRows(wideRoots);
    }).run();
  });
  it("100,000 wide nodes", async ({ bench }) => {
    await bench("project rows", () => {
      projectTreeRows(largeRoots);
    }).run();
  });
  it("10,000-deep chain", async ({ bench }) => {
    await bench("project rows", () => {
      projectTreeRows([deepRoot]);
    }).run({
      iterations: 3,
      time: 0,
      warmupIterations: 1,
      warmupTime: 0,
    });
  });
  it("10,000-deep root highlight", async ({ bench }) => {
    await bench("resolve highlight", () => {
      collectTreeHighlightRowRanges(deepRanges, selectedRoot);
    }).run();
  });
});
