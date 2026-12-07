import { useId, useRef, useState, type ReactNode } from "react";
import { TARGET_COMPILERS } from "../../../application/model/TargetCompiler";
import { compilationExamples } from "../../../infrastructure/examples/compilationExamples";
import type { SelectChoice } from "../molecules/dropdown/selection/SelectionDropdown";
import { LabeledSelect } from "../molecules/LabeledSelect";
import { IconButton } from "../atoms/IconButton";
import { SvgIcon } from "../atoms/SvgIcon";
import menuIconUrl from "../../assets/icons/controls/menu.svg";
import { DropdownLayoutContext } from "../molecules/dropdown/DropdownLayoutContext";
import { useCompactHeader } from "../../hooks/useCompactHeader";
import "./ExplorerHeader.css";

interface ExplorerHeaderProps {
  readonly isBusy?: boolean;
  readonly fileActions?: ReactNode;
  readonly compilationStatus?: ReactNode;
  readonly selectedExampleId?: string;
  readonly onSelectExample?: (exampleId: string) => void;
}

const EXAMPLE_CHOICES: readonly SelectChoice<string>[] = compilationExamples.map((example) => ({
  value: example.id,
  label: example.label,
  group: TARGET_COMPILERS[example.compiler].displayName,
}));

/** Groups file actions and example selection without owning the project state. */
export function ExplorerHeader(props: ExplorerHeaderProps) {
  const { headerRef, isCompact } = useCompactHeader();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const controlsId = useId();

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
              labelInButton
              sectionLabel="Examples"
              accessibleLabel="Open example"
              value={props.selectedExampleId ?? ""}
              placeholder="None"
              choices={EXAMPLE_CHOICES}
              onValueChange={(exampleId) => props.onSelectExample?.(exampleId)}
            />
          </div>
        </div>
      </DropdownLayoutContext>
      {props.compilationStatus && (
        <div className="compiler-explorer__compilation-status">{props.compilationStatus}</div>
      )}
    </header>
  );
}
