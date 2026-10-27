import { Stage } from "../../domain/model/representation/Stage";
import type { Representation } from "../../domain/model/representation/Representation";
import type { RepresentationId } from "../../domain/model/representation/RepresentationId";

export type PresetKey = "all" | "standard" | "backend" | "optimization";

export interface PipelinePreset {
  readonly key: PresetKey;
  readonly label: string;
  readonly description: string;
  readonly isApplicableToRepresentations: (representations: readonly Representation[]) => boolean;
  readonly getHiddenRepresentationIds: (
    representations: readonly Representation[],
  ) => ReadonlySet<RepresentationId>;
}

export const PIPELINE_PRESETS: readonly PipelinePreset[] = [
  {
    key: "all",
    label: "All Stages",
    description: "Display all pipeline representations in sequence order",
    isApplicableToRepresentations: (): boolean => true,
    getHiddenRepresentationIds: (): ReadonlySet<RepresentationId> => new Set<RepresentationId>(),
  },
  {
    key: "standard",
    label: "Standard (Source → AST → VM)",
    description: "Focus on standard compilation front-end without assembly or machine stages",
    isApplicableToRepresentations: (representations: readonly Representation[]): boolean =>
      representations.some(
        (representation: Representation) =>
          representation.stage === Stage.HACK || representation.stage === Stage.BINARY,
      ),
    getHiddenRepresentationIds: (
      representations: readonly Representation[],
    ): ReadonlySet<RepresentationId> => {
      const hiddenRepresentationIds = new Set<RepresentationId>();
      for (const representation of representations) {
        if (
          representation.stage === Stage.HACK ||
          representation.stage === Stage.BINARY ||
          representation.stage === Stage.OPTIMIZED_AST ||
          representation.stage === Stage.OPTIMIZED_JACK
        ) {
          hiddenRepresentationIds.add(representation.id);
        }
      }
      return hiddenRepresentationIds;
    },
  },
  {
    key: "backend",
    label: "Backend (VM → Hack → Binary)",
    description: "Focus on low-level code generation from VM bytecode to machine instructions",
    isApplicableToRepresentations: (representations: readonly Representation[]): boolean =>
      representations.some(
        (representation: Representation) =>
          representation.stage === Stage.JACK || representation.stage === Stage.AST,
      ) &&
      representations.some(
        (representation: Representation) =>
          representation.stage === Stage.HACK || representation.stage === Stage.BINARY,
      ),
    getHiddenRepresentationIds: (
      representations: readonly Representation[],
    ): ReadonlySet<RepresentationId> => {
      const hiddenRepresentationIds = new Set<RepresentationId>();
      for (const representation of representations) {
        if (
          representation.stage === Stage.JACK ||
          representation.stage === Stage.AST ||
          representation.stage === Stage.OPTIMIZED_AST ||
          representation.stage === Stage.OPTIMIZED_JACK
        ) {
          hiddenRepresentationIds.add(representation.id);
        }
      }
      return hiddenRepresentationIds;
    },
  },
  {
    key: "optimization",
    label: "Optimization Comparison",
    description: "Compare unoptimized and optimized AST/Source representations",
    isApplicableToRepresentations: (representations: readonly Representation[]): boolean =>
      representations.some(
        (representation: Representation) =>
          representation.stage === Stage.OPTIMIZED_AST ||
          representation.stage === Stage.OPTIMIZED_JACK,
      ),
    getHiddenRepresentationIds: (
      representations: readonly Representation[],
    ): ReadonlySet<RepresentationId> => {
      const hiddenRepresentationIds = new Set<RepresentationId>();
      for (const representation of representations) {
        if (
          representation.stage !== Stage.JACK &&
          representation.stage !== Stage.AST &&
          representation.stage !== Stage.OPTIMIZED_AST &&
          representation.stage !== Stage.OPTIMIZED_JACK
        ) {
          hiddenRepresentationIds.add(representation.id);
        }
      }
      return hiddenRepresentationIds;
    },
  },
];
