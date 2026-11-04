import type { MouseEvent, ReactNode } from "react";
import type {
  PipelinePreset,
  PresetKey,
} from "../../../application/services/PipelinePresetService";
import { Button } from "../atoms/Button";
import type { SelectChoice } from "../atoms/SelectInput";
import { LabeledSelect } from "../molecules/LabeledSelect";
import "./ExplorerHeader.css";

export type ExampleSelectionKey = "example" | "demo-array" | "demo-folding" | "custom";

interface ExplorerHeaderProps {
  readonly isBusy?: boolean;
  readonly fileActions?: ReactNode;
  readonly selectedExampleKey: ExampleSelectionKey;
  readonly activePresetKey: PresetKey;
  readonly applicablePresets: readonly PipelinePreset[];
  readonly hiddenRepresentationCount: number;
  readonly showPipelineControls?: boolean;
  readonly onSelectExample: (chosenExample: ExampleSelectionKey) => void;
  readonly onSelectPipelinePreset: (chosenPreset: PresetKey) => void;
  readonly onRestoreAllRepresentations: () => void;
}

const EXAMPLE_CHOICES: readonly SelectChoice<ExampleSelectionKey>[] = [
  { value: "example", label: "Two classes" },
  { value: "demo-array", label: "Array assignment" },
  { value: "demo-folding", label: "Constant folding" },
];

/** Group file actions and viewing actions without owning project or preset state. */
export function ExplorerHeader(props: ExplorerHeaderProps) {
  const exampleChoices: readonly SelectChoice<ExampleSelectionKey>[] =
    props.selectedExampleKey === "custom"
      ? [...EXAMPLE_CHOICES, { value: "custom", label: "Choose example", disabled: true }]
      : EXAMPLE_CHOICES;
  const presetChoices: readonly SelectChoice<PresetKey>[] = props.applicablePresets.map(
    (preset) => ({ value: preset.key, label: preset.label }),
  );

  function handleRestoreAllRepresentations(clickEvent: MouseEvent<HTMLButtonElement>): void {
    // Restoring panels must preserve the fragment already selected in those panels.
    clickEvent.stopPropagation();
    props.onRestoreAllRepresentations();
  }

  return (
    <header className="compiler-explorer__header">
      <div className="compiler-explorer__brand">
        <h1>Compiler Explorer</h1>
      </div>
      <div
        className="compiler-explorer__file-actions"
        role="group"
        aria-label="Open files and examples"
      >
        {props.fileActions}
        <LabeledSelect
          disabled={props.isBusy}
          label="Example:"
          accessibleLabel="Open example"
          value={props.selectedExampleKey}
          choices={exampleChoices}
          onValueChange={props.onSelectExample}
        />
      </div>
      {props.showPipelineControls !== false && (
        <div className="compiler-explorer__toolbar-actions" role="group" aria-label="View trace">
          <LabeledSelect
            disabled={props.isBusy}
            label="Preset:"
            value={props.activePresetKey}
            choices={presetChoices}
            onValueChange={props.onSelectPipelinePreset}
          />
          {props.hiddenRepresentationCount > 0 && (
            <Button
              appearance="restore"
              disabled={props.isBusy}
              onClick={handleRestoreAllRepresentations}
            >
              Restore Hidden Stages ({props.hiddenRepresentationCount})
            </Button>
          )}
        </div>
      )}
    </header>
  );
}
