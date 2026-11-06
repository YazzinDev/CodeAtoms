import { Dropdown } from "./Dropdown";
import { DropdownRow } from "./DropdownRow";

export interface SelectChoice<ChoiceValue extends string> {
  readonly value: ChoiceValue;
  readonly label: string;
}

interface SelectionDropdownProps<ChoiceValue extends string> {
  readonly inputId: string;
  readonly accessibleLabel: string;
  readonly sectionLabel?: string;
  readonly disabled?: boolean;
  readonly value: ChoiceValue;
  readonly placeholder?: string;
  readonly choices: readonly SelectChoice<ChoiceValue>[];
  readonly onValueChange: (chosenValue: ChoiceValue) => void;
}

/** Shows a placeholder when no option is selected. The placeholder is not an option. */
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
      disabled={props.disabled}
      trigger={
        <span data-desktop-label={selectedChoice?.label ?? props.placeholder}>
          {props.sectionLabel ?? selectedChoice?.label ?? props.placeholder}
        </span>
      }
    >
      {(closeDropdown) =>
        props.choices.map((dropdownChoice) => (
          <DropdownRow
            key={dropdownChoice.value}
            label={dropdownChoice.label}
            selected={dropdownChoice.value === props.value}
            onSelect={() => {
              props.onValueChange(dropdownChoice.value);
              closeDropdown();
            }}
          />
        ))
      }
    </Dropdown>
  );
}
