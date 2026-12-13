import {
  useMappingValidation,
  type MappingValidationInputs,
} from "../../hooks/useMappingValidation";
import { Button } from "../atoms/Button";
import { MappingValidationFeedback } from "./MappingValidationFeedback";
import "./MappingValidationPanel.css";

/** Pairs the mapping validation controls with the results for their current run. */
export function MappingValidationPanel(validationInputs: MappingValidationInputs) {
  const {
    validationRun,
    canValidateSelectedDraft,
    canValidateAllDrafts,
    validateSelectedDraft,
    validateAllDrafts,
  } = useMappingValidation(validationInputs);

  return (
    <section className="mapping-workbench__validation" aria-label="Mapping validations">
      <h3>Mapping Validations</h3>
      <div className="mapping-workbench__validation-actions">
        {/* Unavailable actions leave the tab order without dropping focus during validation. */}
        <Button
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
      <MappingValidationFeedback validationRun={validationRun} />
    </section>
  );
}
