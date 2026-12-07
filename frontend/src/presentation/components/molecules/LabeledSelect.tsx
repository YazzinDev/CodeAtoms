import { useContext, useId } from "react";
import { DropdownLayoutContext } from "./dropdown/DropdownLayoutContext";
import { SelectionDropdown, type SelectChoice } from "./dropdown/selection/SelectionDropdown";
import "./LabeledSelect.css";

interface LabeledSelectProps<ChoiceValue extends string> {
  readonly label: string;
  readonly labelInButton?: boolean;
  readonly sectionLabel?: string;
  readonly accessibleLabel?: string;
  readonly disabled?: boolean;
  readonly value: ChoiceValue;
  readonly placeholder?: string;
  readonly choices: readonly SelectChoice<ChoiceValue>[];
  readonly onValueChange: (chosenValue: ChoiceValue) => void;
}

/** Each picker owns its label association so callers cannot reuse an input ID by mistake. */
export function LabeledSelect<ChoiceValue extends string>({
  label,
  labelInButton = false,
  sectionLabel,
  ...selectProps
}: LabeledSelectProps<ChoiceValue>) {
  const inputId = useId();
  const isInline = useContext(DropdownLayoutContext) === "inline";
  return (
    <div className="labeled-select">
      <label htmlFor={inputId} hidden={isInline || labelInButton}>
        {label}
      </label>
      <SelectionDropdown
        {...selectProps}
        valuePrefix={labelInButton ? label.replace(/:\s*$/, "") : undefined}
        sectionLabel={isInline ? (sectionLabel ?? label.replace(/:\s*$/, "")) : undefined}
        accessibleLabel={selectProps.accessibleLabel ?? label}
        inputId={inputId}
      />
    </div>
  );
}
