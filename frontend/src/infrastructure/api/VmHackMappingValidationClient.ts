import { z } from "zod";
import type { VmHackMapping } from "../../application/model/VmHackMapping";

const ramCheckSchema = z.object({
  address: z.number().int().nonnegative(),
  initialValue: z.number().int(),
  expectedValue: z.number().int().nullable(),
  actualValue: z.number().int(),
  passed: z.boolean().nullable(),
});

const validationResponseSchema = z.object({
  vmPattern: z.string(),
  passed: z.boolean(),
  cases: z
    .array(
      z.object({
        name: z.string(),
        passed: z.boolean(),
        stopReason: z.enum(["COMPLETED", "INVALID_PC", "CYCLE_LIMIT_EXCEEDED", "PROGRAM_ERROR"]),
        expectedProgramCounter: z.number().int(),
        actualProgramCounter: z.number().int(),
        executedCycles: z.number().int().nonnegative(),
        ramChecks: z.array(ramCheckSchema),
      }),
    )
    .min(1),
});

const diagnosticResponseSchema = z.object({
  diagnostics: z.array(z.object({ message: z.string() })).min(1),
});

export type MappingValidationResponse = z.infer<typeof validationResponseSchema>;

/** Checks one draft and keeps emulator diagnostics separate from completed test reports. */
export async function validateVmHackMapping(
  submittedMapping: VmHackMapping,
  signal: AbortSignal,
): Promise<MappingValidationResponse> {
  let validationResponse: Response;
  try {
    validationResponse = await fetch("/api/mappings/vm-hack/validate", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ mapping: submittedMapping }),
      signal,
    });
  } catch (connectionError) {
    // The editor discards requests for drafts that are no longer open.
    if (signal.aborted) {
      throw connectionError;
    }
    throw new Error("Could not reach the mapping validation backend.", { cause: connectionError });
  }

  const responsePayload: unknown = await validationResponse.json().catch(() => undefined);
  // The backend can reject a template before it has a test case to report.
  if (!validationResponse.ok) {
    const diagnosticResponse = diagnosticResponseSchema.safeParse(responsePayload);
    throw new Error(
      diagnosticResponse.success
        ? diagnosticResponse.data.diagnostics[0].message
        : `Mapping validation failed (HTTP ${validationResponse.status}).`,
    );
  }

  const validationReport = validationResponseSchema.safeParse(responsePayload);
  // Only a report for the submitted pattern can approve the draft.
  if (!validationReport.success || validationReport.data.vmPattern !== submittedMapping.vm) {
    throw new Error("The backend returned an invalid mapping validation report.");
  }
  return validationReport.data;
}
