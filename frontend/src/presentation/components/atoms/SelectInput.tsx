import type { ChangeEvent } from "react";
import "./SelectInput.css";

export interface SelectChoice<ChoiceValue extends string> {
  readonly value: ChoiceValue;
  readonly label: string;
  readonly disabled?: boolean;
}

interface SelectInputProps<ChoiceValue extends string> {
  readonly inputId: string;
  readonly accessibleLabel?: string;
  readonly disabled?: boolean;
  readonly value: ChoiceValue;
  readonly choices: readonly SelectChoice<ChoiceValue>[];
  readonly onValueChange: (chosenValue: ChoiceValue) => void;
}

/** Resolve the selected choice to keep typed values out of DOM string casts. */
export function SelectInput<ChoiceValue extends string>({
  inputId,
  accessibleLabel,
  disabled,
  value,
  choices,
  onValueChange,
}: SelectInputProps<ChoiceValue>) {
  function handleSelectionChange(selectEvent: ChangeEvent<HTMLSelectElement>): void {
    const selectedChoice = choices.find(
      (candidateChoice) => candidateChoice.value === selectEvent.currentTarget.value,
    );
    // Only enabled choices from this field may change the selected value.
    if (selectedChoice !== undefined && !selectedChoice.disabled) {
      onValueChange(selectedChoice.value);
    }
  }
  return (
    <select
      id={inputId}
      disabled={disabled}
      aria-label={accessibleLabel}
      className="ui-select"
      value={value}
      onChange={handleSelectionChange}
    >
      {choices.map((choice) => (
        <option key={choice.value} value={choice.value} disabled={choice.disabled}>
          {choice.label}
        </option>
      ))}
    </select>
  );
}
