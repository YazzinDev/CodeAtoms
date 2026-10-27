import exampleTraceJson from "./compiledExample.trace.json";
import { deserializeCompilationTrace } from "../serialization/CompilationTraceSerializer";

/** A saved Spring trace keeps the initial example available without a running server. */
export const compiledExampleTrace = deserializeCompilationTrace(JSON.stringify(exampleTraceJson));
