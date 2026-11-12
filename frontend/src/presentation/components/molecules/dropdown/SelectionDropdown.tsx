import { Dropdown } from "./Dropdown";
import { DropdownRow } from "./DropdownRow";
import "./SelectionDropdown.css";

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
  readonly valuePrefix?: string;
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
  const selectedLabel = selectedChoice?.label ?? props.placeholder ?? "";
  const desktopLabel = props.valuePrefix ? `${props.valuePrefix}: ${selectedLabel}` : selectedLabel;
  return (
    <Dropdown
      label={props.sectionLabel ?? props.accessibleLabel}
      triggerId={props.inputId}
      disabled={props.disabled}
      trigger={
        <span className={props.valuePrefix ? "selection-dropdown__value" : undefined}>
          <span data-desktop-label={desktopLabel}>
            {props.valuePrefix ? desktopLabel : (props.sectionLabel ?? selectedLabel)}
          </span>
          {props.valuePrefix &&
            props.choices.map((dropdownChoice) => (
              <span
                className="selection-dropdown__measure"
                aria-hidden="true"
                key={dropdownChoice.value}
              >
                {props.valuePrefix}: {dropdownChoice.label}
              </span>
            ))}
          {props.valuePrefix && props.placeholder && (
            <span className="selection-dropdown__measure" aria-hidden="true">
              {props.valuePrefix}: {props.placeholder}
            </span>
          )}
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
