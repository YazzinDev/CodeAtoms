import { z } from "zod";
import type { VmHackMapping } from "../application/model/VmHackMapping";
import { requestCompiler } from "./CompilerTransport";

export interface MappingValidationResponse {
  readonly vmPattern: string;
  readonly passed: boolean;
  readonly cases: readonly {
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
  }[];
}

const diagnosticResponseSchema = z.object({
  diagnostics: z.array(z.object({ message: z.string() })).min(1),
});

/** Checks one draft and keeps emulator diagnostics separate from completed test reports. */
export async function validateVmHackMapping(
  submittedMapping: VmHackMapping,
  signal: AbortSignal,
): Promise<MappingValidationResponse> {
  const validationResponse: Response = await requestCompiler(
    "validateMapping",
    { mapping: submittedMapping },
    signal,
  );
  const responsePayload: unknown = await validationResponse.json().catch(() => undefined);
  // The backend can reject a template before it has a test case to report.
  if (!validationResponse.ok) {
    const diagnosticResponse = diagnosticResponseSchema.safeParse(responsePayload);
    throw new Error(
      diagnosticResponse.success
        ? diagnosticResponse.data.diagnostics[0].message
        : `Mapping validation failed (status ${validationResponse.status}).`,
    );
  }

  const validationReport = responsePayload as MappingValidationResponse;
  // Only a report for the submitted pattern can approve the draft.
  if (validationReport?.vmPattern !== submittedMapping.vm) {
    throw new Error("The backend returned an invalid mapping validation report.");
  }
  return validationReport;
}
