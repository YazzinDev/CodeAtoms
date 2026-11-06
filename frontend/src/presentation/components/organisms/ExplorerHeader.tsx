import { useId, useRef, useState, type ReactNode } from "react";
import type {
  PipelinePreset,
  PresetKey,
} from "../../../application/services/PipelinePresetService";
import type { SelectChoice } from "../molecules/dropdown/SelectionDropdown";
import { LabeledSelect } from "../molecules/LabeledSelect";
import { IconButton } from "../atoms/IconButton";
import { SvgIcon } from "../atoms/SvgIcon";
import menuIconUrl from "../../assets/icons/controls/menu.svg";
import { DropdownLayoutContext } from "../molecules/dropdown/DropdownLayoutContext";
import { useCompactHeader } from "../../hooks/useCompactHeader";
import "./ExplorerHeader.css";

export type ExampleSelectionKey = "example" | "demo-array" | "demo-folding" | "custom";

interface ExplorerHeaderProps {
  readonly isBusy?: boolean;
  readonly fileActions?: ReactNode;
  readonly compilationStatus?: ReactNode;
  readonly selectedExampleKey: ExampleSelectionKey;
  readonly activePresetKey: PresetKey;
  readonly pipelinePresets: readonly PipelinePreset[];
  readonly showPipelineControls?: boolean;
  readonly onSelectExample: (chosenExample: ExampleSelectionKey) => void;
  readonly onSelectPipelinePreset: (chosenPreset: PresetKey) => void;
}

const EXAMPLE_CHOICES: readonly SelectChoice<ExampleSelectionKey>[] = [
  { value: "example", label: "Two classes" },
  { value: "demo-array", label: "Array assignment" },
  { value: "demo-folding", label: "Constant folding" },
];

/** Group file actions and viewing actions without owning project or preset state. */
export function ExplorerHeader(props: ExplorerHeaderProps) {
  const { headerRef, isCompact } = useCompactHeader();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const controlsId = useId();
  const presetChoices: readonly SelectChoice<PresetKey>[] = props.pipelinePresets.map(
    (pipelinePreset) => ({ value: pipelinePreset.key, label: pipelinePreset.label }),
  );

  return (
    <header
      ref={headerRef}
      className="compiler-explorer__header"
      data-compact={isCompact}
      onKeyDown={(keyboardEvent) => {
        // Child dropdowns handle Escape first when their choices are open.
        if (keyboardEvent.key === "Escape" && isCompact && isMenuOpen) {
          keyboardEvent.preventDefault();
          setIsMenuOpen(false);
          menuButtonRef.current?.focus();
        }
      }}
    >
      <div className="compiler-explorer__brand">
        <h1>Compiler Explorer</h1>
      </div>
      {isCompact && (
        <IconButton
          ref={menuButtonRef}
          className="compiler-explorer__menu-button"
          label="Header menu"
          shape="square"
          title="Header menu"
          aria-expanded={isMenuOpen}
          aria-controls={controlsId}
          onClick={() => setIsMenuOpen((wasMenuOpen) => !wasMenuOpen)}
        >
          <SvgIcon iconUrl={menuIconUrl} size={20} />
        </IconButton>
      )}
      <DropdownLayoutContext value={isCompact ? "inline" : "floating"}>
        <div
          className="compiler-explorer__controls"
          id={controlsId}
          hidden={isCompact && !isMenuOpen}
        >
          <div
            className="compiler-explorer__file-actions"
            role="group"
            aria-label="Compilation options"
          >
            {props.fileActions}
          </div>
          <div className="compiler-explorer__toolbar-actions" role="group" aria-label="View trace">
            <LabeledSelect
              disabled={props.isBusy}
              label="Example:"
              sectionLabel="Examples"
              accessibleLabel="Open example"
              value={props.selectedExampleKey}
              placeholder="Choose example"
              choices={EXAMPLE_CHOICES}
              onValueChange={props.onSelectExample}
            />
            {props.showPipelineControls !== false && (
              <LabeledSelect
                disabled={props.isBusy}
                label="Preset:"
                sectionLabel="Presets"
                accessibleLabel="Select preset"
                value={props.activePresetKey}
                choices={presetChoices}
                onValueChange={props.onSelectPipelinePreset}
              />
            )}
          </div>
        </div>
      </DropdownLayoutContext>
      {props.compilationStatus && (
        <div className="compiler-explorer__compilation-status">{props.compilationStatus}</div>
      )}
    </header>
  );
}
