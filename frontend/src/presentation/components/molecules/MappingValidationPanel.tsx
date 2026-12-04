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
        <Button
          appearance="primary"
          onClick={() => void validateSelectedDraft()}
          disabled={!canValidateSelectedDraft}
        >
          Validate mapping
        </Button>
        <Button onClick={() => void validateAllDrafts()} disabled={!canValidateAllDrafts}>
          Validate All
        </Button>
      </div>
      <MappingValidationFeedback validationRun={validationRun} />
    </section>
  );
}
