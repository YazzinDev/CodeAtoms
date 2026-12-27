import type { ReactNode } from "react";
import { Button } from "../../atoms/Button";
import { Checkbox } from "../../atoms/Checkbox";
import "./DropdownRow.css";

interface DropdownActionRowProps {
  readonly label: ReactNode;
  readonly selected?: boolean;
  readonly onSelect: () => void;
}

interface DropdownCheckboxRowProps {
  readonly label: string;
  readonly checked: boolean;
  readonly onCheckedChange: (checked: boolean) => void;
}

type DropdownRowProps = DropdownActionRowProps | DropdownCheckboxRowProps;

/** Gives menu buttons and checkbox rows the same layout and colors. */
export function DropdownRow(props: DropdownRowProps) {
  // A label lets clicks anywhere in the row toggle the checkbox.
  if ("checked" in props) {
    return (
      <label className="ui-dropdown__row">
        <span>{props.label}</span>
        <Checkbox
          checked={props.checked}
          onChange={(changeEvent) => props.onCheckedChange(changeEvent.currentTarget.checked)}
        />
      </label>
    );
  }

  return (
    <Button
      appearance="plain"
      className="ui-dropdown__row"
      aria-pressed={props.selected}
      onClick={props.onSelect}
    >
      {props.label}
    </Button>
  );
}
