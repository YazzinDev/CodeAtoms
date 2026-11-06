import { OptimizationRule } from "../../../domain/model/compilation/OptimizationStep";
import { Button } from "../atoms/Button";
import { Dropdown } from "./dropdown/Dropdown";
import { DropdownRow } from "./dropdown/DropdownRow";
import "./OptimizationSettingsDropdown.css";

const OPTIMIZATION_CHOICES: readonly { rule: OptimizationRule; label: string }[] = [
  { rule: OptimizationRule.CONSTANT_FOLDING, label: "Constant Folding" },
  { rule: OptimizationRule.CONSTANT_PROPAGATION, label: "Constant Propagation" },
  { rule: OptimizationRule.UNREACHABLE_CODE_ELIMINATION, label: "Dead Code Elimination" },
  { rule: OptimizationRule.DEAD_ASSIGNMENT_ELIMINATION, label: "Dead Assignment Elimination" },
];

interface OptimizationSettingsDropdownProps {
  readonly selectedOptimizationRules: readonly OptimizationRule[];
  readonly currentSourceCount: number;
  readonly isBusy: boolean;
  readonly disabled?: boolean;
  readonly onSelectOptimizationRules: (rules: readonly OptimizationRule[]) => void;
  readonly onApplyOptimizationRules: () => Promise<void>;
}

/** Checkbox edits remain a draft until Apply recompiles the current source project. */
export function OptimizationSettingsDropdown(props: OptimizationSettingsDropdownProps) {
  return (
    <Dropdown label="Toggle optimizations" trigger="Optimizations" disabled={props.disabled}>
      {(closeDropdown) => (
        <>
          <fieldset className="optimization-settings__choices">
            <legend className="ui-accessible-text">Enabled optimizations</legend>
            {OPTIMIZATION_CHOICES.map((optimizationChoice) => (
              <DropdownRow
                key={optimizationChoice.rule}
                label={optimizationChoice.label}
                checked={props.selectedOptimizationRules.includes(optimizationChoice.rule)}
                onCheckedChange={(isRuleSelected) => {
                  const selectedRules: readonly OptimizationRule[] = isRuleSelected
                    ? [...props.selectedOptimizationRules, optimizationChoice.rule]
                    : props.selectedOptimizationRules.filter(
                        (selectedRule) => selectedRule !== optimizationChoice.rule,
                      );
                  props.onSelectOptimizationRules(selectedRules);
                }}
              />
            ))}
          </fieldset>
          <div className="optimization-settings__actions">
            <Button
              appearance="primary"
              className="optimization-settings__apply"
              title={
                props.currentSourceCount === 0
                  ? "Open JACK files to apply optimizations"
                  : "Apply to all current JACK files"
              }
              disabled={props.currentSourceCount === 0 || props.isBusy}
              onClick={async () => {
                await props.onApplyOptimizationRules();
                closeDropdown();
              }}
            >
              Apply
            </Button>
          </div>
        </>
      )}
    </Dropdown>
  );
}
