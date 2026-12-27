import { useId } from "react";
import chevronLeftIconUrl from "../../../../assets/icons/navigation/chevron-left.svg";
import chevronRightIconUrl from "../../../../assets/icons/navigation/chevron-right.svg";
import { IconButton } from "../../../atoms/IconButton";
import { SvgIcon } from "../../../atoms/SvgIcon";
import { SelectionDropdown, type SelectChoice } from "./SelectionDropdown";
import "./SelectionNavigation.css";

interface SelectionNavigationProps {
  readonly label: string;
  readonly selectionLabel: string;
  readonly previousLabel: string;
  readonly nextLabel: string;
  readonly choices: readonly SelectChoice<string>[];
  readonly selectedIndex: number;
  readonly onSelect: (index: number) => void;
}

/** Pairs a direct selection with the available steps in either direction. */
export function SelectionNavigation({
  label,
  selectionLabel,
  previousLabel,
  nextLabel,
  choices,
  selectedIndex,
  onSelect,
}: SelectionNavigationProps) {
  const selectionId = useId();
  const lastIndex = choices.length - 1;

  function stepTo(index: number) {
    // Keep keyboard focus in the group when the pressed arrow disappears.
    if (index === 0 || index === lastIndex) {
      document.getElementById(selectionId)?.focus();
    }
    onSelect(index);
  }

  return (
    <div
      className="selection-navigation"
      role="group"
      aria-label={label}
      onClick={(event) => event.stopPropagation()}
    >
      {selectedIndex > 0 && (
        <IconButton shape="square" label={previousLabel} onClick={() => stepTo(selectedIndex - 1)}>
          <SvgIcon iconUrl={chevronLeftIconUrl} size={16} />
        </IconButton>
      )}
      <SelectionDropdown
        inputId={selectionId}
        accessibleLabel={selectionLabel}
        value={choices[selectedIndex].value}
        choices={choices}
        onValueChange={(value) => onSelect(choices.findIndex((choice) => choice.value === value))}
        showHeading={false}
      />
      {selectedIndex < lastIndex && (
        <IconButton shape="square" label={nextLabel} onClick={() => stepTo(selectedIndex + 1)}>
          <SvgIcon iconUrl={chevronRightIconUrl} size={16} />
        </IconButton>
      )}
    </div>
  );
}
