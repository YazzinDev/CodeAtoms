import { describe, expect, it } from "vitest";
import { demoTraceFull } from "../../../src/infrastructure/demo/demoTraceFull";
import { PIPELINE_PRESETS } from "../../../src/application/services/PipelinePresetService";
import { JackStage } from "../../../src/domain/model/representation/JackStage";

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
    { key: "frontend", hiddenStages: [JackStage.HACK, JackStage.BINARY] },
    {
      key: "backend",
      hiddenStages: [
        JackStage.JACK,
        JackStage.AST,
        JackStage.OPTIMIZED_AST,
        JackStage.OPTIMIZED_JACK,
      ],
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
