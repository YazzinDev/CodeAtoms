import controlFlowResponse from "./optimization-control-flow/response.json";
import optimizationStatesResponse from "./optimization-states/response.json";
import osModuleResponse from "./os-standalone/response.json";
import bootstrapResponse from "./bootstrap/response.json";
import { deserializeCompilationTrace } from "../../../src/infrastructure/serialization/CompilationTraceSerializer";

/** Returns fresh domain objects from the compiler's control-flow scenario. */
export function controlFlowTrace() {
  return deserializeCompilationTrace(JSON.stringify(controlFlowResponse.trace));
}

/** Returns the multi-step history for Main and the unchanged Helper class. */
export function optimizationStatesTrace() {
  return deserializeCompilationTrace(JSON.stringify(optimizationStatesResponse.trace));
}

/** Returns two project files and the machine code for the linked Math library. */
export function osModuleTrace() {
  return deserializeCompilationTrace(JSON.stringify(osModuleResponse.trace));
}

/** Returns two project files and their shared machine output with startup code. */
export function bootstrapTrace() {
  return deserializeCompilationTrace(JSON.stringify(bootstrapResponse.trace));
}

// The fixture maps each selected Hack fragment to its corresponding binary fragment.
export const osFixtureFragments = {
  callerHack: "H_49",
  callerBinary: "B_1945",
  libraryHack: "H_551",
  libraryBinary: "B_2580",
} as const;

// The fixture starts by initializing the stack pointer in Hack and Binary.
export const bootstrapFixtureFragments = {
  stackHack: "H_38",
  stackBinary: "B_693",
} as const;
