import { useId } from "react";
import type { MappingTestCaseResult } from "../../../application/model/MappingValidationResult";
import type {
  DraftValidationFailure,
  MappingValidationRun,
} from "../../hooks/useMappingValidation";
import { RamValueComparisonTable, type RamValueComparison } from "../atoms/RamValueComparisonTable";
import "./MappingValidationFeedback.css";

type MappingFailureDetails =
  | { readonly kind: "ram"; readonly caseName: string; readonly comparison: RamValueComparison }
  | { readonly kind: "message"; readonly message: string };

/** Keeps the first RAM mismatch structured so the editor can compare its three values. */
function describeMappingFailure(failedCase: MappingTestCaseResult): MappingFailureDetails {
  switch (failedCase.stopReason) {
    case "INVALID_PC":
      return {
        kind: "message",
        message: `${failedCase.name}. The CPU reached PC ${failedCase.actualProgramCounter}, outside the test path. Expected it to finish at PC ${failedCase.expectedProgramCounter}.`,
      };
    case "CYCLE_LIMIT_EXCEEDED":
      return {
        kind: "message",
        message: `${failedCase.name}. The CPU reached the ${failedCase.executedCycles.toLocaleString("en-US")}-step limit before finishing.`,
      };
    case "PROGRAM_ERROR":
      return {
        kind: "message",
        message: `${failedCase.name}. The CPU could not execute the instruction at PC ${failedCase.actualProgramCounter}.`,
      };
    case "COMPLETED": {
      const failedRamCheck = failedCase.ramChecks.find((ramCheck) => ramCheck.passed === false);
      // A RAM comparison needs a concrete expected value.
      if (failedRamCheck && failedRamCheck.expectedValue !== null) {
        return {
          kind: "ram",
          caseName: failedCase.name,
          comparison: {
            address: failedRamCheck.address,
            initialValue: failedRamCheck.initialValue,
            expectedValue: failedRamCheck.expectedValue,
            actualValue: failedRamCheck.actualValue,
          },
        };
      }
      return {
        kind: "message",
        message: `${failedCase.name}. The mapping did not pass this test case.`,
      };
    }
  }
}

/** Describes the batch outcome and keeps its first failure visible for diagnosis. */
function summarizeValidationRun(validationRun: MappingValidationRun): {
  readonly statusMessage?: string;
  readonly failure?: DraftValidationFailure;
  readonly failedVmPattern?: string;
} {
  const { scope, drafts, results } = validationRun;
  // Progress belongs to the queue captured when validation started.
  if (results.length < drafts.length) {
    return {
      statusMessage:
        scope === "single"
          ? "Running CPU tests…"
          : `Validating mappings… ${results.length}/${drafts.length} checked.`,
    };
  }
  // The selected draft reports test cases. A queue reports the outcome of each mapping.
  if (scope === "single") {
    const draftResult = results[0];
    switch (draftResult.kind) {
      case "passed":
        return { statusMessage: `Passed all ${draftResult.caseCount} test cases.` };
      case "failed":
        return { failure: draftResult.failure };
      case "skipped":
        return {};
    }
  }

  const passedCount = results.filter((draftResult) => draftResult.kind === "passed").length;
  const failedCount = results.filter((draftResult) => draftResult.kind === "failed").length;
  const skippedCount = results.length - passedCount - failedCount;
  const firstFailedIndex = results.findIndex((draftResult) => draftResult.kind === "failed");
  const firstFailure = results[firstFailedIndex];
  const skippedMessage = skippedCount > 0 ? ` ${skippedCount} skipped after editing.` : "";
  return {
    statusMessage: `Validation finished. ${passedCount} passed, ${failedCount} failed.${skippedMessage}`,
    failure: firstFailure?.kind === "failed" ? firstFailure.failure : undefined,
    failedVmPattern: drafts[firstFailedIndex]?.vmPattern,
  };
}

/** Presents progress and the first failed mapping in one feedback area. */
export function MappingValidationFeedback({
  validationRun,
}: {
  readonly validationRun: MappingValidationRun | null;
}) {
  const failureContextId = useId();
  const feedback = validationRun === null ? {} : summarizeValidationRun(validationRun);
  const failure =
    feedback.failure?.kind === "test-case"
      ? describeMappingFailure(feedback.failure.testCase)
      : feedback.failure;
  const ramFailure = failure?.kind === "ram" ? failure : null;

  return (
    <div className="mapping-workbench__validation-feedback">
      <div className="mapping-workbench__validation-context">
        <div role="status">{feedback.statusMessage && <p>{feedback.statusMessage}</p>}</div>
        <div id={failureContextId} className="mapping-workbench__validation-description">
          {feedback.failedVmPattern && <p>First failure for {feedback.failedVmPattern}.</p>}
          {ramFailure && (
            <>
              <p>
                <strong>RAM mismatch</strong>
              </p>
              <p className="mapping-workbench__validation-case">Testcase: {ramFailure.caseName}</p>
            </>
          )}
        </div>
      </div>
      {failure && (
        <div
          className="mapping-workbench__validation-failure"
          role="alert"
          aria-describedby={feedback.failedVmPattern || ramFailure ? failureContextId : undefined}
        >
          {failure.kind === "ram" ? (
            <RamValueComparisonTable comparison={failure.comparison} />
          ) : (
            <p>{failure.message}</p>
          )}
        </div>
      )}
    </div>
  );
}
