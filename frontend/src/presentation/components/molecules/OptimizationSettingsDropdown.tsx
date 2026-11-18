import type { OptimizationRule } from "../../../domain/model/compilation/OptimizationStep";
import { OPTIMIZATION_RULE_LABELS } from "../../model/optimizationRuleLabels";
import { Button } from "../atoms/Button";
import { Dropdown } from "./dropdown/Dropdown";
import { DropdownRow } from "./dropdown/DropdownRow";
import "./OptimizationSettingsDropdown.css";

interface OptimizationSettingsDropdownProps {
  readonly supportedOptimizations: readonly OptimizationRule[];
  readonly selectedOptimizationRules: readonly OptimizationRule[];
  readonly canApplyOptimizationRules: boolean;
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
            {props.supportedOptimizations.map((optimizationRule) => (
              <DropdownRow
                key={optimizationRule}
                label={OPTIMIZATION_RULE_LABELS[optimizationRule]}
                checked={props.selectedOptimizationRules.includes(optimizationRule)}
                onCheckedChange={(isRuleSelected) => {
                  const selectedRules: readonly OptimizationRule[] = isRuleSelected
                    ? [...props.selectedOptimizationRules, optimizationRule]
                    : props.selectedOptimizationRules.filter(
                        (selectedRule) => selectedRule !== optimizationRule,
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
                props.canApplyOptimizationRules
                  ? "Apply to all current source files"
                  : "Open compatible source files to apply optimizations"
              }
              disabled={!props.canApplyOptimizationRules || props.isBusy}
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
