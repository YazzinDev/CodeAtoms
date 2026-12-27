import { Dropdown } from "../Dropdown";
import { SelectionDropdownChoices, type SelectChoice } from "./SelectionDropdownChoices";
import { SelectionDropdownLabel } from "./SelectionDropdownLabel";

export type { SelectChoice } from "./SelectionDropdownChoices";

interface SelectionDropdownProps<ChoiceValue extends string> {
  readonly inputId: string;
  readonly accessibleLabel: string;
  readonly sectionLabel?: string;
  readonly showHeading?: boolean;
  readonly disabled?: boolean;
  readonly value: ChoiceValue;
  readonly placeholder?: string;
  readonly valuePrefix?: string;
  readonly choices: readonly SelectChoice<ChoiceValue>[];
  readonly onValueChange: (chosenValue: ChoiceValue) => void;
}

/** Displays the selected value and closes the dropdown after reporting a choice. */
export function SelectionDropdown<ChoiceValue extends string>(
  props: SelectionDropdownProps<ChoiceValue>,
) {
  const selectedChoice = props.choices.find(
    (candidateChoice) => candidateChoice.value === props.value,
  );
  return (
    <Dropdown
      label={props.sectionLabel ?? props.accessibleLabel}
      triggerId={props.inputId}
      showHeading={props.showHeading}
      disabled={props.disabled}
      trigger={
        <SelectionDropdownLabel
          selectedLabel={selectedChoice?.label}
          sectionLabel={props.sectionLabel}
          valuePrefix={props.valuePrefix}
          placeholder={props.placeholder}
          choiceLabels={props.choices.map((choice) => choice.label)}
        />
      }
    >
      {(closeDropdown) => (
        <SelectionDropdownChoices
          choices={props.choices}
          selectedValue={props.value}
          onSelect={(choiceValue) => {
            props.onValueChange(choiceValue);
            closeDropdown();
          }}
        />
      )}
    </Dropdown>
  );
}
