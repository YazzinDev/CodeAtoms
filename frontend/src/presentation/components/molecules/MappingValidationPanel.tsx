import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { VM_HACK_PATTERNS } from "../../../application/model/VmHackMapping";
import {
  validateVmHackMapping,
  type MappingValidationResponse,
} from "../../../infrastructure/api/VmHackMappingValidationClient";
import { Button } from "../atoms/Button";

interface MappingValidationPanelProps {
  readonly selectedVmPattern: string;
  readonly mappingDrafts: Readonly<Record<string, string>>;
  readonly approvedVmPatterns: ReadonlySet<string>;
  readonly onMappingValidated: (vmPattern: string, hackText: string, passed: boolean) => void;
}

interface DraftToValidate {
  readonly vmPattern: string;
  readonly hackText: string;
}

type DraftValidationResult =
  | { readonly kind: "passed"; readonly caseCount: number }
  | { readonly kind: "failed"; readonly message: string }
  | { readonly kind: "skipped" };

interface MappingValidationRun {
  readonly scope: "single" | "all";
  readonly drafts: readonly DraftToValidate[];
  readonly results: readonly DraftValidationResult[];
}

interface ActiveValidationRequest {
  readonly controller: AbortController;
  readonly singleDraft: DraftToValidate | null;
}

/** Describes the first case that prevented approval without inventing an editor line number. */
function describeMappingFailure(validationReport: MappingValidationResponse): string {
  const failedCase = validationReport.cases[0];
  switch (failedCase.stopReason) {
    case "INVALID_PC":
      return `${failedCase.name}. The CPU reached PC ${failedCase.actualProgramCounter}, outside the test path. Expected it to finish at PC ${failedCase.expectedProgramCounter}.`;
    case "CYCLE_LIMIT_EXCEEDED":
      return `${failedCase.name}. The CPU reached the ${failedCase.executedCycles.toLocaleString("en-US")}-step limit before finishing.`;
    case "PROGRAM_ERROR":
      return `${failedCase.name}. The CPU could not execute the instruction at PC ${failedCase.actualProgramCounter}.`;
    case "COMPLETED": {
      const failedRamCheck = failedCase.ramChecks.find((ramCheck) => ramCheck.passed === false);
      // A completed run reports the first RAM cell whose value differs from the scenario.
      if (failedRamCheck) {
        const cellLabel =
          failedRamCheck.address === 0 ? "SP (RAM[0])" : `RAM[${failedRamCheck.address}]`;
        return `${failedCase.name}. ${cellLabel} started at ${failedRamCheck.initialValue}. Expected ${failedRamCheck.expectedValue}, got ${failedRamCheck.actualValue}.`;
      }
      return `${failedCase.name}. The mapping did not pass this test case.`;
    }
  }
}

/** Describes the batch outcome and keeps its first failure visible for diagnosis. */
function summarizeValidationRun(validationRun: MappingValidationRun): {
  readonly statusMessage?: string;
  readonly failureMessage?: string;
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
        return { failureMessage: draftResult.message };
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
    failureMessage:
      firstFailure?.kind === "failed"
        ? `First failure for ${drafts[firstFailedIndex].vmPattern}. ${firstFailure.message}`
        : undefined,
  };
}

/** Runs validation for the selected draft or a snapshot of all unapproved drafts. */
export function MappingValidationPanel({
  selectedVmPattern,
  mappingDrafts,
  approvedVmPatterns,
  onMappingValidated,
}: MappingValidationPanelProps) {
  const [validationRun, setValidationRun] = useState<MappingValidationRun | null>(null);
  const activeValidationRequest = useRef<ActiveValidationRequest | null>(null);
  const mappingDraftsRef = useRef(mappingDrafts);
  const selectedHackText = mappingDrafts[selectedVmPattern] ?? "";
  const unapprovedDrafts = VM_HACK_PATTERNS.flatMap((vmPattern) => {
    const hackText = mappingDrafts[vmPattern];
    return hackText?.trim() && !approvedVmPatterns.has(vmPattern) ? [{ vmPattern, hackText }] : [];
  });

  // Match asynchronous results against the latest text, including imports and deletions.
  useLayoutEffect(() => {
    mappingDraftsRef.current = mappingDrafts;
  }, [mappingDrafts]);

  useEffect(() => () => activeValidationRequest.current?.controller.abort(), []);
  useLayoutEffect(() => {
    const validationRequest = activeValidationRequest.current;
    const submittedDraft = validationRequest?.singleDraft;
    // A single check belongs to the selected draft. A queue can continue while selection changes.
    if (
      submittedDraft &&
      (submittedDraft.vmPattern !== selectedVmPattern ||
        submittedDraft.hackText !== selectedHackText)
    ) {
      validationRequest.controller.abort();
      activeValidationRequest.current = null;
    }
  }, [selectedVmPattern, selectedHackText]);

  const singleValidatedDraft = validationRun?.scope === "single" ? validationRun.drafts[0] : null;
  const selectedDraftChanged =
    singleValidatedDraft !== null &&
    (singleValidatedDraft.vmPattern !== selectedVmPattern ||
      singleValidatedDraft.hackText !== selectedHackText);
  // Clear feedback for the old selection before rendering the new draft.
  if (selectedDraftChanged) {
    setValidationRun(null);
  }
  const displayedRun = selectedDraftChanged ? null : validationRun;
  const isValidating =
    displayedRun !== null && displayedRun.results.length < displayedRun.drafts.length;
  const feedback = displayedRun === null ? {} : summarizeValidationRun(displayedRun);

  async function validateDraft(
    draft: DraftToValidate,
    signal: AbortSignal,
  ): Promise<DraftValidationResult> {
    const draftHasChanged = () => mappingDraftsRef.current[draft.vmPattern] !== draft.hackText;
    // A draft that changed while waiting in the queue needs a fresh submission.
    if (draftHasChanged()) {
      return { kind: "skipped" };
    }
    try {
      const validationReport = await validateVmHackMapping(
        { vm: draft.vmPattern, hack: draft.hackText.split(/\r?\n/) },
        signal,
      );
      // A response applies only while the submitted text is still current.
      if (signal.aborted || draftHasChanged()) {
        return { kind: "skipped" };
      }
      onMappingValidated(draft.vmPattern, draft.hackText, validationReport.passed);
      return validationReport.passed
        ? { kind: "passed", caseCount: validationReport.cases.length }
        : { kind: "failed", message: describeMappingFailure(validationReport) };
    } catch (validationError) {
      // A failed request still belongs to the text the user submitted.
      if (signal.aborted || draftHasChanged()) {
        return { kind: "skipped" };
      }
      return {
        kind: "failed",
        message:
          validationError instanceof Error ? validationError.message : "Mapping validation failed.",
      };
    }
  }

  async function validateDrafts(
    scope: MappingValidationRun["scope"],
    drafts: readonly DraftToValidate[],
  ): Promise<void> {
    // A single queue limits the backend to one emulator request at a time from this editor.
    if (activeValidationRequest.current !== null || drafts.length === 0) {
      return;
    }
    const validationRequest: ActiveValidationRequest = {
      controller: new AbortController(),
      singleDraft: scope === "single" ? drafts[0] : null,
    };
    activeValidationRequest.current = validationRequest;
    const draftResults: DraftValidationResult[] = [];
    setValidationRun({ scope, drafts, results: [] });
    try {
      for (const draft of drafts) {
        const draftResult = await validateDraft(draft, validationRequest.controller.signal);
        // Closing the editor or leaving a single draft discards the rest of the run.
        if (validationRequest.controller.signal.aborted) {
          return;
        }
        draftResults.push(draftResult);
        setValidationRun({ scope, drafts, results: [...draftResults] });
      }
    } finally {
      // A cancelled single check can finish after a new run has started.
      if (activeValidationRequest.current === validationRequest) {
        activeValidationRequest.current = null;
      }
    }
  }

  return (
    <section className="mapping-workbench__validation" aria-label="Mapping validations">
      <h3>Mapping Validations</h3>
      <div className="mapping-workbench__validation-actions">
        <Button
          onClick={() =>
            void validateDrafts("single", [
              { vmPattern: selectedVmPattern, hackText: selectedHackText },
            ])
          }
          disabled={!selectedHackText.trim() || isValidating}
        >
          Validate mapping
        </Button>
        <Button
          onClick={() => void validateDrafts("all", unapprovedDrafts)}
          disabled={unapprovedDrafts.length === 0 || isValidating}
        >
          Validate All
        </Button>
      </div>
      <div role="status">{feedback.statusMessage && <p>{feedback.statusMessage}</p>}</div>
      {feedback.failureMessage && <p role="alert">{feedback.failureMessage}</p>}
    </section>
  );
}
