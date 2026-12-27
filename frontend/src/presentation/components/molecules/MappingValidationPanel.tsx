import { useRef } from "react";
import {
  useMappingValidation,
  type MappingValidationInputs,
} from "../../hooks/useMappingValidation";
import { Button } from "../atoms/Button";
import { MappingValidationFeedback } from "./MappingValidationFeedback";
import "./MappingValidationPanel.css";

/** Pairs the mapping validation controls with the results for their current run. */
export function MappingValidationPanel({
  onOpenFailure,
  ...validationInputs
}: MappingValidationInputs & { readonly onOpenFailure?: (vmPattern: string) => void }) {
  const {
    validationRun,
    canValidateSelectedDraft,
    canValidateAllDrafts,
    validateSelectedDraft,
    validateAllDrafts,
  } = useMappingValidation(validationInputs);
  const validateButton = useRef<HTMLButtonElement>(null);
  const { selectedVmPattern, approvedVmPatterns } = validationInputs;
  const mobileSelection = onOpenFailure && {
    vmPattern: selectedVmPattern,
    approved: approvedVmPatterns.has(selectedVmPattern),
    ready: canValidateSelectedDraft,
    openFailure(vmPattern: string) {
      // The jump button disappears when its command becomes the current draft.
      validateButton.current?.focus();
      onOpenFailure(vmPattern);
    },
  };

  return (
    <section className="mapping-workbench__validation" aria-label="Mapping validations">
      <h3>Mapping Validations</h3>
      <div className="mapping-workbench__validation-actions">
        {/* Unavailable actions leave the tab order without dropping focus during validation. */}
        <Button
          ref={validateButton}
          appearance="primary"
          onClick={canValidateSelectedDraft ? validateSelectedDraft : undefined}
          aria-disabled={!canValidateSelectedDraft}
          tabIndex={canValidateSelectedDraft ? 0 : -1}
        >
          Validate mapping
        </Button>
        <Button
          onClick={canValidateAllDrafts ? validateAllDrafts : undefined}
          aria-disabled={!canValidateAllDrafts}
          tabIndex={canValidateAllDrafts ? 0 : -1}
        >
          Validate All
        </Button>
      </div>
      <MappingValidationFeedback validationRun={validationRun} mobileSelection={mobileSelection} />
    </section>
  );
}
