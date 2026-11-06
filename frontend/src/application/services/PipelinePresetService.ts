import { Stage } from "../../domain/model/representation/Stage";
import type { Representation } from "../../domain/model/representation/Representation";
import type { RepresentationId } from "../../domain/model/representation/RepresentationId";

export type PresetKey = "all" | "frontend" | "backend";

export interface PipelinePreset {
  readonly key: PresetKey;
  readonly label: string;
  readonly getHiddenRepresentationIds: (
    representations: readonly Representation[],
  ) => ReadonlySet<RepresentationId>;
}

/** Defines which stages each preset hides in the main view. */
export const PIPELINE_PRESETS: readonly PipelinePreset[] = [
  {
    key: "all",
    label: "All Stages",
    getHiddenRepresentationIds: (): ReadonlySet<RepresentationId> => new Set(),
  },
  {
    key: "frontend",
    label: "Frontend (JACK → VM)",
    getHiddenRepresentationIds: (representations): ReadonlySet<RepresentationId> =>
      new Set(
        representations
          .filter(
            (representation) =>
              representation.stage === Stage.HACK || representation.stage === Stage.BINARY,
          )
          .map((representation) => representation.id),
      ),
  },
  {
    key: "backend",
    label: "Backend (VM → BINARY)",
    getHiddenRepresentationIds: (representations): ReadonlySet<RepresentationId> =>
      new Set(
        representations
          .filter(
            (representation) =>
              representation.stage !== Stage.VM &&
              representation.stage !== Stage.HACK &&
              representation.stage !== Stage.BINARY,
          )
          .map((representation) => representation.id),
      ),
  },
];
