import type { CompilationExample } from "../model/CompilationExample";
import type { CompilationTrace } from "../../domain/model/compilation/CompilationTrace";

export interface ExampleRepository {
  readonly startExample: CompilationExample;
  readonly examples: readonly CompilationExample[];
  loadExampleTrace(exampleId: string): Promise<CompilationTrace>;
  resolveLegacyExampleId(trace: CompilationTrace | null): string | undefined;
}
