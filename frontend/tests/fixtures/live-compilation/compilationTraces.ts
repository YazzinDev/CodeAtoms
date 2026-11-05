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

/** Returns the caller and its required Math library as independent domain objects. */
export function osModuleTrace() {
  return deserializeCompilationTrace(JSON.stringify(osModuleResponse.trace));
}

/** Returns a project with a startup representation and its compiled source. */
export function bootstrapTrace() {
  return deserializeCompilationTrace(JSON.stringify(bootstrapResponse.trace));
}
