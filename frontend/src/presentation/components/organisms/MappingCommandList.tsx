import { useId } from "react";
import type { MappingDrafts } from "../../../application/model/MappingDraft";
import { useListboxNavigation } from "../../hooks/useListboxNavigation";
import { mappingGroups, mappingOptions } from "../../model/mappingCommands";
import { MappingStatus } from "../atoms/MappingStatus";
import { SelectionNavigation } from "../molecules/dropdown/selection/SelectionNavigation";
import "./OptimizationStepList.css";
import "../molecules/OptimizationStepOption.css";
import "./MappingCommandList.css";

interface MappingCommandListProps {
  readonly selectedVmPattern: string;
  readonly mappingDrafts: MappingDrafts;
  readonly approvedVmPatterns: ReadonlySet<string>;
  readonly onSelectPattern: (vmPattern: string) => void;
}

/** Keeps the grouped commands and draft states available above a full-width editor. */
export function MappingCommandNavigation(props: MappingCommandListProps) {
  const choices = mappingGroups.flatMap(({ label, vmPatterns }) =>
    vmPatterns.map((vmPattern) => ({
      value: vmPattern,
      label: vmPattern,
      group: label,
      detail: (
        <MappingStatus
          hackText={props.mappingDrafts[vmPattern]}
          approved={props.approvedVmPatterns.has(vmPattern)}
        />
      ),
    })),
  );
  return (
    <SelectionNavigation
      label="Mappings"
      selectionLabel="VM commands"
      previousLabel="Previous VM command"
      nextLabel="Next VM command"
      choices={choices}
      selectedIndex={mappingOptions.indexOf(props.selectedVmPattern)}
      onSelect={(index) => props.onSelectPattern(choices[index].value)}
    />
  );
}

/** Lists VM commands by group and reports pointer and keyboard selections. */
export function MappingCommandList(props: MappingCommandListProps) {
  const selectedPatternIndex = mappingOptions.indexOf(props.selectedVmPattern);
  const listboxId = useId();
  const hintId = useId();
  const { listboxRef, selectWithPointer, handleListboxFocus, handleListboxKeyDown } =
    useListboxNavigation(selectedPatternIndex, mappingOptions, (patternIndex) =>
      props.onSelectPattern(mappingOptions[patternIndex]),
    );

  function renderMappingOption(vmPattern: string) {
    const patternIndex = mappingOptions.indexOf(vmPattern);
    return (
      <div
        key={vmPattern}
        id={`${listboxId}-${patternIndex}`}
        role="option"
        className="optimization-comparison__step mapping-workbench__command"
        aria-selected={selectedPatternIndex === patternIndex}
        onClick={() => selectWithPointer(patternIndex)}
      >
        <strong>{vmPattern}</strong>{" "}
        <MappingStatus
          hackText={props.mappingDrafts[vmPattern]}
          approved={props.approvedVmPatterns.has(vmPattern)}
        />
      </div>
    );
  }

  return (
    <aside className="mapping-workbench__list" aria-label="Mappings">
      <h3>Mappings</h3>
      <div
        ref={listboxRef}
        role="listbox"
        aria-label="VM commands"
        aria-describedby={hintId}
        aria-activedescendant={`${listboxId}-${selectedPatternIndex}`}
        tabIndex={0}
        className="optimization-comparison__step-list mapping-workbench__options"
        onFocus={handleListboxFocus}
        onKeyDown={handleListboxKeyDown}
      >
        {mappingGroups.map(({ label, vmPatterns }, groupIndex) => {
          const labelId = `${listboxId}-group-${groupIndex}`;
          return (
            <div
              key={label}
              role="group"
              aria-labelledby={labelId}
              className="mapping-workbench__group"
            >
              <span id={labelId} className="mapping-workbench__group-label">
                {label}
              </span>
              {vmPatterns.map(renderMappingOption)}
            </div>
          );
        })}
      </div>
      <p id={hintId} className="ui-accessible-text">
        Use arrow keys, Home or End to select a mapping. Type to search by command.
      </p>
    </aside>
  );
}
