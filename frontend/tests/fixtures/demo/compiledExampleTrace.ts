import exampleTraceJson from "./compiledExample.trace.json";
import { deserializeCompilationTrace } from "../../../src/infrastructure/serialization/CompilationTraceSerializer";

/** A compiler trace with two source files, optimization history and machine output. */
export const compiledExampleTrace = deserializeCompilationTrace(JSON.stringify(exampleTraceJson));
