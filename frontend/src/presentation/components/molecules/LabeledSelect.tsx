import { useId } from "react";
import { SelectInput, type SelectChoice } from "../atoms/SelectInput";
import "./LabeledSelect.css";

interface LabeledSelectProps<ChoiceValue extends string> {
  readonly label: string;
  readonly accessibleLabel?: string;
  readonly disabled?: boolean;
  readonly value: ChoiceValue;
  readonly choices: readonly SelectChoice<ChoiceValue>[];
  readonly onValueChange: (chosenValue: ChoiceValue) => void;
}

/** Each picker owns its label association so callers cannot reuse an input ID by mistake. */
export function LabeledSelect<ChoiceValue extends string>({
  label,
  ...selectProps
}: LabeledSelectProps<ChoiceValue>) {
  const inputId = useId();
  return (
    <div className="labeled-select">
      <label htmlFor={inputId}>{label}</label>
      <SelectInput {...selectProps} inputId={inputId} />
    </div>
  );
}
