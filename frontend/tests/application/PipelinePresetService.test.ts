import { describe, expect, it } from "vitest";
import { demoTrace } from "../../src/infrastructure/demo/demoTrace.ts";
import { demoTraceFull } from "../../src/infrastructure/demo/demoTraceFull.ts";
import { PIPELINE_PRESETS } from "../../src/application/services/PipelinePresetService.ts";
import { Stage } from "../../src/domain/model/representation/Stage.ts";

describe("PipelinePresetService", () => {
  const allStagesPreset = PIPELINE_PRESETS.find(
    (candidatePreset) => candidatePreset.key === "all",
  )!;
  const standardPreset = PIPELINE_PRESETS.find(
    (candidatePreset) => candidatePreset.key === "standard",
  )!;
  const backendPreset = PIPELINE_PRESETS.find(
    (candidatePreset) => candidatePreset.key === "backend",
  )!;
  const optimizationPreset = PIPELINE_PRESETS.find(
    (candidatePreset) => candidatePreset.key === "optimization",
  )!;

  it("provides definitions for all four pipeline presets", () => {
    expect(PIPELINE_PRESETS.map((presetDefinition) => presetDefinition.key)).toEqual([
      "all",
      "standard",
      "backend",
      "optimization",
    ]);
  });

  describe("all stages preset", () => {
    it("is applicable to every trace and keeps all representations visible", () => {
      expect(allStagesPreset.isApplicableToRepresentations(demoTrace.representations)).toBe(true);
      expect(allStagesPreset.isApplicableToRepresentations(demoTraceFull.representations)).toBe(
        true,
      );

      const hiddenIds = allStagesPreset.getHiddenRepresentationIds(demoTrace.representations);
      expect(hiddenIds.size).toBe(0);
    });
  });

  describe("standard frontend preset", () => {
    it("is applicable when backend stages are present", () => {
      expect(standardPreset.isApplicableToRepresentations(demoTrace.representations)).toBe(true);
      expect(standardPreset.isApplicableToRepresentations(demoTraceFull.representations)).toBe(
        true,
      );
    });

    it("hides Hack, Machine, and optimization stages", () => {
      const hiddenRepresentationIds = standardPreset.getHiddenRepresentationIds(
        demoTraceFull.representations,
      );
      const hiddenStages = demoTraceFull.representations
        .filter((representation) => hiddenRepresentationIds.has(representation.id))
        .map((representation) => representation.stage);

      expect(hiddenStages).toContain(Stage.HACK);
      expect(hiddenStages).toContain(Stage.BINARY);
      expect(hiddenStages).toContain(Stage.OPTIMIZED_AST);
      expect(hiddenStages).toContain(Stage.OPTIMIZED_JACK);
      expect(hiddenStages).not.toContain(Stage.JACK);
      expect(hiddenStages).not.toContain(Stage.AST);
      expect(hiddenStages).not.toContain(Stage.VM);
    });
  });

  describe("backend preset", () => {
    it("is applicable when frontend and backend stages are both present", () => {
      expect(backendPreset.isApplicableToRepresentations(demoTrace.representations)).toBe(true);
      expect(backendPreset.isApplicableToRepresentations(demoTraceFull.representations)).toBe(true);
    });

    it("hides frontend source and AST stages while preserving backend stages", () => {
      const hiddenRepresentationIds = backendPreset.getHiddenRepresentationIds(
        demoTraceFull.representations,
      );
      const hiddenStages = demoTraceFull.representations
        .filter((representation) => hiddenRepresentationIds.has(representation.id))
        .map((representation) => representation.stage);

      expect(hiddenStages).toContain(Stage.JACK);
      expect(hiddenStages).toContain(Stage.AST);
      expect(hiddenStages).not.toContain(Stage.VM);
      expect(hiddenStages).not.toContain(Stage.HACK);
      expect(hiddenStages).not.toContain(Stage.BINARY);
    });
  });

  describe("optimization preset", () => {
    it("is only applicable when optimization stages are present in the trace", () => {
      expect(optimizationPreset.isApplicableToRepresentations(demoTrace.representations)).toBe(
        false,
      );
      expect(optimizationPreset.isApplicableToRepresentations(demoTraceFull.representations)).toBe(
        true,
      );
    });

    it("hides VM, Hack, and Machine stages to isolate optimization diff", () => {
      const hiddenRepresentationIds = optimizationPreset.getHiddenRepresentationIds(
        demoTraceFull.representations,
      );
      const hiddenStages = demoTraceFull.representations
        .filter((representation) => hiddenRepresentationIds.has(representation.id))
        .map((representation) => representation.stage);

      expect(hiddenStages).toContain(Stage.VM);
      expect(hiddenStages).toContain(Stage.HACK);
      expect(hiddenStages).toContain(Stage.BINARY);
      expect(hiddenStages).not.toContain(Stage.JACK);
      expect(hiddenStages).not.toContain(Stage.AST);
      expect(hiddenStages).not.toContain(Stage.OPTIMIZED_AST);
      expect(hiddenStages).not.toContain(Stage.OPTIMIZED_JACK);
    });
  });
});
