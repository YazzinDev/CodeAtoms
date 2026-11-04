import type { ProjectDbDto } from "./ProjectDbDto";
import type { TraceRecordDbDto } from "./TraceRecordDbDto";

/** Groups the records written to the projects and traces stores in one transaction. */
export interface WorkspaceDbDto {
  readonly project: ProjectDbDto;
  readonly trace: TraceRecordDbDto | null;
}
