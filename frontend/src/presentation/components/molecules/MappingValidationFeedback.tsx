import { useId } from "react";
import errorIconUrl from "../../assets/icons/status/error.svg";
import checkIconUrl from "../../assets/icons/controls/check.svg";
import { Button } from "../atoms/Button";
import { SvgIcon } from "../atoms/SvgIcon";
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

interface MobileSelection {
  readonly vmPattern: string;
  readonly approved: boolean;
  readonly ready: boolean;
  readonly openFailure: (vmPattern: string) => void;
}

/** Presents progress and the first failed mapping in one feedback area. */
export function MappingValidationFeedback({
  validationRun,
  mobileSelection,
}: {
  readonly validationRun: MappingValidationRun | null;
  readonly mobileSelection?: MobileSelection;
}) {
  const failureContextId = useId();
  const feedback = validationRun === null ? {} : summarizeValidationRun(validationRun);
  const failure =
    feedback.failure?.kind === "test-case"
      ? describeMappingFailure(feedback.failure.testCase)
      : feedback.failure;
  const ramFailure = failure?.kind === "ram" ? failure : null;
  const failedVmPattern = feedback.failedVmPattern;
  const casePattern = failedVmPattern ?? mobileSelection?.vmPattern;
  const idleMessage = mobileSelection?.approved
    ? "Mapping approved"
    : mobileSelection?.ready
      ? "Ready to validate"
      : "No template for this command yet.";
  const status = mobileSelection && !validationRun ? idleMessage : feedback.statusMessage;

  return (
    <div className="mapping-workbench__validation-feedback">
      <div className="mapping-workbench__validation-context">
        <div role="status">
          {status && (
            <p>
              {mobileSelection?.approved && validationRun?.scope !== "all" && (
                <SvgIcon iconUrl={checkIconUrl} size={16} />
              )}
              {status}
            </p>
          )}
        </div>
        <div id={failureContextId} className="mapping-workbench__validation-description">
          {failedVmPattern && !mobileSelection && <p>First failure for {failedVmPattern}.</p>}
          {mobileSelection && failure && (
            <div className="mapping-workbench__issue">
              <SvgIcon iconUrl={errorIconUrl} size={16} />
              <strong>{ramFailure ? "RAM mismatch" : "Validation failed"}</strong>
              {failedVmPattern && failedVmPattern !== mobileSelection.vmPattern && (
                <Button
                  appearance="plain"
                  onClick={() => mobileSelection.openFailure(failedVmPattern)}
                >
                  Open {failedVmPattern}
                </Button>
              )}
            </div>
          )}
          {ramFailure && (
            <>
              {!mobileSelection && (
                <p>
                  <strong>RAM mismatch</strong>
                </p>
              )}
              <p className="mapping-workbench__validation-case">
                {mobileSelection ? `${casePattern} · ` : "Testcase: "}
                {ramFailure.caseName}
              </p>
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
