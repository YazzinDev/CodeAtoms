import type { SavedWorkspace } from "../../../application/model/SavedWorkspace";
import type { WorkspaceRestoreResult } from "../../../application/ports/WorkspaceRepository";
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
      const trace = CompilationTraceDbMapper.toDomain(traceResult.data.trace);
      validateCompilationTrace(trace);
      return {
        workspace: { ...project, trace },
      };
    } catch {
      return incompatibleTraceResult;
    }
  },
};
