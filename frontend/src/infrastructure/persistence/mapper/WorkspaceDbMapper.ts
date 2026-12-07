import type { SavedWorkspace } from "../../../application/model/SavedWorkspace";
import type { WorkspaceRestoreResult } from "../../../application/ports/WorkspaceRepository";
import type { CompilationTrace } from "../../../domain/model/compilation/CompilationTrace";
import { validateCompilationTrace } from "../../../domain/services/TraceValidator";
import { ProjectDbDtoSchema, type ProjectDbDto } from "../dto/workspace/ProjectDbDto";
import { TraceRecordDbDtoSchema } from "../dto/workspace/TraceRecordDbDto";
import type { WorkspaceDbDto } from "../dto/workspace/WorkspaceDbDto";
import { CompilationTraceDbMapper } from "./CompilationTraceDbMapper";

/** Maps browser records to application state and keeps usable sources when a saved trace is invalid. */
export const WorkspaceDbMapper = {
  /** Converts sources and selected rules without traversing the compiled trace. */
  toProjectDbDto(workspace: SavedWorkspace): ProjectDbDto {
    return {
      sources: workspace.sources.map((compilationSource) => ({
        sourceFileName: compilationSource.sourceFileName,
        sourceCode: compilationSource.sourceCode,
      })),
      selectedCompiler: workspace.selectedCompiler,
      selectedOptimizationRules: [...workspace.selectedOptimizationRules],
      ...(workspace.exampleId === undefined ? {} : { exampleId: workspace.exampleId }),
    };
  },

  /** Converts the open project into separate database records for sources, selection and trace. */
  toDbDto(workspace: SavedWorkspace): WorkspaceDbDto {
    const projectRecord: ProjectDbDto = this.toProjectDbDto(workspace);
    return {
      project: projectRecord,
      trace:
        workspace.trace === null
          ? null
          : {
              trace: CompilationTraceDbMapper.toDbDto(workspace.trace),
            },
    };
  },

  /** Restores sources independently so an incompatible trace cannot discard the user's project. */
  toDomain(projectRecord: unknown, traceRecord: unknown): WorkspaceRestoreResult {
    // No saved project means the application can keep its initial example.
    if (projectRecord === undefined) {
      return { workspace: null };
    }
    const projectResult = ProjectDbDtoSchema.safeParse(projectRecord);
    // Invalid project data stops restoration so automatic saving cannot overwrite it.
    if (!projectResult.success) {
      throw new Error("The saved project has an invalid format.", { cause: projectResult.error });
    }
    const project = projectResult.data;
    // Source files can be restored even when no compiled trace has been saved.
    if (traceRecord === undefined || traceRecord === null) {
      return { workspace: { ...project, trace: null } };
    }
    const incompatibleTraceResult: WorkspaceRestoreResult = {
      workspace: { ...project, trace: null },
    };
    const traceResult = TraceRecordDbDtoSchema.safeParse(traceRecord);
    // An invalid trace does not prevent restoring valid source files and rule selections.
    if (!traceResult.success) {
      return incompatibleTraceResult;
    }
    try {
      const trace = omitInternalVmFromSavedTrace(
        CompilationTraceDbMapper.toDomain(traceResult.data.trace),
      );
      validateCompilationTrace(trace);
      return {
        workspace: { ...project, trace },
      };
    } catch {
      return incompatibleTraceResult;
    }
  },
};

/** Restores saved Jack compilations with startup and bundled OS code in the shared machine output. */
function omitInternalVmFromSavedTrace(trace: CompilationTrace): CompilationTrace {
  const internalVm = trace.representations.filter(
    (representation) =>
      representation.displayName === "VM" &&
      (representation.id === "VM_BOOTSTRAP" || representation.id.startsWith("VM_OS_")),
  );
  if (internalVm.length === 0) {
    return trace;
  }

  const internalIds = new Set(internalVm.map((representation) => representation.id));
  const internalSources = new Set(internalVm.flatMap((representation) => representation.sources));
  const internalFragments = new Set(
    internalVm.flatMap((representation) => representation.fragments.map((fragment) => fragment.id)),
  );
  const representations = trace.representations
    .filter((representation) => !internalIds.has(representation.id))
    .map((representation) => {
      // Only the shared machine output carries the internal VM tab names.
      if (representation.id !== "HACK" && representation.id !== "BINARY") {
        return representation;
      }
      return {
        ...representation,
        sources: representation.sources.filter((source) => !internalSources.has(source)),
      };
    });
  const relations = trace.relations.filter(
    (relation) =>
      ![...relation.sources, ...relation.targets].some((id) => internalFragments.has(id)),
  );

  return { ...trace, representations, relations };
}
