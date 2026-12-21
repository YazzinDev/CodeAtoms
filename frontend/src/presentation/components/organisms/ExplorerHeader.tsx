import { useId, useRef, useState, type ReactNode } from "react";
import { ExampleSelection, type ExampleSelectionOptions } from "../molecules/ExampleSelection";
import { IconButton } from "../atoms/IconButton";
import { SvgIcon } from "../atoms/SvgIcon";
import codeAtomsLogoUrl from "../../assets/code-atoms.svg";
import menuIconUrl from "../../assets/icons/controls/menu.svg";
import { DropdownLayoutContext } from "../molecules/dropdown/DropdownLayoutContext";
import { useCompactHeader } from "../../hooks/useCompactHeader";
import "./ExplorerHeader.css";

interface ExplorerHeaderProps {
  readonly isMappingEditorOpen?: boolean;
  readonly fileActions?: ReactNode;
  readonly compilationStatus?: ReactNode;
  readonly exampleSelection?: ExampleSelectionOptions;
}

/** Groups file actions and example selection without owning the project state. */
export function ExplorerHeader(props: ExplorerHeaderProps) {
  const { headerRef, isCompact } = useCompactHeader();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const controlsId = useId();

  // The compact menu shares the available height with the active workspace.
  const [wasEditing, setWasEditing] = useState(props.isMappingEditorOpen);
  if (wasEditing !== props.isMappingEditorOpen) {
    setWasEditing(props.isMappingEditorOpen);
    setIsMenuOpen(false);
  }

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
        <img src={codeAtomsLogoUrl} alt="" width={28} height={28} />
        <h1 aria-label="CodeAtoms">
          <span>Code</span>Atoms
        </h1>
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
            <ExampleSelection options={props.exampleSelection} />
          </div>
        </div>
      </DropdownLayoutContext>
      {props.compilationStatus}
    </header>
  );
}
