import type { MappingValidator } from "../application/ports/MappingValidator";
import type { MappingValidationResult } from "../application/model/MappingValidationResult";
import { z } from "zod";
import type { VmHackMapping } from "../application/model/VmHackMapping";
import { requestCompiler } from "./CompilerTransport";

const ramCheckSchema = z
  .object({
    address: z.int(),
    initialValue: z.int(),
    expectedValue: z.int().nullable(),
    actualValue: z.int(),
    passed: z.boolean().nullable(),
  })
  .refine(({ expectedValue, actualValue, passed }) =>
    expectedValue === null ? passed === null : passed === (expectedValue === actualValue),
  );

const mappingCaseSchema = z
  .object({
    name: z.string(),
    passed: z.boolean(),
    stopReason: z.enum(["COMPLETED", "INVALID_PC", "CYCLE_LIMIT_EXCEEDED", "PROGRAM_ERROR"]),
    expectedProgramCounter: z.int(),
    actualProgramCounter: z.int(),
    executedCycles: z.int(),
    ramChecks: z.array(ramCheckSchema),
  })
  .refine((testCase) => {
    // An early CPU stop can leave a failed case without RAM comparisons.
    if (!testCase.passed) {
      return true;
    }
    return (
      testCase.stopReason === "COMPLETED" &&
      testCase.actualProgramCounter === testCase.expectedProgramCounter &&
      testCase.ramChecks.some((check) => check.passed === true) &&
      testCase.ramChecks.every((check) => check.passed !== false)
    );
  });

// The compiler returns all passing cases or the first failure.
const mappingReportSchema = z
  .object({
    vmPattern: z.string(),
    passed: z.boolean(),
    cases: z.array(mappingCaseSchema).min(1),
  })
  .refine((report) => report.cases.every((testCase) => testCase.passed === report.passed));

const diagnosticResponseSchema = z.object({
  diagnostics: z.array(z.object({ message: z.string() })).min(1),
});

/** Checks one draft and keeps emulator diagnostics separate from completed test reports. */
async function validateVmHackMapping(
  submittedMapping: VmHackMapping,
  signal: AbortSignal,
): Promise<MappingValidationResult> {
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

  const validationReport = mappingReportSchema.safeParse(responsePayload);
  // Only a report for the submitted pattern can approve the draft.
  if (!validationReport.success || validationReport.data.vmPattern !== submittedMapping.vm) {
    throw new Error("The backend returned an invalid mapping validation report.");
  }
  const { passed, cases } = validationReport.data;
  return { passed, cases };
}

export const mappingValidator: MappingValidator = { validate: validateVmHackMapping };
