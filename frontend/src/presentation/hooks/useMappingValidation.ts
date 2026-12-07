import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { VM_HACK_PATTERNS } from "../../application/model/VmHackMapping";
import type { MappingValidator } from "../../application/ports/MappingValidator";
import type { MappingTestCaseResult } from "../../application/model/MappingValidationResult";

export interface MappingValidationInputs {
  readonly mappingValidator: MappingValidator;
  readonly selectedVmPattern: string;
  readonly mappingDrafts: Readonly<Record<string, string>>;
  readonly approvedVmPatterns: ReadonlySet<string>;
  readonly onMappingValidated: (vmPattern: string, hackText: string, passed: boolean) => void;
}

interface DraftToValidate {
  readonly vmPattern: string;
  readonly hackText: string;
}

export type DraftValidationFailure =
  | { readonly kind: "test-case"; readonly testCase: MappingTestCaseResult }
  | { readonly kind: "diagnostic"; readonly message: string };

type DraftValidationResult =
  | { readonly kind: "passed"; readonly caseCount: number }
  | { readonly kind: "failed"; readonly failure: DraftValidationFailure }
  | { readonly kind: "skipped" };

export interface MappingValidationRun {
  readonly scope: "single" | "all";
  readonly drafts: readonly DraftToValidate[];
  readonly results: readonly DraftValidationResult[];
}

interface ActiveValidationRequest {
  readonly controller: AbortController;
  readonly singleDraft: DraftToValidate | null;
}

/** Owns the queue and applies results only to the submitted draft text. */
export function useMappingValidation({
  mappingValidator,
  selectedVmPattern,
  mappingDrafts,
  approvedVmPatterns,
  onMappingValidated,
}: MappingValidationInputs) {
  const [validationRun, setValidationRun] = useState<MappingValidationRun | null>(null);
  const activeValidationRequest = useRef<ActiveValidationRequest | null>(null);
  const mappingDraftsRef = useRef(mappingDrafts);
  const selectedHackText = mappingDrafts[selectedVmPattern] ?? "";
  const unapprovedDrafts = VM_HACK_PATTERNS.flatMap((vmPattern) => {
    const hackText = mappingDrafts[vmPattern];
    return hackText?.trim() && !approvedVmPatterns.has(vmPattern) ? [{ vmPattern, hackText }] : [];
  });
  const selectedDraftToValidate = unapprovedDrafts.find(
    (draft) => draft.vmPattern === selectedVmPattern,
  );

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
      const validationReport = await mappingValidator.validate(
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
        : { kind: "failed", failure: { kind: "test-case", testCase: validationReport.cases[0] } };
    } catch (validationError) {
      // A failed request still belongs to the text the user submitted.
      if (signal.aborted || draftHasChanged()) {
        return { kind: "skipped" };
      }
      return {
        kind: "failed",
        failure: {
          kind: "diagnostic",
          message:
            validationError instanceof Error
              ? validationError.message
              : "Mapping validation failed.",
        },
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

  return {
    validationRun: displayedRun,
    canValidateSelectedDraft: selectedDraftToValidate !== undefined && !isValidating,
    canValidateAllDrafts: unapprovedDrafts.length > 0 && !isValidating,
    validateSelectedDraft: () =>
      validateDrafts("single", selectedDraftToValidate ? [selectedDraftToValidate] : []),
    validateAllDrafts: () => validateDrafts("all", unapprovedDrafts),
  };
}
