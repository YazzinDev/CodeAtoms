import { z } from "zod";
import { CompilationTraceDbDtoSchema } from "../CompilationTraceDbDto";

/** Defines the trace record stored under the current workspace key. */
export const TraceRecordDbDtoSchema = z.object({ trace: CompilationTraceDbDtoSchema });

export type TraceRecordDbDto = z.infer<typeof TraceRecordDbDtoSchema>;
