export interface MappingValidationResult {
  readonly passed: boolean;
  readonly cases: readonly MappingTestCaseResult[];
}

export interface MappingTestCaseResult {
  readonly name: string;
  readonly passed: boolean;
  readonly stopReason: "COMPLETED" | "INVALID_PC" | "CYCLE_LIMIT_EXCEEDED" | "PROGRAM_ERROR";
  readonly expectedProgramCounter: number;
  readonly actualProgramCounter: number;
  readonly executedCycles: number;
  readonly ramChecks: readonly {
    readonly address: number;
    readonly initialValue: number;
    readonly expectedValue: number | null;
    readonly actualValue: number;
    readonly passed: boolean | null;
  }[];
}
