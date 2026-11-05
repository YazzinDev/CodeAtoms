import { describe, expect, it } from "vitest";
import { demoTrace } from "../../../src/infrastructure/demo/demoTrace";
import { demoTraceFull } from "../../../src/infrastructure/demo/demoTraceFull";
import { PIPELINE_PRESETS } from "../../../src/application/services/PipelinePresetService";
import { Stage } from "../../../src/domain/model/representation/Stage";

describe("Pipeline presets", () => {
  it("offers the four supported pipeline views", () => {
    // Arrange
    const presets = PIPELINE_PRESETS;

    // Act
    const presetKeys = presets.map((preset) => preset.key);

    // Assert
    expect(presetKeys).toEqual(["all", "standard", "backend", "optimization"]);
  });

  it.each([
    { key: "all", withoutOptimization: true, withOptimization: true },
    { key: "standard", withoutOptimization: true, withOptimization: true },
    { key: "backend", withoutOptimization: true, withOptimization: true },
    { key: "optimization", withoutOptimization: false, withOptimization: true },
  ])(
    "makes $key available for compatible traces",
    ({ key, withoutOptimization, withOptimization }) => {
      // Arrange
      const preset = PIPELINE_PRESETS.find((candidate) => candidate.key === key)!;

      // Act
      const applicability = [
        preset.isApplicableToRepresentations(demoTrace.representations),
        preset.isApplicableToRepresentations(demoTraceFull.representations),
      ];

      // Assert
      expect(applicability).toEqual([withoutOptimization, withOptimization]);
    },
  );

  it.each([
    { key: "all", hiddenStages: [] },
    {
      key: "standard",
      hiddenStages: [Stage.HACK, Stage.BINARY, Stage.OPTIMIZED_AST, Stage.OPTIMIZED_JACK],
    },
    {
      key: "backend",
      hiddenStages: [Stage.JACK, Stage.AST, Stage.OPTIMIZED_AST, Stage.OPTIMIZED_JACK],
    },
    { key: "optimization", hiddenStages: [Stage.VM, Stage.HACK, Stage.BINARY] },
  ])("hides exactly the stages outside the $key view", ({ key, hiddenStages }) => {
    // Arrange
    const preset = PIPELINE_PRESETS.find((candidate) => candidate.key === key)!;
    const representations = demoTraceFull.representations;

    // Act
    const hiddenIds = preset.getHiddenRepresentationIds(representations);

    // Assert
    const actualHiddenStages = representations
      .filter((representation) => hiddenIds.has(representation.id))
      .map((representation) => representation.stage);
    expect(new Set(actualHiddenStages)).toEqual(new Set(hiddenStages));
    expect(hiddenIds.size).toBe(actualHiddenStages.length);
  });
});
