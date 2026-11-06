import { describe, expect, it } from "vitest";
import { demoTraceFull } from "../../../src/infrastructure/demo/demoTraceFull";
import { PIPELINE_PRESETS } from "../../../src/application/services/PipelinePresetService";
import { Stage } from "../../../src/domain/model/representation/Stage";

describe("Pipeline presets", () => {
  it("offers all stages and the two compiler stage groups", () => {
    // Arrange
    const presets = PIPELINE_PRESETS;

    // Act
    const presetKeys = presets.map((pipelinePreset) => pipelinePreset.key);

    // Assert
    expect(presetKeys).toEqual(["all", "frontend", "backend"]);
  });

  it.each([
    { key: "all", hiddenStages: [] },
    { key: "frontend", hiddenStages: [Stage.HACK, Stage.BINARY] },
    {
      key: "backend",
      hiddenStages: [Stage.JACK, Stage.AST, Stage.OPTIMIZED_AST, Stage.OPTIMIZED_JACK],
    },
  ])("hides exactly the stages outside the $key view", ({ key, hiddenStages }) => {
    // Arrange
    const pipelinePreset = PIPELINE_PRESETS.find((candidatePreset) => candidatePreset.key === key)!;
    const representations = demoTraceFull.representations;

    // Act
    const hiddenRepresentationIds = pipelinePreset.getHiddenRepresentationIds(representations);

    // Assert
    const actualHiddenStages = representations
      .filter((representation) => hiddenRepresentationIds.has(representation.id))
      .map((representation) => representation.stage);
    expect(new Set(actualHiddenStages)).toEqual(new Set(hiddenStages));
    expect(hiddenRepresentationIds.size).toBe(actualHiddenStages.length);
  });
});
