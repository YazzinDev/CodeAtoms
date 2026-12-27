import { Fragment, type ReactNode } from "react";
import { DropdownGroup } from "../DropdownGroup";
import { DropdownRow } from "../DropdownRow";

export interface SelectChoice<ChoiceValue extends string> {
  readonly value: ChoiceValue;
  readonly label: string;
  readonly group?: string;
  readonly detail?: ReactNode;
}

interface SelectionDropdownChoicesProps<ChoiceValue extends string> {
  readonly choices: readonly SelectChoice<ChoiceValue>[];
  readonly selectedValue: ChoiceValue;
  readonly onSelect: (choiceValue: ChoiceValue) => void;
}

/** Renders a selectable row for each choice and labels named groups. */
export function SelectionDropdownChoices<ChoiceValue extends string>({
  choices,
  selectedValue,
  onSelect,
}: SelectionDropdownChoicesProps<ChoiceValue>) {
  // Keep the caller's order within each group and show groups in order of first appearance.
  const choicesByGroup = new Map<string | undefined, SelectChoice<ChoiceValue>[]>();
  for (const choice of choices) {
    const groupChoices = choicesByGroup.get(choice.group) ?? [];
    groupChoices.push(choice);
    choicesByGroup.set(choice.group, groupChoices);
  }

  return Array.from(choicesByGroup, ([groupLabel, groupChoices]) => {
    const rows = groupChoices.map((choice) => (
      <DropdownRow
        key={choice.value}
        label={
          choice.detail ? (
            <>
              <span>{choice.label}</span>
              {choice.detail}
            </>
          ) : (
            choice.label
          )
        }
        selected={choice.value === selectedValue}
        onSelect={() => onSelect(choice.value)}
      />
    ));

    return groupLabel === undefined ? (
      <Fragment key="ungrouped">{rows}</Fragment>
    ) : (
      <DropdownGroup key={`group:${groupLabel}`} label={groupLabel}>
        {rows}
      </DropdownGroup>
    );
  });
}
