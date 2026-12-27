import { useEffect, useId, useRef, useState, type ReactNode } from "react";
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
  readonly settingsButton: ReactNode;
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

  // Switching workspaces or returning to the desktop toolbar dismisses the overlay.
  const [wasEditing, setWasEditing] = useState(props.isMappingEditorOpen);
  if (wasEditing !== props.isMappingEditorOpen || (!isCompact && isMenuOpen)) {
    setWasEditing(props.isMappingEditorOpen);
    setIsMenuOpen(false);
  }

  useEffect(() => {
    if (!isMenuOpen) {
      return;
    }

    /** Keep the menu available when a modal returns focus to its opener. */
    function dismissOutsideMenu(event: Event) {
      const target = event.target;
      if (
        target instanceof Element &&
        !headerRef.current?.contains(target) &&
        !target.closest("dialog")
      ) {
        setIsMenuOpen(false);
      }
    }

    document.addEventListener("pointerdown", dismissOutsideMenu);
    document.addEventListener("focusin", dismissOutsideMenu);
    return () => {
      document.removeEventListener("pointerdown", dismissOutsideMenu);
      document.removeEventListener("focusin", dismissOutsideMenu);
    };
  }, [headerRef, isMenuOpen]);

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
          onClick={(event) => {
            event.stopPropagation();
            setIsMenuOpen((wasMenuOpen) => !wasMenuOpen);
          }}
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
          {props.settingsButton}
        </div>
      </DropdownLayoutContext>
      {props.compilationStatus}
    </header>
  );
}
